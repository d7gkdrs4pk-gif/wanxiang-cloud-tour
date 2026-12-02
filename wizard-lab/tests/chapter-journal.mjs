import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createChapterJournal } from '../atelier/chapter-journal.js';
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
      experiment: { id: chapter === 1 ? 'wind-order' : 'triple-arc', done: experimentDone },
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
