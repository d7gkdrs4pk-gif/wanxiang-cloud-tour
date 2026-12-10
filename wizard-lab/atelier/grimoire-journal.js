import {GLASS_RULE_CARDS, GLASS_SCHOOL_CARDS} from './glass-rules.js?v=g1';

// Each unlocked page gets its own marker. Two tabs can find different pages
// at the same time without overwriting either discovery or the campaign save.
const prefix = 'wanxiang.wizard.grimoire.v1.';
const catalogue = {
  spells: ['ice', ...Object.keys(GLASS_SCHOOL_CARDS)],
  rules: Object.keys(GLASS_RULE_CARDS),
};
const sections = Object.entries(catalogue);

export function createGrimoireJournal(storage) {
  const known = {spells: new Set(['ice']), rules: new Set()};

  function view() {
    let persistent = false;
    try {
      const store = storage === undefined ? globalThis.localStorage : storage;
      if (store) {
        persistent = typeof store.setItem === 'function';
        const unsaved = [];
        for (const [section, ids] of sections) {
          for (const id of ids) {
            if (section === 'spells' && id === 'ice') continue;
            const key = prefix + section + '.' + id;
            if (store.getItem(key) === '1') {
              known[section].add(id);
            } else if (known[section].has(id)) {
              unsaved.push(key);
            }
          }
        }
        for (const key of unsaved) {
          store.setItem(key, '1');
          if (store.getItem(key) !== '1') persistent = false;
        }
      }
    } catch {
      // Storage can be denied at access time or run out during a write. All
      // discoveries stay usable in memory and the next visit retries them.
      persistent = false;
    }
    return {
      spells: catalogue.spells.filter(id => known.spells.has(id)),
      rules: catalogue.rules.filter(id => known.rules.has(id)),
      persistent,
    };
  }

  function discover(pages) {
    for (const [section, ids] of sections) {
      const found = pages?.[section];
      if (!Array.isArray(found)) continue;
      for (const id of found) {
        if (ids.includes(id)) known[section].add(id);
      }
    }
    return view();
  }

  return {view, discover};
}
