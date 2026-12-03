import test from 'node:test';
import assert from 'node:assert/strict';
import {createCampaignBattle,createWardPractice} from '../atelier/equipment-runs.js';
import {createChapterJournal} from '../atelier/chapter-journal.js';

function clearCard(run) {
  while(run.phase==='upgrade') {
    const choice=run.progress.choices.find(c=>c.kind==='train') ?? run.progress.choices[0];
    assert.ok(run.chooseUpgrade(choice.id));
  }
}

function enterWard(run,ward) {
  Object.assign(run.player,{x:ward.x,y:ward.y+2});
  run.step(1/60);
  clearCard(run);
}

function defeat(battle,guard) {
  assert.ok(battle._damageEnemy(guard,guard.hp,'sword',127,battle.player).killed);
}

test('all three chapters require four distinct guarded wards, allow alternate routes, and only summon at the dais',()=>{
  const journal=createChapterJournal(null);
  for(const chapter of [1,2,3]) {
    for(const practice of [true,false]) {
      const run=practice ? createWardPractice({chapter}) : createCampaignBattle({chapter},true);
      const hunt=run.exploration, view=()=>run.snapshot().chapterInfo.exploration;
      assert.equal(hunt.seals.length,4);
      assert.equal(hunt.destroyed,0);
      assert.equal(run._spawnElite(),false);
      assert.equal(run.summonBoss(),false);
      const loot=chapter===2?3:1, guards=[4,5,6][chapter-1];
      assert.equal(hunt.shards.length,loot);
      assert.equal(run.enemies.filter(e=>e.wardId).length,guards);
      const order=practice?[3,1,0,2]:[0,2,1,3];
      for(const [index,site] of order.entries()) {
        const ward=hunt.seals[site];
        assert.equal(ward.destroyed,false);
        for(const g of ward.guardians) {
          assert.equal(g.combatRank,'elite');
          assert.equal(run.terrainLegal(g.x,g.y,g.r),true);
          assert.equal(run._damageEnemy(g,100,'sword',127,run.player).damage,0);
        }
        enterWard(run,ward);
        assert.equal(hunt.destroyed,index);
        assert.ok(ward.engaged);
        for(const [k,g] of ward.guardians.entries()) {
          assert.equal(view().seals[site].guardsLeft,ward.guardians.length-k);
          defeat(run,g);
          assert.equal(run._damageEnemy(g,100,'sword',127,run.player).killed,false);
          if(k<ward.guardians.length-1)assert.equal(ward.destroyed,false);
        }
        assert.ok(ward.destroyed);
        assert.equal(view().seals[site].hp,0);
        assert.equal(hunt.destroyed,index+1);
        assert.equal(run.summonBoss(),false);
        clearCard(run);
      }
      assert.equal(hunt.collected,0);
      assert.equal(hunt.summoned,false);
      assert.equal(run.elite.spawned,false);
      Object.assign(run.player,{x:hunt.altar.x,y:hunt.altar.y});
      if(chapter===3 && run.pendingRelic){run._checkLevel();clearCard(run);}
      assert.equal(view().canSummon,true);
      assert.ok(run.summonBoss(),hunt.bossName);
      assert.equal(hunt.summonedAt,run.elite.spawnedAt);
      assert.equal(run.summonBoss(),false);
      const boss=run.enemies.find(e=>e.elite);
      assert.equal(boss.combatName,hunt.bossName);
      assert.equal(boss.hp,boss.maxHp);
      assert.ok(boss.hp > 3*Math.max(...hunt.seals.flatMap(w=>w.guardians.map(g=>g.maxHp))));
      defeat(run,boss);
      assert.equal(run.phase,'won');
      const before=journal.view();
      const after=journal.settle('route-'+chapter+'-'+practice,run.snapshot());
      if(practice)assert.deepEqual(after,before);
      else if(chapter===1)assert.ok(after.lightningUnlocked && after.equipmentUnlocked);
      else if(chapter===2)assert.ok(after.mirrorUnlocked);
      const fresh=run.restart().chapterInfo.exploration;
      assert.equal(fresh.destroyed,0);
      assert.equal(fresh.collected,0);
      assert.ok(fresh.seals.every(s=>!s.destroyed && !s.engaged && s.hp===s.maxHp));
    }
  }
});

test('neither the previous boss clocks nor map markers can complete the hunt; the old timed rehearsal still works',()=>{
  for(const [chapter,clock] of [[1,255],[2,390],[3,490]]) {
    const run=createCampaignBattle({chapter},true);
    run.time=clock;
    run.step(.1);
    assert.equal(run.elite.spawned,false);
    assert.equal(run.exploration.destroyed,0);
    const ward=run.exploration.seals[0];
    enterWard(run,ward);
    run._autoCooldown=Infinity;
    run.step(.2);
    run.phase='upgrade';
    run.step(.2);
    assert.ok(Math.abs(run.time-(clock+.1+1/60+.2))<1e-5);
    assert.equal(ward.destroyed,false);
    assert.equal(run.exploration.collected,0);
  }
  const legacy=createCampaignBattle({chapter:1,exploration:false},false);
  assert.equal(legacy.snapshot().chapterInfo.exploration,undefined);
  legacy.time=255;legacy.step(.1);assert.ok(legacy.elite.spawned);
});

test('a guarded ward breaks under real automatic casts and returns kill XP',()=>{
  for(const chapter of [1,2,3]) {
    const run=createWardPractice({chapter,obstacles:[]}), site=run.exploration.seals[0];
    run.enemies=run.enemies.filter(e=>e.wardId);
    run._spawnClock=Infinity;
    run.packClock.nextAt=Infinity;
    if(run.bridge)run.bridge.nextTry=Infinity;
    run.nextRayAt=Infinity;
    enterWard(run,site);
    const guard=site.guardians[0];
    let contact=false;
    for(let i=0;i<600 && !site.destroyed;i++){
      run.step(.05);
      clearCard(run);
      if(run.events.some(e=>e.type==='enemyHurt' && e.enemyId===guard.id))contact=true;
    }
    assert.ok(site.destroyed,chapter+':'+guard.hp);
    assert.ok(contact && run.stats.kills>=1 && run.progress.totalXp>0);
    assert.equal(run.events.filter(e=>e.type==='wardBroken' && e.wardId===site.id).length,1);
    assert.equal(run.elite.spawned,false);
  }
});

test('pollen petals leave a real opening and the guardian locks one root sweep to a side before striking',()=>{
  for(const move of ['pulse','sweep']) {
    for(const dodge of [false,true]) {
      const run=createWardPractice({chapter:1,obstacles:[]});
      run.enemies=run.enemies.filter(e=>e.wardId);
      run._spawnClock=Infinity;
      run.packClock.nextAt=Infinity;
      run._autoCooldown=Infinity;
      let attacker;
      if(move==='pulse') {
        attacker=run.exploration.seals[3].guardians[0];
      }else{
        for(const ward of run.exploration.seals){
          enterWard(run,ward);
          for(const guard of ward.guardians)defeat(run,guard);
          run._checkLevel();
          clearCard(run);
        }
        const altar=run.exploration.altar;
        Object.assign(run.player,{x:altar.x,y:altar.y});
        assert.ok(run.summonBoss());
        attacker=run.enemies.find(e=>e.elite);
      }
      Object.assign(run.player,{x:attacker.x+1.5,y:attacker.y});
      for(let t=0;t<160 && !attacker.wardTell;t++)run.step(1/60);
      const warning=attacker.wardTell;
      assert.equal(warning.phase,'warning');
      assert.ok(warning.duration>=.9);
      assert.ok(Number.isFinite(move==='pulse'?warning.gapAngle:warning.angle));
      const hp=run.player.hp,origin={x:attacker.x,y:attacker.y};
      if(dodge){
        const safe=move==='pulse'?warning.gapAngle:warning.angle+Math.PI;
        Object.assign(run.player,{x:origin.x+1.5*Math.cos(safe),y:origin.y+1.5*Math.sin(safe)});
      }
      for(let t=0;t<100 && attacker.wardTell?.phase==='warning';t++)run.step(1/60);
      assert.equal(attacker.wardTell.phase,'strike');
      assert.equal(attacker.x,origin.x);
      assert.equal(attacker.y,origin.y);
      assert.equal(run.player.hp<hp,!dodge,move+' should only hurt inside its marked ground');
      const impactHP=run.player.hp;
      for(let t=0;t<10;t++)run.step(1/60);
      assert.equal(run.player.hp,impactHP);
    }
  }
});
