import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {createGrimoireBattle} from '../atelier/grimoire-battle.js';

const vendor=new URL('../../fengming-v2-scene-a/vendor/',import.meta.url);
registerHooks({resolve(id,ctx,next){
  if(id==='three')return {url:new URL('three/three.module.js',vendor).href,shortCircuit:true};
  return next(id,ctx);
}});
const {Scene,TextureLoader,Texture}=await import('three');
const {toWorld}=await import('../atelier/world.js');
const {createIceSwordFlight}=await import('../atelier/ice-sword-flight.js');
const {createIceSwordImpact}=await import('../atelier/ice-sword-impact.js');
const trace=JSON.parse(readFileSync(new URL('./fixtures/grimoire-garden-inputs.json',import.meta.url),'utf8'));
const headings=Buffer.from(trace.headings,'base64');

test('actual opening, school page and trained ice volleys drive bounded Three meshes at a six-frame readout',async t=>{
  // Node has no DOM image decoder. Renderer code and geometry are the same as the game.
  t.mock.method(TextureLoader.prototype,'loadAsync',async()=>new Texture());
  const scene=new Scene(),flight=createIceSwordFlight({scene,toWorld}),impact=createIceSwordImpact({scene,toWorld});
  t.after(()=>{flight.dispose();impact.dispose();assert.equal(scene.children.length,0)});
  assert.ok(await impact.ready);
  const run=createGrimoireBattle({seed:trace.seed,refinedIce:true});
  let eventId=0,ticks=0,maxHeads=0,wakes=0,matched=false,checkedPause=false;
  let focus=null;
  const hits=new Map();
  function render(){
    const snapshot=run.snapshot(),events=snapshot.events.filter(e=>e.id>eventId);
    for(const e of events){
      eventId=e.id;
      if(e.type==='spellHit'&&e.source==='sword')hits.set(e.projectileId,e);
    }
    const tip=toWorld(snapshot.player.x,snapshot.player.y,1.1);
    flight.update(snapshot,events,tip);
    impact.update(snapshot,events);
    const view=flight.snapshot(),contacts=impact.snapshot();
    if(!focus && view.lastFocus)focus=view.lastFocus;
    maxHeads=Math.max(maxHeads,view.heads);
    wakes=Math.max(wakes,view.segments);
    assert.ok(view.vertices<=view.maxVertices && !view.overflow);
    assert.ok(contacts.active<=contacts.capacity && !contacts.evictions);
    if(view.lastTip?.targetId!=null){
      const real=hits.get(view.lastTip.id);
      assert.ok(real);
      assert.deepEqual([view.lastTip.x,view.lastTip.y,view.lastTip.targetId],[real.impactX,real.impactY,real.enemyId]);
    }
    if(contacts.lastImpact){
      const real=hits.get(contacts.lastImpact.projectileId);
      assert.ok(real);
      assert.deepEqual([contacts.lastImpact.x,contacts.lastImpact.y,contacts.lastImpact.rank],[real.impactX,real.impactY,real.iceRank]);
      if(focus?.shotIds.includes(real.projectileId))matched=true;
    }
    assert.ok(view.drawCalls<=1 && contacts.drawCalls<=1);
    return {view,contacts};
  }
  for(let i=0;i<headings.length && run.time<9;i++) {
    if(run.phase==='upgrade'){
      const paused=render();
      run.step(.2,{x:0,y:-1});
      assert.deepEqual(render(),paused);
      checkedPause=true;
      const offered=run.progress.choices;
      const pick=offered.find(c=>c.id==='school:fire') || offered.find(c=>c.kind==='train' && c.spellId==='ice') || offered[0];
      assert.ok(run.chooseUpgrade(pick.id));
      if(run.progress.ranks.ice>=2)assert.ok(run.setSpellChain(['ice']));
    }
    const a=headings[i]*Math.PI*2/256;
    for(let f=0;f<trace.framesPerHeading && run.phase==='play';f++){
      run.step(1/60,{x:Math.cos(a),y:Math.sin(a)});
      if(++ticks%6===0)render();
    }
  }
  render();
  assert.ok(checkedPause && matched && focus);
  assert.equal(focus.shotIds.length,2);
  assert.ok(focus.shotIds.every(id=>hits.get(id)?.enemyId===focus.targetId));
  assert.ok(maxHeads===2 && wakes>0);
  assert.ok(impact.snapshot().fireHits>0 && impact.snapshot().rankTwoHits>0);
  run.restart();
  flight.reset();impact.reset();
  const restarted=render();
  assert.equal(restarted.view.vertices,0);
  assert.equal(restarted.view.lastTip,null);
  assert.equal(restarted.contacts.active,0);
  assert.equal(restarted.contacts.lastImpact,null);
});
