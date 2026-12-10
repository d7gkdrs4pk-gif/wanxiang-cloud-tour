import assert from 'node:assert/strict';
import test from 'node:test';
import {createGrimoireJournal} from '../atelier/grimoire-journal.js';

class Storage {
  data = new Map();
  writes = [];
  getItem(key) { return this.data.get(key) ?? null; }
  setItem(key, value) { this.data.set(key, value); this.writes.push(key); }
}

test('a fresh book contains the starter; only genuine, distinct pages persist on reload', () => {
  const store = new Storage();
  const book = createGrimoireJournal(store);
  const initial = {spells:['ice'], rules:[], persistent:true};
  assert.deepEqual(book.view(), initial);
  assert.deepEqual(book.discover({spells:'fire', rules:[null, {}, 'unknown']}), initial);
  assert.equal(store.writes.length, 0);
  const seen = book.discover({spells:['fire','fire','mirror'], rules:['pull','pull']});
  assert.deepEqual(seen, {spells:['ice','fire'], rules:['pull'], persistent:true});
  book.discover(seen);
  assert.equal(store.writes.length, 2);
  seen.spells.push('wind');
  assert.deepEqual(createGrimoireJournal(store).view().spells, ['ice','fire']);
  assert.deepEqual(createGrimoireJournal(store).view().rules, ['pull']);
});

test('interleaved discoveries in multiple tabs preserve all pages and other saves', () => {
  const store = new Storage();
  const story = 'wanxiang.wizard.chapters.v1.run.old';
  store.data.set(story, '{"chapter":3}');
  const a = createGrimoireJournal(store);
  const b = createGrimoireJournal(store);
  a.view(); b.view();
  a.discover({spells:['wind']});
  b.discover({rules:['split']});
  assert.deepEqual(a.discover({rules:['trace']}), {
    spells:['ice','wind'], rules:['trace','split'], persistent:true,
  });
  assert.deepEqual(a.view(), b.view());
  assert.equal(store.getItem(story), '{"chapter":3}');
  assert.ok(store.writes.every(k => k.startsWith('wanxiang.wizard.grimoire.v1.')));
});

test('invalid and future records are skipped individually and kept intact', () => {
  const store = new Storage();
  const prefix = 'wanxiang.wizard.grimoire.v1.';
  store.data.set(prefix+'rules.split', '1');
  store.data.set(prefix+'rules.pull', '{"unlocked":true}');
  store.data.set(prefix+'spells.fire', true);
  store.data.set(prefix+'rules.future', '1');
  const book = createGrimoireJournal(store);
  assert.deepEqual(book.view(), {spells:['ice'], rules:['split'], persistent:true});
  assert.equal(store.writes.length, 0);
  assert.equal(store.getItem(prefix+'rules.future'), '1');
  assert.deepEqual(book.discover({spells:['fire']}).spells, ['ice','fire']);
  assert.equal(store.getItem(prefix+'rules.pull'), '{"unlocked":true}');
});

test('unavailable storage leaves a session book; a failed write retries without masking other discoveries', () => {
  for (const inaccessible of [null, {getItem() { throw new Error('denied'); }}]) {
    const isolated = createGrimoireJournal(inaccessible);
    assert.deepEqual(isolated.discover({spells:['wind']}), {spells:['ice','wind'],rules:[],persistent:false});
    assert.deepEqual(isolated.view().spells, ['ice','wind']);
  }
  const store = new Storage();
  createGrimoireJournal(store).discover({rules:['split']});
  const book = createGrimoireJournal(store);
  store.setItem = () => { throw new Error('quota'); };
  assert.deepEqual(book.discover({spells:['wind']}), {
    spells:['ice','wind'],rules:['split'],persistent:false,
  });
  assert.equal(book.view().persistent, false);
  store.setItem = () => {};
  assert.equal(book.view().persistent, false);
  delete store.setItem;
  const recovered = book.view();
  assert.equal(recovered.persistent,true);
  assert.deepEqual(createGrimoireJournal(store).view(), recovered);
});
