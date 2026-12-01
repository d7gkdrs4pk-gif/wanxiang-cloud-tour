// F.3.1 local equipment ownership. No combat state, damage, consumables,
// currencies or numeric bonuses are stored here. The game supplies real loot.
import { WEAPONS, DEFAULT_WEAPON_ID, STARTER_WEAPON_IDS } from './weapon-data.js?v=f2-9';
import { ARMORS, DEFAULT_ARMOR_ID } from './gear-data.js?v=f3-1';

export const EQUIPMENT_STORAGE_KEY = 'fengming-forest-equipment-v1';
const VERSION = 2, MAX_SEEN = 128, MAX_SAVE_CHARS = 96000;
const weaponIds = new Set(WEAPONS.map(w => w.id));
const starterIds = new Set(STARTER_WEAPON_IDS.filter(id => weaponIds.has(id)));
const armorIds = new Set(ARMORS.map(a => a.id));
const starterArmorIds = new Set([DEFAULT_ARMOR_ID]);
const sources = new Set(['elite', 'guardian']);
const token = value => typeof value === 'string' && value.trim().length > 0 &&
  value.trim().length <= 160 && !/[\x00-\x1f\x7f]/.test(value) ? value.trim() : null;
const plain = value => !!value && typeof value === 'object' && !Array.isArray(value);
const pairKey = (runId, dropId) => runId + '\u0000' + dropId;
const orderedOwned = values => WEAPONS.map(w => w.id).filter(id => values.has(id));
const orderedArmor = values => ARMORS.map(a => a.id).filter(id => values.has(id));

export function createEquipmentStore(options = {}) {
  if (!plain(options)) options = {};
  const key = typeof options.key === 'string' && options.key.length > 0 && options.key.length <= 200
    ? options.key : EQUIPMENT_STORAGE_KEY;
  let storage = null, writeAllowed = true, saveStatus = 'memory-only';
  let saveReason = 'storage-unavailable', recovery = 'new', revision = 0;
  let owned = new Set(starterIds), equipped = DEFAULT_WEAPON_ID, seenLoot = [];
  let ownedArmor = new Set(starterArmorIds), equippedArmor = DEFAULT_ARMOR_ID;
  if (!owned.has(equipped)) owned.add(equipped);
  const seen = new Set();

  function rebuildSeen(entries) {
    const newest = [], unique = new Set();
    if (Array.isArray(entries)) for (let i = entries.length - 1; i >= 0 && newest.length < MAX_SEEN; i--) {
      const row = entries[i]; if (!plain(row)) continue;
      const runId = token(row.runId), dropId = token(row.dropId);
      if (!runId || !dropId) continue;
      const k = pairKey(runId, dropId); if (unique.has(k)) continue;
      unique.add(k); newest.push({ runId, dropId });
    }
    seenLoot = newest.reverse(); seen.clear();
    for (const row of seenLoot) seen.add(pairKey(row.runId, row.dropId));
  }
  function loadObject(data) {
    const validOwned = new Set(starterIds);
    if (Array.isArray(data.owned)) for (const id of data.owned)
      if (typeof id === 'string' && weaponIds.has(id)) validOwned.add(id);
    owned = validOwned;
    equipped = typeof data.equipped === 'string' && owned.has(data.equipped)
      ? data.equipped : DEFAULT_WEAPON_ID;
    if (!owned.has(equipped)) { owned.add(DEFAULT_WEAPON_ID); equipped = DEFAULT_WEAPON_ID; }
    // V1 had only a weapon slot. Its valid weapon collection/selection survives
    // migration; newly introduced armor starts with cloth, never inferred stats.
    ownedArmor = new Set(starterArmorIds);
    if (data.schemaVersion === VERSION && Array.isArray(data.ownedArmor))
      for (const id of data.ownedArmor)
        if (typeof id === 'string' && armorIds.has(id)) ownedArmor.add(id);
    equippedArmor = data.schemaVersion === VERSION && typeof data.equippedArmor === 'string' &&
      ownedArmor.has(data.equippedArmor) ? data.equippedArmor : DEFAULT_ARMOR_ID;
    rebuildSeen(data.seenLoot);
  }
  function persisted() {
    return { schemaVersion: VERSION, owned: orderedOwned(owned), equipped,
      ownedArmor: orderedArmor(ownedArmor), equippedArmor,
      seenLoot: seenLoot.map(row => ({ ...row })) };
  }
  function persist() {
    if (!storage || !writeAllowed) return false;
    const json = JSON.stringify(persisted());
    try {
      storage.setItem(key, json);
      // Verify before claiming persistence; a denied/no-op storage shim must
      // never produce a misleading "saved" UI state.
      if (storage.getItem(key) !== json) {
        saveStatus = 'memory-only'; saveReason = 'storage-verify-failed'; return false;
      }
      saveStatus = 'saved'; saveReason = null; return true;
    } catch {
      saveStatus = 'memory-only'; saveReason = 'storage-write-failed'; return false;
    }
  }
  try {
    storage = Object.prototype.hasOwnProperty.call(options, 'storage') ? options.storage : globalThis.localStorage;
    if (!storage || typeof storage.getItem !== 'function' || typeof storage.setItem !== 'function') storage = null;
  } catch { storage = null; }
  if (storage) {
    let raw;
    try { raw = storage.getItem(key); }
    catch { writeAllowed = false; saveReason = 'storage-read-failed'; recovery = 'unavailable'; }
    if (writeAllowed) {
      if (raw == null) recovery = 'new';
      else if (typeof raw !== 'string' || raw.length > MAX_SAVE_CHARS) {
        writeAllowed = false; saveReason = 'oversized-save'; recovery = 'unavailable';
      } else {
        try {
          const data = JSON.parse(raw);
          if (!plain(data)) recovery = 'reset-invalid';
          else if (data.schemaVersion === VERSION || data.schemaVersion === 1 || data.schemaVersion === 0 || data.schemaVersion === undefined) {
            loadObject(data);
            recovery = data.schemaVersion === VERSION
              ? JSON.stringify(data) === JSON.stringify(persisted()) ? 'loaded' : 'repaired'
              : 'migrated';
          } else {
            // A newer/unknown schema belongs to its writer. Continue in memory
            // with safe defaults, preserving the original local record.
            writeAllowed = false; saveReason = 'unsupported-schema'; recovery = 'unsupported-schema';
          }
        } catch { recovery = 'reset-invalid'; }
      }
      if (writeAllowed) persist();
    }
  }

  function snapshot() {
    return { schemaVersion: VERSION, owned: orderedOwned(owned), equipped,
      ownedArmor: orderedArmor(ownedArmor), equippedArmor,
      saveStatus, saveReason, recovery, revision, seenLootCount: seenLoot.length };
  }
  function remember(runId, dropId) {
    seenLoot.push({ runId, dropId }); seen.add(pairKey(runId, dropId));
    while (seenLoot.length > MAX_SEEN) {
      const old = seenLoot.shift(); seen.delete(pairKey(old.runId, old.dropId));
    }
  }
  function grantLoot(input = {}) {
    if (!plain(input)) input = {};
    const runId = token(input.runId), loot = input.loot;
    const result = { ok: false, granted: [], alreadyOwned: [], duplicates: [], ignored: 0, changed: false };
    if (!runId || !Array.isArray(loot))
      return { ...result, reason: 'invalid-loot-envelope', saveStatus, saveReason };
    result.ok = true;
    // Real simulation loot contains at most one reward per equipment slot.
    // Bound malformed callers
    // as well so an accidental large list cannot stall a mobile frame.
    const limit = Math.min(loot.length, 128); result.ignored = loot.length - limit;
    for (let i = 0; i < limit; i++) {
      let id, dropId, source, levelId, mode, practice;
      try { const row = loot[i]; if (!plain(row)) { result.ignored++; continue; }
        id = row.id; dropId = token(row.dropId); source = row.source; levelId = row.levelId; mode = row.mode; practice = row.practice;
      } catch { result.ignored++; continue; }
      const inventory = typeof id === 'string' && weaponIds.has(id) ? owned
        : typeof id === 'string' && armorIds.has(id) ? ownedArmor : null;
      if (!inventory || starterIds.has(id) || starterArmorIds.has(id) || !dropId || !sources.has(source) ||
          (id === 'flowcoat' && (source !== 'guardian' || levelId !== 'ravine-2' || mode !== 'story' || practice !== false))) {
        result.ignored++; continue;
      }
      if (seen.has(pairKey(runId, dropId))) { result.duplicates.push(dropId); continue; }
      remember(runId, dropId); result.changed = true;
      if (inventory.has(id)) result.alreadyOwned.push(id);
      else { inventory.add(id); result.granted.push(id); }
    }
    if (result.changed) { revision++; persist(); }
    return { ...result, granted: [...new Set(result.granted)], alreadyOwned: [...new Set(result.alreadyOwned)],
      duplicates: [...new Set(result.duplicates)], saveStatus, saveReason };
  }
  function equip(id) {
    const slot = typeof id === 'string' && weaponIds.has(id) ? 'weapon'
      : typeof id === 'string' && armorIds.has(id) ? 'armor' : null;
    const outcome = (ok, changed, reason) => ({ ok, changed, equipped, equippedArmor, slot,
      reason, saveStatus, saveReason });
    if (!slot) return outcome(false, false, 'unknown-equipment');
    const inventory = slot === 'weapon' ? owned : ownedArmor;
    if (!inventory.has(id)) return outcome(false, false, 'not-owned');
    const changed = (slot === 'weapon' ? equipped : equippedArmor) !== id;
    if (changed) {
      if (slot === 'weapon') equipped = id; else equippedArmor = id;
      revision++; persist();
    }
    return outcome(true, changed, null);
  }
  return { snapshot, grantLoot, equip };
}
