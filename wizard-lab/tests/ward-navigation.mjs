import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createWardPractice} from '../atelier/equipment-runs.js';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);

function court(chapter,index){
  const run=createWardPractice({chapter});
  const seal=run.exploration.seals[index];
  // Exercise normal steering, movement and body separation for a whole court
  // without funneling other monsters into the test or freezing the sentries.
  run.enemies=seal.guardians.slice();
  run.player.invulnT=Infinity;
  run.nextRayAt=Infinity;
  const place=(x,y)=>Object.assign(run.player,run._legalPoint(x,y,run.player.r));
  function tick(){
    run.time+=1/60;
    run._updateEnemies(1/60);
    for(const g of seal.guardians){
      assert.ok(run.terrainLegal(g.x,g.y,.579),g.combatName+' clips scenery');
      assert.ok(distance(g,seal)>=seal.baseRadius+.579,g.combatName+' clips plinth');
    }
  }
  function waitFor(condition,seconds=24){
    for(let i=0;i<seconds*60 && !condition();i++)tick();
    assert.ok(condition(),chapter+': '+seal.name);
  }
  function wakeWithoutAttacks(){
    tick();
    assert.ok(seal.engaged);
    for(const g of seal.guardians)g.wardReady=Infinity;
  }
  return {run,seal,place,tick,waitFor,wakeWithoutAttacks};
}

test('every ward occupies a separate part of the old world, and paired sentries have distinct legal home positions',()=>{
  for(const chapter of [1,2,3]){
    const run=createWardPractice({chapter}), seals=run.exploration.seals;
    const solids=run.obstacles.filter(o=>o.id.startsWith('ward-'));
    assert.equal(solids.length,4);
    for(const seal of seals){
      assert.ok(seals.every(other=>other===seal || distance(other,seal)>23));
      assert.equal(solids.find(o=>o.id==='ward-'+seal.id).r,seal.baseRadius);
      assert.ok(!run.terrainLegal(seal.x,seal.y,run.player.r));
      for(const g of seal.guardians){
        assert.ok(distance(g,seal)>2.1);
        assert.ok(run.terrainLegal(g.x,g.y,.58));
        assert.ok(seal.guardians.every(other=>other===g || distance(other,g)>3.7));
      }
      for(const a of [0,Math.PI/2,Math.PI,3*Math.PI/2]){
        const x=seal.x+1.65*Math.cos(a),y=seal.y+1.65*Math.sin(a);
        assert.ok(run.terrainLegal(x,y,run.player.r),seal.name+' lacks an accessible flank');
      }
    }
    assert.equal(run.restart().obstacles.filter(o=>o.id.startsWith('ward-')).length,4);
  }
});

test('all fifteen sentries pursue around their plinth, return from its far side and settle without idle oscillation',()=>{
  for(const chapter of [1,2,3])for(let index=0;index<4;index++){
    const count=createWardPractice({chapter}).exploration.seals[index].guardians.length;
    for(let side=0;side<count;side++){
      const {run,seal,place,tick,waitFor,wakeWithoutAttacks}=court(chapter,index);
      const g=seal.guardians[side],d=distance(g,seal);
      const dx=(g.x-seal.x)/d,dy=(g.y-seal.y)/d;
      place(seal.x-3.45*dx,seal.y-3.45*dy);
      wakeWithoutAttacks();
      assert.ok(!run.wardPaths.get(seal.id).canTravel(g,run.player));
      waitFor(()=>distance(g,run.player)<.9);
      place(seal.x,seal.y-Math.sign(seal.y)*9);
      tick();
      assert.equal(g.wardMode,'return');
      waitFor(()=>g.wardMode==='idle');
      assert.ok(Math.hypot(g.x-g.wardX,g.y-g.wardY)<.016);
      const rest={x:g.x,y:g.y};
      for(let n=0;n<120;n++)tick();
      assert.equal(distance(rest,g),0);
    }
  }
});

test('a moving target near the leash does not reverse the sentry every time it crosses the old limit',()=>{
  const {seal,place,tick}=court(1,0),g=seal.guardians[0];
  place(seal.x,seal.y-5.7);tick();
  assert.equal(g.wardMode,'pursue');
  for(const offset of [6.1,5.95,6.8,6.0]){place(seal.x,seal.y-offset);tick();assert.equal(g.wardMode,'pursue');}
  place(seal.x,seal.y-7.2);tick();
  for(const offset of [6.2,6.7,6.0]){place(seal.x,seal.y-offset);tick();assert.notEqual(g.wardMode,'pursue');}
  place(seal.x,seal.y-5.7);tick();
  assert.equal(g.wardMode,'pursue');
});

test('a charge cannot lock through the pedestal and its actual dash honours the locked legal path',()=>{
  const {run,seal,place,tick,waitFor}=court(1,0),g=seal.guardians[0];
  const d=distance(g,seal);
  place(seal.x-2.6*(g.x-seal.x)/d,seal.y-2.6*(g.y-seal.y)/d);
  waitFor(()=>Boolean(g.wardTell));
  const {fromX,fromY,toX,toY}=g.wardTell;
  assert.ok(run.wardPaths.get(seal.id).canTravel(g,{x:toX,y:toY}));
  tick();
  assert.equal(g.wardTell.fromX,fromX);
  assert.equal(g.wardTell.fromY,fromY);
  waitFor(()=>g.wardTell?.phase==='strike',1.5);
  waitFor(()=>g.wardTell===null,1);
  assert.ok(Math.hypot(g.x-toX,g.y-toY)<.025);
});

test('the tower guard can pursue around the northern glasshouse when the target moves between the ward and the edge',()=>{
  const {run,seal,place,waitFor,wakeWithoutAttacks}=court(3,3);
  const g=seal.guardians[1];
  place(seal.x,seal.y-3);wakeWithoutAttacks();
  place(9.8,-17.2); // Inside the tower court's outer leash beyond the building.
  assert.ok(distance(seal,run.player)<7);
  assert.ok(!run.wardPaths.get(seal.id).canTravel(g,run.player));
  waitFor(()=>distance(g,run.player)<1.15);
});
