// F.3.2 authored level catalogue. A level id selects rules, never saved numbers.
const freezeStages = rows => Object.freeze(rows.map(s => Object.freeze(s)));
const forestRules = Object.freeze({
  id: 'forest-1', title: '雾林初试', targetDuration: 180,
  eliteAt: 65, guardianAt: 150, finalWaveEndsAt: 144, enemyCap: 28,
  elite: Object.freeze({ name: '苔甲伞将', hp: 44, r: 25, speed: 56, damage: 18,
    scale: 1.35, xp: 12, windup: .82, attackRadius: 118, recover: .8, cooldown: 3 }),
  guardian: Object.freeze({ name: '古木灵鹿', hp: 130, windup: .9, attackRadius: 155, recover: 1.05, cooldown: 2.5,
    chargeWindup: .9, chargeLength: 240, chargeRadius: 34, chargeDuration: .55, chargeRecover: 1.1 })
});
const forestStages = freezeStages([
  { id: 'trail', title: '入林试锋', objective: '沿古径前行 · 斩妖凝聚灵光' },
  { id: 'gathering', title: '群妖渐起', objective: '留意疾行月蛾 · 借清霜破突围' },
  { id: 'elite', title: '苔甲拦路', objective: '留意孢息蓄力 · 击败苔甲伞将' },
  { id: 'surge', title: '林海围攻', objective: '借升级稳住阵脚 · 迎接古木守关' },
  { id: 'guardian', title: '古木守关', objective: '横移避开鹿角冲锋 · 趁收势回身出剑' }
]);
const ravineRules = Object.freeze({
  id: 'ravine-2', title: '山涧试炼', targetDuration: 180,
  eliteAt: 65, guardianAt: 150, finalWaveEndsAt: 144, enemyCap: 25,
  elite: Object.freeze({ name: '苇甲守桥者', hp: 50, r: 25, speed: 55, damage: 19,
    scale: 1.35, xp: 14, windup: .86, attackRadius: 115, recover: .9, cooldown: 3 }),
  guardian: Object.freeze({ name: '岩甲河妖', hp: 170, r: 36, speed: 58, damage: 26,
    cooldown: 2.5, armoredMultiplier: .65, exposedMultiplier: 1.6,
    slamWindup: 1.05, slamStart: 30, slamLength: 185, slamRadius: 54,
    slamDuration: .18, slamRecover: 1.75, frostBreakThreshold: .55,
    surgeWindup: .85, surgeDuration: .16, surgeRecover: .95,
    surgeRange: 350, surgeSpeed: 220, surgeRadius: 13, surgeHalfWidth: 64 }),
  reed: Object.freeze({ windup: .65, recover: .28, cooldown: 2.8, range: 310, speed: 210,
    projectileRadius: 8, projectileLife: 3.2, fanAngles: Object.freeze([-.22, 0, .22]) })
});
const ravineStages = freezeStages([
  { id: 'trail', title: '临涧试锋', objective: '沿石桥过涧 · 水道两岸不可踏水' },
  { id: 'gathering', title: '苇灯锁影', objective: '看清苇灯蓄势 · 侧移避开三道水弹' },
  { id: 'elite', title: '守桥苇甲', objective: '避开蓄力踏击 · 击败守桥者' },
  { id: 'surge', title: '双岸围攻', objective: '借桥岸拉开身位 · 留药迎战河妖' },
  { id: 'guardian', title: '岩甲破阵', objective: '侧避重臂与激流 · 露核时贴近反击' }
]);
export const LEVELS = Object.freeze([
  Object.freeze({ id: 'forest-1', title: '雾林初试', order: 1, description: '林间剑试，战胜古木灵鹿后前往山涧。', rules: forestRules, stages: forestStages }),
  Object.freeze({ id: 'ravine-2', title: '山涧试炼', order: 2, description: '越过双桥，侧避苇灯水弹，迎战岩甲河妖。', rules: ravineRules, stages: ravineStages })
]);
const byId = new Map(LEVELS.map(level => [level.id, level]));
export const DEFAULT_LEVEL_ID = 'forest-1';
export function normalizeLevelId(value) { return typeof value === 'string' && byId.has(value) ? value : DEFAULT_LEVEL_ID; }
export function levelById(value) { return byId.get(normalizeLevelId(value)); }
