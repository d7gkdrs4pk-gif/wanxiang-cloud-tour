import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {registerHooks} from 'node:module';
import test from 'node:test';
import {createGrimoireBattle} from '../atelier/grimoire-battle.js';

function windOpening(makeBattle,order) {
  const run=makeBattle({seed:63021,refinedIce:true,knownSpells:['ice','fire','wind']});
  assert.ok(run.setSpellChain(order));
  const hash=createHash('sha256');
  const shapes=new Set();
  // Stand still so each version presents the same approach to the crowd.
  // A sampled snapshot includes all live areas, their colliders and recent events.
  for(let step=1;step<=500;step++){
    if(run.phase==='upgrade'){
      const options=run.progress.choices;
      assert.ok(run.chooseUpgrade((options.find(c=>c.kind==='utility')||options[0]).id));
    }
    assert.equal(run.phase,'play');
    run.step(1/60,{x:0,y:0});
    for(const a of run.areas) shapes.add(a.windForm || a.kind);
    if(step%10===0) hash.update(JSON.stringify(run.snapshot()));
  }
  return {order,shapes:[...shapes],spellHits:run.stats.spellHits,
    fireBursts:run.stats.fireBursts,freezes:run.stats.freezes,kills:run.stats.kills,
    damage:run.stats.actualDamage,hp:run.player.hp,sha256:hash.digest('hex')};
}

const baseline=JSON.parse(readFileSync(new URL('../evidence/g22/combat.json',import.meta.url),'utf8'));
for(const expected of baseline.windOpenings){
  test('wind VFX preserve the G.2.1 collision, health and area history for '+expected.order.join(' → '),()=>{
    const result=windOpening(createGrimoireBattle,expected.order);
    assert.deepEqual(result,expected);
    assert.ok(result.spellHits>0);
  });
}

test('a real elite page glints, is collected once, and a borrowed loadout never enters the permanent book',async t=>{
  const vendorURL=new URL('../../fengming-v2-scene-a/vendor/three/three.module.js',import.meta.url).href;
  // The DOM menu and image decoding have separate browser coverage. The mode's
  // actual battle creation, discovery, journal and Three.js meshes run here.
  const hooks=registerHooks({resolve(id,context,next){
    if(id==='three')return {url:vendorURL,shortCircuit:true};
    if(id.startsWith('three/addons/'))return {url:new URL(id.slice(6),vendorURL).href,shortCircuit:true};
    if(id.startsWith('./grimoire-ui.js'))return {url:'data:text/javascript,export function createGrimoireUI(){return {}}',shortCircuit:true};
    return next(id,context);
  }});
  t.after(()=>hooks.deregister());
  const {Scene,TextureLoader,Texture}=await import('three');
  t.mock.method(TextureLoader.prototype,'loadAsync',async()=>new Texture());

  const existing=new Map([['campaign-sentinel','keep'],['wanxiang.wizard.grimoire.v1.rules.split','1']]);
  const records=new Map(existing);
  const storage={getItem:k=>records.get(k)??null,setItem:(k,v)=>records.set(k,v)};
  for(const [name,value] of Object.entries({document:{title:''},localStorage:storage})){
    const previous=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{configurable:true,value});
    t.after(()=>{if(previous)Object.defineProperty(globalThis,name,previous);else delete globalThis[name];});
  }

  const {createGrimoireMode}=await import('../atelier/grimoire-mode.js');
  const {toWorld}=await import('../atelier/world.js');
  const options={refinedIce:true,refinedWind:true};
  const mode=await createGrimoireMode({...options,windShowcase:true});
  const fixture=JSON.parse(readFileSync(new URL('./fixtures/grimoire-garden-inputs.json',import.meta.url),'utf8'));
  const run=mode.makeBattle({seed:fixture.seed});
  assert.deepEqual(run.spellChain,['fire','wind']);
  assert.deepEqual(run.bookRules,[]);

  const scene=new Scene(),stageArt=mode.createArt({scene,toWorld});
  const {wind,loot}=stageArt;
  t.after(()=>stageArt.dispose());
  assert.ok(await loot.ready);
  assert.ok(await wind.ready);
  let dropped=false,collected=false;
  // Follow the same garden route as the control until a ward releases a page.
  // Walk the last few steps directly to the dropped item using normal input.
  for(const heading of Buffer.from(fixture.headings,'base64')){
    if(run.phase==='upgrade'){
      const choices=run.progress.choices;
      assert.ok(run.chooseUpgrade((choices.find(c=>c.kind==='utility')||choices[0]).id));
    }
    const angle=heading*Math.PI*2/256;
    for(let frame=0;frame<fixture.framesPerHeading && run.phase==='play';frame++){
      const page=run.bookLoot[0];
      const dx=page?page.x-run.player.x:Math.cos(angle);
      const dy=page?page.y-run.player.y:Math.sin(angle);
      const length=Math.hypot(dx,dy)||1;
      run.step(1/60,{x:dx/length,y:dy/length});
      const state=run.snapshot();
      mode.recordPages(run);
      stageArt.update(state,state.events);
      const art=loot.snapshot();
      const vortex=wind.snapshot();
      assert.ok(vortex.drawCalls<=1 && !vortex.overflow);
      if(vortex.fireVortices){
        const a=state.areas.find(area=>area.id===vortex.lastArea.id);
        assert.ok(wind.handlesArea(a));
        assert.deepEqual([vortex.lastArea.x,vortex.lastArea.y,vortex.lastArea.r],[a.x,a.y,a.r]);
      }
      assert.ok(art.quads<=art.maxQuads && art.drawCalls<=1);
      if(state.grimoire.loot.length){
        dropped=true;
        assert.equal(art.pages,1);
        assert.equal(art.rulePickups,0);
      }
      if(art.rulePickups){
        assert.ok(dropped);
        assert.equal(art.pages,0);
        assert.equal(art.activePickups,1);
        assert.equal(art.rulePickups,1);
        stageArt.update(state,state.events);
        assert.deepEqual(loot.snapshot(),art,'one collection cannot replay on a repeated render');
        collected=true;
        break;
      }
    }
    if(collected)break;
  }
  assert.ok(collected);
  assert.deepEqual(run.bookRules,['trace']);
  assert.deepEqual(records,existing);
  assert.ok(wind.snapshot().fireFrames>0);
  stageArt.reset();
  assert.equal(wind.snapshot().fireFrames,0);
  assert.equal(loot.snapshot().quads,0);
  assert.equal(loot.snapshot().rulePickups,0);
  const regular=await createGrimoireMode(options);
  const next=regular.makeBattle({seed:fixture.seed});
  assert.deepEqual(next.ownedSpells,['ice']);
  assert.deepEqual(next.bookRules,['split']);
  assert.deepEqual(next.spellChain,['ice']);
  assert.deepEqual(records,existing);
});
