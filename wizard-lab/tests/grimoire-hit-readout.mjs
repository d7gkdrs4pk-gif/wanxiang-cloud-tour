import assert from 'node:assert/strict';
import test from 'node:test';
import {createTrialFeedback} from '../atelier/trial-feedback.js';
import {createGrimoireBattle} from '../atelier/grimoire-battle.js';

function node() {
  const classes=new Set();
  return {dataset:{},style:{},children:[],attributes:{},hidden:false,
    classList:{contains:name=>classes.has(name),toggle:(name,on)=>on?classes.add(name):classes.delete(name)},
    append(...nodes){this.children.push(...nodes);},
    setAttribute(k,v){this.attributes[k]=v;},removeAttribute(k){delete this.attributes[k];}};
}
globalThis.document={body:node(),createElement:node};
globalThis.window={innerWidth:390,innerHeight:844};
const toWorld=(x,y,h,p={})=>Object.assign(p,{x:x/8,y:(h-y)/15,z:0,project(){return this;}});
function setup(groupCrowdHits) {
  const feedback=createTrialFeedback({hud:node(),toWorld,groupCrowdHits});
  feedback.setVisible(true);
  return feedback;
}

test('real flask damage hitting seven creatures in one tick shows one exact pack total',()=>{
  const run=createGrimoireBattle({seed:123,refinedIce:true});
  run.enemies.length=0;
  for(let i=0;i<7;i++){
    const mob=run._spawnMob({x:run.player.x+1.3,y:run.player.y+(i-3)*.25},'sprout');
    Object.assign(mob,{spawnT:0,hp:4,maxHp:4});
  }
  run.flask.charged=true;
  assert.ok(run.releaseFlask());
  const s=run.snapshot(), damage=s.events.filter(e=>e.type==='enemyHurt'&&e.source==='counter-flask');
  assert.equal(damage.length,7);
  const fresh=setup(true),legacy=setup(false);
  for(const feedback of [fresh,legacy])feedback.update(s,s.events,{});
  const grouped=fresh.snapshot();
  assert.equal(legacy.snapshot().numbers.length,7);
  assert.equal(grouped.numbers.length,1);
  assert.equal(grouped.numbers[0].amount,damage.reduce((n,e)=>n+e.damage,0));
  assert.equal(grouped.numbers[0].text,'16.8');
  assert.equal(grouped.numbers[0].targets,7);
  assert.deepEqual(grouped.grouping,{attacks:1,hits:7,largest:7});
  fresh.update(s,s.events,{});
  assert.deepEqual(fresh.snapshot(),grouped);
  fresh.setVisible(false);
  assert.ok(fresh.snapshot().numbers.every(n=>!n.visible));
  fresh.reset();
  assert.equal(fresh.snapshot().grouping.attacks,0);
  assert.equal(fresh.snapshot().numbers.length,0);
});

test('adjacent casts, echoes, later pulses, and elite damage remain separate',()=>{
  const f=setup(true);
  const ordinary={type:'enemyHurt',source:'tornado',sourceId:71,castId:6,x:0,y:0,time:1,damage:1.25};
  const hits=[{enemyId:11},{enemyId:12},{enemyId:12},{enemyId:13,combatRank:'elite'},
    {enemyId:14,castId:7},{enemyId:15,mirrorEchoId:44},{enemyId:16,sourceId:72}];
  const events=hits.map((fields,i)=>({...ordinary,...fields,id:1+i}));
  const state={player:{x:0,y:0},enemies:[],phase:'play',time:1};
  f.update(state,events,{});
  let labels=f.snapshot().numbers;
  assert.equal(labels.length,5);
  assert.deepEqual([labels[0].hits,labels[0].targets,labels[0].amount],[3,2,3.75]);
  assert.equal(labels.find(s=>s.rank==='elite').text,'1.25');
  const next={...ordinary,id:8,enemyId:16,time:1.4};
  f.update({...state,time:1.4},[next],{});
  assert.equal(f.snapshot().numbers.length,6);
  f.update({...state,phase:'lost',time:1.5},[],{});
  assert.deepEqual(f.snapshot().numbers,[]);
});
