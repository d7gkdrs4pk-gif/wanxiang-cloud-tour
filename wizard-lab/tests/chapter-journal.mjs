import { test } from 'node:test';
import { createCampaignBattle, createWardPractice, createBridgePractice, EquipmentPractice } from '../atelier/equipment-runs.js';
import assert from 'node:assert/strict';
import { createChapterJournal } from '../atelier/chapter-journal.js';
import { WindPracticeBattle } from '../atelier/wind-practice.js';
import { CorridorBossPractice } from '../atelier/corridor-boss-practice.js';
import { createTrialJournal } from '../atelier/trial-journal.js';

class MemoryStorage {
  data = new Map();
  get length() { return this.data.size; }
  key(index) { return [...this.data.keys()][index]; }
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, value); }
}

function snapshot(chapter, phase, experimentDone = false) {
  return {
    phase, elite: { defeated: phase === 'won' },
    chapterInfo: {
      number: chapter,
      experiment: { id: ['wind-order', 'triple-arc', 'echo-strike'][chapter - 1], done: experimentDone },
    },
  };
}

test('only an attained chapter win awards its page, and a settled run stays settled across reloads', () => {
  const storage = new MemoryStorage();
  const journal = createChapterJournal(storage);
  assert.equal(journal.settle('locked', snapshot(2, 'won')).unlockedChapter, 1);
  assert.equal(journal.settle('training', snapshot(1, 'upgrade', true)).completedExperiments.length, 0);
  assert.equal(journal.settle('practice', { phase: 'won', elite: { defeated: true } }).lightningUnlocked, false);
  assert.equal(journal.settle('no-guardian', { ...snapshot(1, 'won'), elite: { defeated: false } }).lightningUnlocked, false);
  assert.equal(journal.settle('retired', snapshot(1, 'retired')).lightningUnlocked, false);
  assert.equal(createChapterJournal(storage).settle('retired', snapshot(1, 'won')).lightningUnlocked, false);
  let view = journal.settle('first', snapshot(1, 'won'));
  assert.deepEqual(view.completedChapters, [1]);
  assert.equal(view.lightningUnlocked, true);
  assert.equal(view.mirrorUnlocked, false);
  view = createChapterJournal(storage).settle('second', snapshot(2, 'won'));
  assert.deepEqual(view.completedChapters, [1, 2]);
  assert.equal(view.mirrorUnlocked, true);
  assert.deepEqual(createChapterJournal(storage).view(), view);
});

test('real experiments count on a loss or retirement, additive across two journals', () => {
  const storage = new MemoryStorage();
  const a = createChapterJournal(storage);
  const b = createChapterJournal(storage);
  assert.deepEqual(a.settle('swap', snapshot(1, 'lost', true)).completedExperiments, ['wind-order']);
  assert.equal(b.settle('first-boss', snapshot(1, 'won')).unlockedChapter, 2);
  const partial = a.settle('arc', snapshot(2, 'retired', true));
  assert.deepEqual(partial.completedExperiments, ['wind-order', 'triple-arc']);
  assert.equal(partial.mirrorUnlocked, false);
  assert.deepEqual(createChapterJournal(storage).view(), partial);
  assert.equal(b.settle('second-boss', snapshot(2, 'won')).mirrorUnlocked, true);
  assert.deepEqual(createChapterJournal(storage).view().completedExperiments, partial.completedExperiments);
});

test('old fire staff, research and wins stay in the original book without conferring a story win', () => {
  const storage = new MemoryStorage();
  const oldBook = createTrialJournal(storage);
  const old = oldBook.settle('old-run', {
    phase: 'won', stats: { kills: 42 }, progress: { usedChains: [['ice', 'mirror']] },
  }, 'won');
  assert.deepEqual(old.starters, ['ice', 'fire']);
  const journal = createChapterJournal(storage);
  assert.equal(journal.view().lightningUnlocked, false);
  journal.settle('new-run', snapshot(1, 'won'));
  assert.deepEqual(createTrialJournal(storage).view(), old);
});

test('blocked saves remain playable and a later successful save retries all receipts', () => {
  const storage = new MemoryStorage();
  const journal = createChapterJournal(storage);
  storage.setItem = () => { throw new Error('quota'); };
  const win = journal.settle('first', snapshot(1, 'won', true));
  assert.equal(win.persistent, false);
  assert.equal(win.lightningUnlocked, true);
  delete storage.setItem;
  const result = journal.settle('second', snapshot(2, 'won', true));
  assert.equal(result.persistent, true);
  assert.equal(result.mirrorUnlocked, true);
  assert.deepEqual(createChapterJournal(storage).view(), result);
});

test('existing W.07 chapter receipts open the tower and its separate mark survives reload', () => {
  const storage = new MemoryStorage();
  storage.setItem('wanxiang.wizard.chapters.v1.run.garden', '{"chapter":1,"outcome":"won","experiment":false}');
  storage.setItem('wanxiang.wizard.chapters.v1.run.corridor', '{"chapter":2,"outcome":"won","experiment":true}');
  const original = [...storage.data];
  const book = createChapterJournal(storage);
  assert.equal(book.view().unlockedChapter, 3);
  assert.deepEqual(storage.data, new Map(original));
  assert.equal(book.view().towerSealUnlocked, false);
  assert.equal(book.settle('practice', { ...snapshot(3, 'won', true), practice: true }).towerSealUnlocked, false);
  assert.equal(book.settle('midboss', snapshot(3, 'upgrade')).towerSealUnlocked, false);
  assert.deepEqual([...storage.data], original);

  const retired = book.settle('tower1', snapshot(3, 'retired', true));
  assert.deepEqual(retired.completedExperiments, ['triple-arc', 'echo-strike']);
  assert.equal(retired.towerSealUnlocked, false);
  assert.equal(book.settle('tower1', snapshot(3, 'won')).towerSealUnlocked, false);
  const mark = book.settle('tower2', snapshot(3, 'won'));
  assert.deepEqual(mark.completedChapters, [1, 2, 3]);
  assert.equal(mark.towerSealUnlocked, true);
  assert.equal(mark.mirrorUnlocked, true);
  assert.equal(mark.lightningUnlocked, true);
  assert.equal(mark.unlockedChapter, 3);
  assert.deepEqual(createChapterJournal(storage).view(), mark);
  assert.equal(storage.length, original.length + 2);
});

test('tower settlement requires both earlier clears and recovers from a failed save', () => {
  const storage = new MemoryStorage();
  const book = createChapterJournal(storage);
  assert.equal(book.settle('premature', snapshot(3, 'won', true)).towerSealUnlocked, false);
  book.settle('garden', snapshot(1, 'won'));
  assert.deepEqual(book.settle('premature', snapshot(3, 'lost', true)).completedExperiments, []);
  assert.equal(storage.length, 1);
  book.settle('corridor', snapshot(2, 'won'));
  storage.setItem = () => { throw new Error('quota'); };
  const inMemory = book.settle('tower', snapshot(3, 'won', true));
  assert.equal(inMemory.towerSealUnlocked, true);
  assert.equal(inMemory.awakeningReady, true, 'even a tower clear leaves the ritual pending');
  assert.equal(inMemory.spellSlots, 2);
  assert.equal(inMemory.persistent, false);
  delete storage.setItem;
  const saved = book.settle('tower', snapshot(3, 'retired'));
  assert.equal(saved.persistent, true);
  assert.deepEqual(createChapterJournal(storage).view(), saved);
  assert.deepEqual(saved.completedExperiments, ['echo-strike']);
});

test('a first story clear grants loadout choices, persisted independently of win receipts', () => {
  const storage = new MemoryStorage();
  const fresh = createChapterJournal(storage);
  assert.equal(fresh.view().equipmentUnlocked, false);
  assert.equal(fresh.equipTip('fork'), false);
  assert.equal(storage.length, 0);
  fresh.settle('practice', {...snapshot(1,'won'), practice: true});
  assert.equal(fresh.equipTip('fork'), false);
  fresh.settle('actual', snapshot(1,'won'));
  const receipt = storage.getItem('wanxiang.wizard.chapters.v1.run.actual');
  const returning = createChapterJournal(storage);
  assert.equal(returning.view().staffTip, 'plain');
  assert.equal(returning.view().equipmentUnlocked, true);
  assert.equal(returning.equipTip('fork'), true);
  assert.equal(createChapterJournal(storage).view().staffTip, 'fork');
  assert.equal(returning.equipTip('unknown'), false);
  assert.equal(returning.equipTip('plain'), true);
  assert.equal(createChapterJournal(storage).view().staffTip, 'plain');
  assert.equal(storage.getItem('wanxiang.wizard.chapters.v1.run.actual'), receipt);
});

test('frost recipe bookmarks and personal bests survive reload without unlocking or equipping spells', () => {
  const store = new MemoryStorage();
  const book = createChapterJournal(store);
  assert.equal(book.bookmarkRecipe('ice'), false);
  book.settle('garden-win', snapshot(1, 'won'));
  const encounter = { ...snapshot(2, 'retired'), frostCircuit: { totals: { bestShellHits: 4, bestBlocked: 1 } } };
  assert.deepEqual(book.settle('practice', {...encounter, practice: true}).frostRecords, {bestShellHits: 0, bestBlocked: 0});
  book.settle('corridor-A', encounter);
  book.settle('corridor-A', {...encounter, frostCircuit: {totals: {bestShellHits: 10}}});
  book.settle('corridor-B', {...encounter, frostCircuit: {totals: {bestShellHits: 1, bestBlocked: 3}}});
  assert.equal(book.bookmarkRecipe('fire'), false);
  assert.equal(book.bookmarkRecipe('lightning'), true);
  const reloaded = createChapterJournal(store).view();
  assert.deepEqual(reloaded.completedChapters, [1]);
  assert.deepEqual(reloaded.frostRecords, {bestShellHits: 4, bestBlocked: 3});
  assert.equal(reloaded.frostBookmark, 'lightning');
  assert.equal(reloaded.mirrorUnlocked, false);
  assert.equal(reloaded.staffTip, 'plain');
});

test('a chapter-two first clear awards the mirror page and tower; only an explicit awakening opens slot three', () => {
  const storage = new MemoryStorage();
  const book = createChapterJournal(storage);
  assert.equal(book.awakenStaff(), false);
  book.settle('first', snapshot(1, 'won'));
  book.settle('rehearsal', {...snapshot(2, 'won'), practice:true});
  book.settle('lost', snapshot(2, 'lost'));
  assert.equal(book.awakenStaff(), false);
  const pending = book.settle('queen', snapshot(2, 'won'));
  assert.equal(pending.unlockedChapter, 3);
  assert.ok(pending.mirrorUnlocked && pending.awakeningReady);
  assert.equal(pending.spellSlots, 2);
  const saved = new Map(storage.data);
  const secondTab = createChapterJournal(storage);
  assert.deepEqual(secondTab.view(), pending);
  assert.deepEqual(new Map(storage.data), saved);
  const preAwakeningTower = createCampaignBattle({chapter:3, ...pending}, true);
  assert.deepEqual(preAwakeningTower.spellChain, ['ice','mirror']);
  assert.equal(preAwakeningTower.setSpellChain(['ice','mirror','lightning']), false);
  assert.equal(preAwakeningTower.lastRejectReason, 'locked-slot');
  assert.equal(preAwakeningTower.restart().spellSlots, 2);

  assert.equal(secondTab.awakenStaff(), true);
  assert.equal(book.awakenStaff(), false, 'another tab activated it once');
  const awakened = createChapterJournal(storage).view();
  assert.ok(awakened.comboAwakened && !awakened.awakeningReady && awakened.spellSlots === 3);
  assert.equal(storage.getItem('wanxiang.wizard.chapters.v1.awakenedFrom'), 'queen');
  assert.deepEqual(book.settle('queen', snapshot(2,'won')), awakened);
  for (const chapter of [1,2,3]) {
    const run = createCampaignBattle({chapter, ...awakened}, true);
    assert.equal(run.spellSlots, 3);
    assert.equal(run.restart().spellSlots, 3);
  }
});

test('old chapter-two victory receipts retain the third socket without rewriting any storage', () => {
  const storage = new MemoryStorage();
  const key = n => 'wanxiang.wizard.chapters.v1.run.w15-'+n;
  for (const n of [1,2]) storage.setItem(key(n), JSON.stringify({chapter:n, outcome:'won', experiment:false}));
  const saved = new Map(storage.data);
  const book = createChapterJournal(storage);
  assert.ok(book.view().comboAwakened);
  assert.equal(book.view().awakeningReady, false);
  assert.equal(book.awakenStaff(), false);
  assert.deepEqual(storage.data, saved);
});

test('an activation remains usable in memory on quota failure and retries without repeating the action', () => {
  const storage = new MemoryStorage();
  const book = createChapterJournal(storage);
  book.settle('first', snapshot(1, 'won'));
  storage.setItem = () => {throw new Error('quota');};
  book.settle('queen', snapshot(2,'won'));
  assert.ok(book.awakenStaff());
  assert.equal(book.view().spellSlots, 3);
  assert.equal(book.view().persistent, false);
  delete storage.setItem;
  assert.equal(book.awakenStaff(), false);
  assert.deepEqual(createChapterJournal(storage).view(), book.view());
});

test('an orphaned activation cannot grant a third slot against a different victory receipt', () => {
  const storage = new MemoryStorage();
  storage.setItem('wanxiang.wizard.chapters.v1.awakenedFrom', 'missing');
  const book = createChapterJournal(storage);
  book.settle('first', snapshot(1,'won'));
  book.settle('queen', snapshot(2,'won'));
  assert.ok(book.view().awakeningReady);
  assert.equal(book.view().spellSlots, 2);
});

test('every chapter room and practice uses the explicit entitlement, including a restarted run', () => {
  for (const comboAwakened of [false,true]) {
    const slots = comboAwakened ? 3 : 2;
    const options = {comboAwakened, spellSlots:3, mirrorUnlocked:true};
    for (const chapter of [1,2,3]) {
      for (const run of [createCampaignBattle({chapter,...options}, true),createWardPractice({chapter,...options})]) {
        assert.equal(run.spellSlots, slots);
        assert.ok(!run.setSpellChain(['ice','mirror','lightning']) || comboAwakened);
        assert.equal(run.restart().spellSlots, slots);
        if (chapter === 3) assert.deepEqual(run.spellChain,comboAwakened ? ['ice','mirror','lightning'] : ['ice','mirror']);
      }
    }
    for (const run of [new EquipmentPractice(options), createBridgePractice(options),
      new CorridorBossPractice(options), new WindPracticeBattle(options)]) {
      assert.equal(run.snapshot().practice, true);
      assert.equal(run.spellSlots, slots);
      assert.equal(run.restart().spellSlots, slots);
    }
  }
});
