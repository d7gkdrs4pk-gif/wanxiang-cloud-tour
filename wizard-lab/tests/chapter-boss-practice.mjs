import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createBossPractice } from '../atelier/chapter-boss-practice.js';
import { CorridorBossPractice } from '../atelier/corridor-boss-practice.js?v=w18';
import { createChapterJournal } from '../atelier/chapter-journal.js';

test('each boss door starts the full chapter encounter alone and can replay it', () => {
  for (const [chapter, hp] of [[1, 154], [2, 172], [3, 226]]) {
    const battle = createBossPractice({ chapter });
    const fresh = battle.snapshot();
    assert.equal(fresh.chapterInfo.number, chapter);
    assert.equal(fresh.practice, true);
    assert.equal(fresh.elite.spawnedAt, 0);
    assert.equal(fresh.enemies.length, 1);
    assert.equal(fresh.enemies[0].hp, hp);
    assert.equal(fresh.enemies[0].maxHp, hp);
    if (chapter === 2) {
      assert.deepEqual(fresh, new CorridorBossPractice().snapshot());
    } else {
      const hunt = fresh.chapterInfo.exploration;
      assert.ok(hunt.summoned && hunt.seals.every(s => s.destroyed && s.guardTotal && !s.guardsLeft));
      assert.ok(hunt.shards.every(s => s.collected));
      assert.equal(battle.summonBoss(), false);
    }
    assert.ok(battle.setSpellChain([...fresh.spellChain].reverse()));
    assert.ok(battle.retire());
    assert.deepEqual(battle.restart(), fresh);
  }
});

function gardenInput(battle) {
  const boss = battle.enemies[0], tell = boss.wardTell;
  const dx = boss.x - battle.player.x, dy = boss.y - battle.player.y;
  const distance = Math.hypot(dx, dy);
  // Circle at the edge of the sweep. Retreat when its sector lights up;
  // cross the locked mark sideways when a bloom appears underfoot.
  let radial = (distance - 2.95) * 1.1, tangent = .45;
  if (tell?.phase === 'warning') {
    if (tell.pattern) {
      radial = 0;
      if (Math.hypot(battle.player.x-tell.toX, battle.player.y-tell.toY) < tell.radius+.6) tangent = 1;
    } else {
      radial = -1.2;
      tangent = .2;
    }
  }
  return { x: (dx*radial-dy*tangent)/distance, y: (dy*radial+dx*tangent)/distance };
}

function towerInput(battle) {
  // Take the open outer lane in front of the altar, leaving the second
  // clock face behind while circling back into spell range.
  const angle = battle.time * 2 * Math.PI / 16;
  const dx = 6*Math.sin(angle) - battle.player.x;
  const dy = 6*(1-Math.cos(angle)) + 8 - battle.player.y;
  const scale = Math.max(.7, Math.hypot(dx, dy));
  return { x: dx/scale, y: dy/scale };
}

function play(chapter, movement) {
  const battle = createBossPractice({ chapter });
  const cues = [];
  let lastId = 0;
  while (battle.phase === 'play' && battle.time < 90) {
    if (movement && !battle.stats.comboCasts && battle.time > 5) battle.requestCombo();
    battle.step(1/30, movement?.(battle));
    for (const event of battle.events) {
      if (event.id <= lastId) continue;
      lastId = event.id;
      cues.push(event);
    }
  }
  assert.equal(battle.stats.maxEnemies, 1);
  return { battle, cues };
}

for (const [chapter, movement] of [[1, gardenInput], [3, towerInput]]) {
  test('chapter ' + chapter + ' reaches its late spell through real casts and movement', () => {
    const {battle, cues} = play(chapter, movement);
    assert.equal(battle.phase, 'won');
    assert.ok(battle.time > 35 && battle.time < 65);
    assert.equal(battle.stats.comboCasts, 1);
    const hits = cues.filter(e => e.type === 'enemyHurt' && e.enemyId === battle.elite.id);
    const damage = hits.reduce((total, e) => total+e.damage, 0);
    // The live health value is rounded to .001 HP after each hit.
    assert.ok(Math.abs(damage-battle.rules.elite.hp) <= hits.length*.0005);
    assert.equal(battle.stats.eliteDamage, battle.rules.elite.hp);
    const late = chapter === 1 ? cues.filter(e => e.pattern === 'root-echo')
      : cues.filter(e => e.beat === 3);
    const warning = late.find(e => ['wardWarn', 'bellWarning'].includes(e.type));
    const strike = late.find(e => ['wardStrike', 'bellStrike'].includes(e.type));
    assert.ok(warning && strike && warning.id < strike.id);
    const journal = createChapterJournal(null);
    assert.deepEqual(journal.settle('rehearsal', battle.snapshot()), journal.view());
    assert.equal(journal.view().unlockedChapter, 1);
  });

  test('chapter ' + chapter + ' can defeat a player who ignores its marks', () => {
    const {battle, cues} = play(chapter);
    assert.equal(battle.phase, 'lost');
    assert.ok(cues.some(e => e.type === 'playerHurt'));
    assert.ok(battle.stats.eliteDamage > 0 && battle.stats.eliteDamage < battle.rules.elite.hp);
  });
}
