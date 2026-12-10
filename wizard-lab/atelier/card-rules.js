// One run starts with the official rank-one frost staff. Multipliers are relative
// to one of its two homing swords, not to the damage of a whole volley.
export const CARD_STAGES = [
  ['pierce', 'fan', 'return'],
  ['linger', 'split', 'focus'],
];

export const CARD_TRIAL = {
  seed: 60103, duration: 60, minimumPractice: 18,
  fallback: [9, 24], minimumBetweenPicks: 7,
  maxShots: 24, maxShards: 8, maxZones: 4,
};

export const CARD_RULES = {
  pierce: {
    id:'pierce', name:'穿霜', description:'双剑并成一支长锥，直穿一列最多 3 个敌人。',
    tradeoff:'只打正前方，适合把追兵引成一线。',
    damage:1.75, interval:1, reach:8.4, speed:12, radius:.17, hits:3, angles:[0],
  },
  fan: {
    id:'fan', name:'霜扇', description:'三枚冰剑向扇面展开，横扫从两侧逼近的敌人。',
    tradeoff:'单枚威力较低，同一敌人每轮最多中 2 枚。',
    damage:.83, interval:1, reach:7.6, speed:10, radius:.16, hits:1, perTarget:2,
    angles:[-.34,0,.34],
  },
  return: {
    id:'return', name:'回刃', description:'抛出一柄弯刃再收回，移动可拉偏回程。',
    tradeoff:'出手慢两成，每段最多切中 3 个敌人。',
    damage:1.32, interval:1.25, reach:7, speed:9, radius:.23, hits:3, angles:[0],
    backDamage:.85, backSpeed:10.5, lifetime:2.7,
  },
  linger: {
    id:'linger', name:'留霜', description:'每轮首中留下霜印，短暂冻伤留在圈内的追兵。',
    tradeoff:'剑伤降低 20%；霜印仅跳 2 次。',
    primaryDamage:.8, radius:1.12, duration:1.36, pulses:2, firstPulse:.40,
    pulseGap:.66, targets:3, pulseDamage:.65,
  },
  split: {
    id:'split', name:'裂晶', description:'每轮首中迸出两枚碎晶，飞向附近其他敌人。',
    tradeoff:'主剑伤害降低 10%；碎晶只命中一次。',
    primaryDamage:.90, shards:2, damage:.63, speed:9.5, radius:.105, reach:3.15,
    emptySpread:.68,
  },
  focus: {
    id:'focus', name:'重铸', description:'冰剑变厚，每次命中伤害提高 70%。',
    tradeoff:'两轮出剑的间隔延长 40%。',
    primaryDamage:1.70, interval:1.4,
  },
};
