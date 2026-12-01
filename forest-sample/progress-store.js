// F.3.1 local chapter progress. Actual simulation results grant progress;
// URL parameters and equipment ownership never act as a completion record.
export const PROGRESS_STORAGE_KEY = 'fengming-forest-progress-v1';
const VERSION = 1, MAX_SEEN = 128, MAX_CHARS = 64000;
const LEVEL_IDS = Object.freeze(['forest-1', 'ravine-2']);
const modes = new Set(['story', 'guardian-trial']);
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value);
const token = value => typeof value === 'string' && value.trim().length > 0 &&
  value.trim().length <= 160 && !/[\x00-\x1f\x7f]/.test(value) ? value.trim() : null;

export function createProgressStore(options = {}) {
  if (!plain(options)) options = {};
  const key = typeof options.key === 'string' && options.key.length > 0 && options.key.length <= 200
    ? options.key : PROGRESS_STORAGE_KEY;
  let storage = null, writeAllowed = true, saveStatus = 'memory-only';
  let saveReason = 'storage-unavailable', recovery = 'new', revision = 0;
  let cleared = new Set(), clearModes = {}, selectedLevel = 'forest-1', seenVictories = [];
  const seen = new Set();
  const orderedCleared = () => LEVEL_IDS.filter(id => cleared.has(id));
  const unlocked = () => cleared.has('forest-1') ? [...LEVEL_IDS] : ['forest-1'];
  function persisted() {
    return { schemaVersion: VERSION, cleared: orderedCleared(),
      clearModes: Object.fromEntries(orderedCleared().map(id => [id, clearModes[id]])),
      selectedLevel, seenVictories: [...seenVictories] };
  }
  function persist() {
    if (!storage || !writeAllowed) return false;
    const json = JSON.stringify(persisted());
    try {
      storage.setItem(key, json);
      if (storage.getItem(key) !== json) {
        saveStatus = 'memory-only'; saveReason = 'storage-verify-failed'; return false;
      }
      saveStatus = 'saved'; saveReason = null; return true;
    } catch { saveStatus = 'memory-only'; saveReason = 'storage-write-failed'; return false; }
  }
  function loadObject(data) {
    // Unlocks are derived only from canonical cleared ids. Saved numeric fields,
    // URL ids, a saved unlocked array, and equipment ids are not consumed.
    const valid = new Set(Array.isArray(data.cleared) ? data.cleared.filter(id => LEVEL_IDS.includes(id)) : []);
    cleared = valid.has('forest-1') ? valid : new Set();
    clearModes = {};
    for (const id of orderedCleared()) {
      const mode = plain(data.clearModes) ? data.clearModes[id] : null;
      clearModes[id] = id === 'ravine-2' ? 'story' : modes.has(mode) ? mode : 'story';
    }
    selectedLevel = unlocked().includes(data.selectedLevel) ? data.selectedLevel : 'forest-1';
    const list = Array.isArray(data.seenVictories) ? data.seenVictories : [];
    seenVictories = [...new Set(list.map(token).filter(Boolean))].slice(-MAX_SEEN);
    seen.clear(); for (const id of seenVictories) seen.add(id);
  }
  try {
    storage = Object.prototype.hasOwnProperty.call(options, 'storage') ? options.storage : globalThis.localStorage;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') storage = null;
  } catch { storage = null; }
  if (storage) {
    let raw;
    try { raw = storage.getItem(key); }
    catch { writeAllowed = false; recovery = 'unavailable'; saveReason = 'storage-read-failed'; }
    if (writeAllowed) {
      if (raw == null) recovery = 'new';
      else if (typeof raw !== 'string' || raw.length > MAX_CHARS) {
        writeAllowed = false; recovery = 'unavailable'; saveReason = 'oversized-save';
      } else {
        try {
          const data = JSON.parse(raw);
          if (!plain(data)) recovery = 'reset-invalid';
          else if (data.schemaVersion === VERSION || data.schemaVersion === 0 || data.schemaVersion === undefined) {
            loadObject(data);
            recovery = data.schemaVersion === VERSION
              ? JSON.stringify(data) === JSON.stringify(persisted()) ? 'loaded' : 'repaired'
              : 'migrated';
          } else {
            writeAllowed = false; recovery = 'unsupported-schema'; saveReason = 'unsupported-schema';
          }
        } catch { recovery = 'reset-invalid'; }
      }
      if (writeAllowed) persist();
    }
  }
  function snapshot() {
    return { schemaVersion: VERSION, cleared: orderedCleared(), clearModes: { ...clearModes },
      unlocked: unlocked(), selectedLevel, lastLevel: selectedLevel,
      saveStatus, saveReason, recovery, revision, seenVictoryCount: seenVictories.length };
  }
  const outcome = (ok, changed, reason, newlyUnlocked = []) => ({ ok, changed, reason,
    unlocked: unlocked(), newlyUnlocked: [...newlyUnlocked], cleared: orderedCleared(),
    clearModes: { ...clearModes }, selectedLevel, saveStatus, saveReason });
  function recordVictory(input = {}) {
    if (!plain(input)) return outcome(false, false, 'invalid-victory-envelope');
    const runId = token(input.runId), r = input.result;
    if (!runId || !plain(r)) return outcome(false, false, 'invalid-victory-envelope');
    if (r.phase !== 'won' || r.practice !== false || !LEVEL_IDS.includes(r.levelId) ||
        !modes.has(r.mode) || !Number.isFinite(r.time) || r.time < 0 ||
        !Number.isFinite(r.guardianDefeatedAt) || r.guardianDefeatedAt < 0 || r.guardianDefeatedAt > r.time + 1e-7)
      return outcome(false, false, 'not-a-completed-run');
    if (r.levelId === 'ravine-2' && (r.mode !== 'story' || !unlocked().includes('ravine-2')))
      return outcome(false, false, r.mode !== 'story' ? 'practice-does-not-clear-chapter' : 'chapter-locked');
    if (seen.has(runId)) return outcome(true, false, 'already-recorded');
    seen.add(runId); seenVictories.push(runId);
    while (seenVictories.length > MAX_SEEN) seen.delete(seenVictories.shift());
    const before = unlocked();
    cleared.add(r.levelId);
    // A genuine story completion supersedes a trial unlock; never downgrade it.
    if (clearModes[r.levelId] !== 'story') clearModes[r.levelId] = r.mode;
    revision++; persist();
    return outcome(true, true, null, unlocked().filter(id => !before.includes(id)));
  }
  function selectLevel(id) {
    if (!LEVEL_IDS.includes(id)) return outcome(false, false, 'unknown-chapter');
    if (!unlocked().includes(id)) return outcome(false, false, 'chapter-locked');
    const changed = selectedLevel !== id;
    if (changed) { selectedLevel = id; revision++; persist(); }
    return outcome(true, changed, null);
  }
  return { snapshot, recordVictory, selectLevel };
}
