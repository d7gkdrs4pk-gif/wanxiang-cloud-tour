// Original F.2.9 weapon catalogue, shared by simulation, equipment UI and storage.
// Only these ids/data can enter a run. Saved numeric modifiers are never trusted.
export const DEFAULT_WEAPON_ID = 'qingfeng';
export const STARTER_WEAPON_IDS = Object.freeze([DEFAULT_WEAPON_ID]);
export const MIN_ATTACK_INTERVAL = .62;
export const WEAPONS = Object.freeze([
  Object.freeze({ id: 'qingfeng', title: '青锋剑', category: 'weapon', style: '轻快',
    damage: 2, interval: .90, description: '青银细刃，出剑轻快；适合连续追击。' }),
  Object.freeze({ id: 'xuantie', title: '玄铁剑', category: 'weapon', style: '沉稳',
    damage: 3, interval: 1.15, description: '宽厚铁刃，单剑更重；出剑间隔较长。' })
]);
const byId = new Map(WEAPONS.map(weapon => [weapon.id, weapon]));
export function normalizeWeaponId(id) {
  return typeof id === 'string' && byId.has(id) ? id : DEFAULT_WEAPON_ID;
}
export function weaponById(id) { return byId.get(normalizeWeaponId(id)); }
export function maxQuickRanks(id) {
  let interval = weaponById(id).interval, count = 0;
  while (interval > MIN_ATTACK_INTERVAL + 1e-8) {
    interval = Math.max(MIN_ATTACK_INTERVAL, interval * .85); count++;
  }
  return count;
}
