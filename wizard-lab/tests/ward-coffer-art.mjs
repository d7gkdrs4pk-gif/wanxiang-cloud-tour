import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import test from 'node:test';

// Reproduce the game's browser import map with its bundled Three.js modules.
const vendor = new URL('../../fengming-v2-scene-a/vendor/', import.meta.url);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three') return {url:new URL('three/three.module.js',vendor).href, shortCircuit:true};
    if (specifier.startsWith('three/addons/')) return {url:new URL(specifier,vendor).href, shortCircuit:true};
    return next(specifier, context);
  }
});
const [{Scene}, {geometryBatch}, {createWardCourt}, {createGlassBattle}, {createWardPractice}] = await Promise.all([
  import('three'), import('../atelier/chapter-art.js'), import('../atelier/ward-court-art.js'),
  import('../atelier/glass-battle.js'), import('../atelier/equipment-runs.js')
]);
const frame = 1/60;

test('a late coffer enters a live Three.js court, fades on pickup and clears on restart', () => {
  const run = createGlassBattle();
  const scene = new Scene();
  const art = createWardCourt(scene,geometryBatch,run.snapshot().chapterInfo.exploration,1);
  assert.equal(art.snapshot().sites,0);
  let site;
  for (let tick=0; tick<3600 && !site; tick++) {
    if (run.phase === 'upgrade') {
      const picks = run.progress.choices;
      const pick = picks.find(c => c.id === 'school:fire' || c.id === 'rule:split') || picks[0];
      assert.ok(run.chooseUpgrade(pick.id));
    }
    run.step(frame,{x:Math.cos(run.time*.55),y:Math.sin(run.time*.55)});
    const s = run.snapshot();
    art.update(s);
    assert.equal(art.snapshot().sites,s.chapterInfo.exploration.shards.length);
    site = s.chapterInfo.exploration.shards[0];
  }
  assert.ok(site,'coffer unlocked during this run');
  const group = art.root.getObjectByName(site.name).parent;
  const icon = group.getObjectByName('宝匣信物');
  assert.ok(group.visible && icon.visible);
  assert.deepEqual(group.position.toArray(),[site.x,0,site.y]);
  const totalViews = art.root.children.length;

  // Trigger the actual pickup and keep rendering through the choice and fade.
  run.player.x = site.x;
  run.player.y = site.y;
  run.step(frame,{x:0,y:0});
  const pickup = run.snapshot();
  assert.ok(pickup.chapterInfo.exploration.shards[0].collected);
  art.update(pickup);
  assert.equal(art.snapshot().remaining,0);
  assert.ok(icon.visible);
  assert.ok(run.chooseUpgrade('escape-bell'));
  for (let tick=0; tick<60; tick++) {
    run.step(frame,{x:0,y:0});
    art.update(run.snapshot());
  }
  assert.equal(icon.visible,false);

  run.restart();
  art.update(run.snapshot());
  assert.equal(art.snapshot().sites,0);
  assert.equal(group.visible,false);
  const campaign = createWardPractice({chapter:1}).snapshot();
  art.update(campaign);
  assert.ok(group.visible && icon.visible);
  assert.equal(art.root.children.length,totalViews);
  art.update({...campaign,chapterInfo:null});
  assert.equal(art.root.visible,false);
  art.dispose();
  assert.equal(scene.children.length,0);
});

test('the three campaign chapters keep treasure models attached to the correct sites', () => {
  for (const chapter of [1,2,3]) {
    const s = createWardPractice({chapter}).snapshot();
    const data = s.chapterInfo.exploration;
    const art = createWardCourt(new Scene(),geometryBatch,data,chapter);
    art.update(s);
    assert.equal(art.snapshot().sites,data.shards.length);
    const meshes = data.shards.map(site => art.root.getObjectByName(site.name));
    data.shards.reverse();
    data.shards[0].collected = true;
    data.shards[0].collectedAt = s.time - 1;
    art.update(s);
    for (const site of data.shards) {
      const mesh = art.root.getObjectByName(site.name);
      assert.ok(meshes.includes(mesh));
      assert.deepEqual(mesh.parent.position.toArray(),[site.x,0,site.y]);
      assert.equal(mesh.parent.getObjectByName('宝匣信物').visible,!site.collected);
    }
    art.dispose();
  }
});
