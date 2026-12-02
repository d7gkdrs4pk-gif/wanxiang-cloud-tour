import { MAX_CHAIN_LENGTH, SPELL_ORDER } from './spells.js?v=w057a';

// One small receipt per settled run. Two tabs can save different runs without
// overwriting each other's totals. The prefix also isolates the trial from W.05.
const RUN_PREFIX = 'wanxiang.wizard.garden.trial.v1.run.';
const OUTCOMES = new Set(['won', 'lost', 'retired']);
const VALID_ID = /^[a-zA-Z0-9_-]{1,90}$/;
const FIRE_REQUIREMENT = 12;
const spellIds = new Set(SPELL_ORDER);

export function createTrialId() {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  if (globalThis.crypto?.getRandomValues) {
    return Array.from(globalThis.crypto.getRandomValues(new Uint32Array(4)), n => n.toString(36)).join('-');
  }
  return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
}

function validChain(chain) {
  return Array.isArray(chain) && chain.length > 0 && chain.length <= MAX_CHAIN_LENGTH &&
    Array.from(chain).every(id => spellIds.has(id));
}

function normalizeReceipt(value) {
  if (!value || !OUTCOMES.has(value.outcome) ||
      !Number.isSafeInteger(value.kills) || value.kills < 0 ||
      !Array.isArray(value.chains)) return null;
  const keys = new Set();
  for (const key of value.chains) {
    if (typeof key === 'string' && key.length <= 30 && validChain(key.split('>'))) keys.add(key);
  }
  return { outcome: value.outcome, kills: value.kills, chains: [...keys] };
}

function goal(id, title, description, value, target) {
  return { id, title, description, current: Math.min(value, target), target, done: value >= target };
}

export function createTrialJournal(storage) {
  const records = new Map();
  const pending = new Map();
  let persistent = false;

  function readReceipt(key) {
    const raw = storage.getItem(key);
    if (!raw) return null;
    let value;
    try { value = JSON.parse(raw); } catch { return null; }
    return normalizeReceipt(value);
  }

  function sync() {
    try {
      if (storage === undefined) storage = globalThis.localStorage;
      if (!storage) return;
      const saved = new Map();
      for (let i = 0; i < storage.length; i++) {
        const key = storage.key(i);
        if (!key?.startsWith(RUN_PREFIX)) continue;
        const id = key.slice(RUN_PREFIX.length);
        if (!VALID_ID.test(id)) continue;
        const receipt = readReceipt(key);
        if (receipt) saved.set(id, receipt);
      }
      records.clear();
      for (const [id, receipt] of saved) records.set(id, receipt);
      for (const [id, receipt] of pending) {
        if (!records.has(id)) {
          records.set(id, receipt);
          storage.setItem(RUN_PREFIX + id, JSON.stringify(receipt));
        }
        pending.delete(id);
      }
      persistent = true;
    } catch {
      persistent = false;
      for (const [id, receipt] of pending) if (!records.has(id)) records.set(id, receipt);
    }
  }

  function view() {
    let wins = 0, bestKills = 0, totalKills = 0;
    const keys = new Set();
    for (const receipt of records.values()) {
      wins += Number(receipt.outcome === 'won');
      bestKills = Math.max(bestKills, receipt.kills);
      totalKills += receipt.kills;
      for (const key of receipt.chains) keys.add(key);
    }
    const knownChains = [...keys].map(key => key.split('>'));
    const widest = knownChains.reduce((max, chain) => Math.max(max, new Set(chain).size), 0);
    const goals = [
      goal('ember', '余烬手记', '累计收割 12 只怪物，解锁火球起手。', totalKills, FIRE_REQUIREMENT),
      goal('pair', '双色墨迹', '把两种不同法术接起来，实际施放一次。', widest, 2),
      goal('trio', '三色墨迹', '在同一次施法中接入三种不同法术。', widest, 3),
      goal('warden', '守园人', '击败一次花园守卫。', wins, 1),
    ];
    const next = goals.find(entry => !entry.done);
    const starters = totalKills >= FIRE_REQUIREMENT ? ['ice', 'fire'] : ['ice'];
    return {
      runs: records.size, wins, bestKills, totalKills, knownChains, goals, starters, persistent,
      nextGoal: next?.description ?? '试试交换主体法术，用另一套组合击败守卫。',
    };
  }

  function settle(id, snapshot, outcome) {
    if (typeof id !== 'string' || !VALID_ID.test(id) || !snapshot ||
        outcome !== snapshot.phase || !OUTCOMES.has(outcome)) return view();
    const used = Array.isArray(snapshot.progress?.usedChains) ? snapshot.progress.usedChains : [];
    const receipt = normalizeReceipt({
      kills: snapshot.stats?.kills, outcome,
      chains: used.filter(validChain).map(chain => chain.join('>')),
    });
    if (!receipt) return view();
    if (!records.has(id)) {
      records.set(id, receipt);
      pending.set(id, receipt);
    }
    sync();
    return view();
  }

  sync();
  return { view, settle };
}
