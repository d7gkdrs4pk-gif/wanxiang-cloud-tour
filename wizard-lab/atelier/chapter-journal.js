// W.06 receipts did not distinguish a story run from practice. Its research
// book stays in its own namespace; only a chapter battle unlocks a story page.
const runPrefix = 'wanxiang.wizard.chapters.v1.run.';
const tipKey = 'wanxiang.wizard.chapters.v1.staffTip';
const awakenKey = 'wanxiang.wizard.chapters.v1.awakenedFrom';
const bookmarkKey = 'wanxiang.wizard.chapters.v1.frostBookmark';
const validRecipe = id => id === 'ice' || id === 'lightning';
const bestCount = value => Number.isSafeInteger(value) && value > 0 ? value : 0;
const validRunId = /^[a-zA-Z0-9_-]{1,90}$/;
const chapterExperiments = new Map([[1, 'wind-order'], [2, 'triple-arc'], [3, 'echo-strike']]);
const outcomes = new Set(['won', 'lost', 'retired']);

function readReceipt(raw) {
  try {
    const record = JSON.parse(raw);
    if (chapterExperiments.has(record?.chapter) && outcomes.has(record.outcome)
        && typeof record.experiment === 'boolean') return record;
  } catch { /* Ignore an unreadable record and preserve the rest of the book. */ }
  return null;
}

export function createChapterJournal(storage) {
  const records = new Map();
  const pending = new Map();
  const victories = new Set();
  const experiments = new Set();
  let persistent = false;
  // A new-victory receipt grants eligibility. A separate acknowledgment names
  // that receipt, so replaying or settling in another tab never resets a staff.
  let awakenedFrom = null, awakeningPending = false;
  let corridorWin = null, legacyAwakened = false;
  let frostBookmark = null, bookmarkPending = false;
  const frostRecords = {bestShellHits: 0, bestBlocked: 0};
  let selectedTip = 'plain', tipPending = false;

  function sync() {
    try {
      if (storage === undefined) storage = globalThis.localStorage;
      if (storage) {
        if (bookmarkPending) {
          storage.setItem(bookmarkKey, frostBookmark);
          bookmarkPending = false;
        } else {
          const saved = storage.getItem(bookmarkKey);
          frostBookmark = validRecipe(saved) ? saved : null;
        }
        if (tipPending) {
          storage.setItem(tipKey, selectedTip);
          tipPending = false;
        } else {
          selectedTip = storage.getItem(tipKey) === 'fork' ? 'fork' : 'plain';
        }
        for (let i = 0; i < storage.length; i++) {
          const key = storage.key(i);
          if (!key?.startsWith(runPrefix)) continue;
          const id = key.slice(runPrefix.length);
          if (!validRunId.test(id)) continue;
          const receipt = readReceipt(storage.getItem(key));
          if (receipt) records.set(id, receipt);
        }
        for (const [id, receipt] of pending) {
          // Another tab or a previous settlement may already own this run ID.
          const saved = readReceipt(storage.getItem(runPrefix + id));
          if (saved) records.set(id, saved);
          else storage.setItem(runPrefix + id, JSON.stringify(receipt));
          pending.delete(id);
        }
        if (awakeningPending) {
          storage.setItem(awakenKey, awakenedFrom);
          awakeningPending = false;
        } else {
          awakenedFrom = storage.getItem(awakenKey);
        }
        persistent = true;
      }
    } catch {
      // Keep pending receipts playable in memory. Retry on the next settlement.
      persistent = false;
    }
    victories.clear();
    experiments.clear();
    frostRecords.bestShellHits = frostRecords.bestBlocked = 0;
    corridorWin = null;
    legacyAwakened = false;
    for (const [id, record] of records) {
      if (record.chapter === 2 && record.outcome === 'won') {
        corridorWin ??= id;
        // W.07–W.15 receipts had no format marker; the third socket was
        // already available in any intact save containing those two victories.
        if (record.version === undefined) legacyAwakened = true;
      }
      frostRecords.bestShellHits = Math.max(frostRecords.bestShellHits, bestCount(record.frost?.bestShellHits));
      frostRecords.bestBlocked = Math.max(frostRecords.bestBlocked, bestCount(record.frost?.bestBlocked));
      if (record.outcome === 'won') victories.add(record.chapter);
      if (record.experiment) experiments.add(chapterExperiments.get(record.chapter));
    }
  }

  function view() {
    const chapters = [];
    for (const chapter of chapterExperiments.keys()) {
      if (!victories.has(chapter)) break;
      chapters.push(chapter);
    }
    const unlockedChapter = Math.min(chapters.length + 1, chapterExperiments.size);
    const mirrorUnlocked = chapters.length >= 2;
    const receipt = records.get(awakenedFrom);
    const comboAwakened = mirrorUnlocked && (legacyAwakened || (receipt?.chapter === 2 && receipt.outcome === 'won'));
    return {
      unlockedChapter,
      lightningUnlocked: chapters.length >= 1,
      equipmentUnlocked: chapters.length >= 1,
      staffTip: chapters.length ? selectedTip : 'plain',
      frostBookmark: chapters.length ? frostBookmark : null,
      frostRecords: {...frostRecords},
      mirrorUnlocked,
      awakeningReady: mirrorUnlocked && !comboAwakened,
      comboAwakened,
      spellSlots: comboAwakened ? 3 : 2,
      towerSealUnlocked: chapters.length >= 3,
      completedChapters: chapters,
      completedExperiments: [...chapterExperiments].filter(([chapter, id]) =>
        chapter <= unlockedChapter && experiments.has(id)).map(([, id]) => id),
      persistent,
    };
  }

  function settle(id, snapshot) {
    const info = snapshot?.chapterInfo;
    if (snapshot?.practice === true || typeof id !== 'string' || !validRunId.test(id) || !chapterExperiments.has(info?.number)
        || !outcomes.has(snapshot.phase) || (snapshot.phase === 'won' && snapshot.elite?.defeated !== true)) {
      return view();
    }
    sync();
    const current = view();
    if (records.has(id) || info.number > current.unlockedChapter) return current;
    const record = {
      version: 2, chapter: info.number, outcome: snapshot.phase,
      experiment: info.experiment?.id === chapterExperiments.get(info.number) && info.experiment.done === true,
    };
    const scores = snapshot.frostCircuit?.totals;
    if (current.lightningUnlocked && (bestCount(scores?.bestShellHits) || bestCount(scores?.bestBlocked))) {
      record.frost = {bestShellHits: bestCount(scores.bestShellHits), bestBlocked: bestCount(scores.bestBlocked)};
    }
    // Separate immutable receipts keep simultaneous runs additive. A retry of
    // the same end screen cannot turn a retirement into a chapter victory.
    records.set(id, record);
    pending.set(id, record);
    sync();
    return view();
  }

  function awakenStaff() {
    sync();
    if (!view().awakeningReady) return false;
    awakenedFrom = corridorWin;
    awakeningPending = true;
    sync();
    return true;
  }

  function equipTip(tip) {
    if (!victories.has(1) || (tip !== 'fork' && tip !== 'plain')) return false;
    selectedTip = tip;
    tipPending = true;
    sync();
    return true;
  }

  function bookmarkRecipe(lead) {
    if (!victories.has(1) || !validRecipe(lead)) return false;
    frostBookmark = lead;
    bookmarkPending = true;
    sync();
    return true;
  }

  sync();
  return { view, settle, awakenStaff, equipTip, bookmarkRecipe };
}
