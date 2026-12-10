import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {createGrimoireBattle} from '../atelier/grimoire-battle.js';
import {createGrimoireJournal} from '../atelier/grimoire-journal.js';

// One full encounter recorded as ordinary input, including menu confirmations.
// One byte per stick heading (a full turn is 256). No snapshot or enemy is edited.
const trace = JSON.parse(readFileSync(new URL('./fixtures/grimoire-garden-inputs.json', import.meta.url), 'utf8'));

test('walk to the chest, collect elite drops, switch in flight and clear the garden with a recoverable collection', () => {
  const stored = new Map([['campaign-sentinel', 'unchanged']]);
  const storage = {getItem:key=>stored.get(key) ?? null, setItem:(key,value)=>stored.set(key,value)};
  const book = createGrimoireJournal(storage);
  const run = createGrimoireBattle({seed:trace.seed});
  const headings = Buffer.from(trace.headings,'base64');
  const collected = new Set();
  const dropped = new Set();
  let commandIndex = 0, recordedCount = 1, lastEvent = 0, sawSwap = false;

  for (let i = 0; i <= headings.length; i++) {
    const state = run.snapshot();
    const pages = state.grimoire;
    for (const event of state.events) {
      if (event.id <= lastEvent) continue;
      lastEvent = event.id;
      if (event.type === 'bookRuleDropped') {
        assert.ok(!dropped.has(event.ruleId));
        dropped.add(event.ruleId);
      }
      if (event.type === 'bookRuleCollected') {
        assert.ok(dropped.has(event.ruleId));
        assert.ok(pages.knownRules.includes(event.ruleId));
        if (!collected.size) assert.equal(pages.equippedRule,event.ruleId);
        collected.add(event.ruleId);
      }
    }
    const count = pages.knownSpells.length + pages.knownRules.length;
    if (count > recordedCount) {
      book.discover({spells:pages.knownSpells,rules:pages.knownRules});
      recordedCount = count;
    }
    while (trace.commands[commandIndex]?.at === i) {
      const command = trace.commands[commandIndex++];
      if (command.pick) {
        assert.equal(run.phase,'upgrade');
        const offers = run.progress.choices;
        assert.equal(new Set(offers.map(choice=>choice.id)).size,offers.length);
        if (offers.some(choice=>choice.kind==='school-page')) {
          assert.equal(pages.chest.opened,true);
          assert.ok(Math.hypot(run.player.x-pages.chest.x,run.player.y-pages.chest.y)<1.19);
        } else if (!offers.some(choice=>choice.kind==='fieldRelic')) {
          assert.ok(offers.every(choice=>['train','utility'].includes(choice.kind)));
        }
        const t = run.time;
        run.step(.2,{x:1,y:0});
        assert.equal(run.time,t,'combat stays paused before the choice');
        assert.ok(run.chooseUpgrade(command.pick),command.pick);
      } else if (command.rule) {
        const cooldown = run._autoCooldown;
        const shots = run.projectiles.map(shot=>shot.id);
        assert.ok(shots.length>0 && pages.knownRules.length>=2);
        assert.ok(run.equipBookRule(command.rule));
        assert.ok(run.setSpellChain(command.order));
        assert.equal(run._autoCooldown,cooldown);
        assert.deepEqual(run.projectiles.map(shot=>shot.id),shots);
        sawSwap = true;
      } else {
        assert.ok(command.summon && run.exploration.destroyed===4);
        assert.ok(run.summonBoss());
      }
    }
    if (i === headings.length) break;
    assert.equal(run.phase,'play');
    const angle = headings[i] * (Math.PI*2/256);
    const stick = {x:Math.cos(angle), y:Math.sin(angle)};
    for (let frame=0; frame<trace.framesPerHeading && run.phase==='play'; frame++) run.step(1/60,stick);
  }
  assert.equal(commandIndex,trace.commands.length);
  assert.equal(run.phase,'won');
  assert.equal(collected.size,3);
  assert.ok(sawSwap);
  const recovered = createGrimoireJournal(storage).view();
  assert.equal(recovered.spells.length,3);
  assert.deepEqual(new Set(recovered.rules),collected);
  const next = createGrimoireBattle({knownSpells:recovered.spells, knownRules:recovered.rules});
  assert.deepEqual(next.spellChain,['ice']);
  assert.equal(next.spellSlots,2);
  assert.equal(next.progress.level,1);
  assert.ok(recovered.spells.every(id=>next.progress.ranks[id]===1));
  assert.equal(next.exploration.destroyed,0);
  assert.ok(next.setSpellChain(['fire','wind']) && next.equipBookRule('pull'));
  assert.equal(stored.get('campaign-sentinel'),'unchanged');
});
