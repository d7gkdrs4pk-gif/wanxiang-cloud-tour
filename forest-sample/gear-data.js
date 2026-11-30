// Original F.2.10 equipment and run-supply catalogue. Stored numeric values
// never enter simulation; a saved id selects one of these authored entries.
export const DEFAULT_ARMOR_ID = 'cloth';
export const ARMORS = Object.freeze([
  Object.freeze({ id: 'cloth', title: '布衣', category: 'armor', armor: 0,
    description: '粗布束袖，素衣轻装；不提供额外减伤。' }),
  Object.freeze({ id: 'bamboo', title: '竹纹护甲', category: 'armor', armor: 1,
    description: '竹青护肩与胸甲，每次受到的伤害减少1点；与护身修行叠加。' })
]);
const byId = new Map(ARMORS.map(item => [item.id, item]));
export function normalizeArmorId(id) {
  return typeof id === 'string' && byId.has(id) ? id : DEFAULT_ARMOR_ID;
}
export function armorById(id) { return byId.get(normalizeArmorId(id)); }
export const POTION = Object.freeze({
  id: 'huichun', title: '回春露', category: 'consumable',
  startingCount: 2, capacity: 3, heal: 32, cooldown: 8, ordinaryKillsPerDrop: 12
});
