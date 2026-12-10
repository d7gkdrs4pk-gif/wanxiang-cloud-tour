// The first two choices teach the spell order and one persistent impact rule.
export const GLASS_TRIAL = {
  seed:63021, firstPageAt:8, ruleAt:25, choiceGap:7, reserveAfterWards:2,
  trainingXpScale:1.8, cofferAfterRule:3,
};

export const GLASS_SCHOOL_CARDS = {
  fire: {
    id:'school:fire', kind:'school-page', spellId:'fire', title:'火页',
    description:'冰在前，双剑击中后爆燃。火在前，火球炸开时冻结一片追兵。',
    tradeoff:'先学火，第二座结界后再取风页。',
  },
  wind: {
    id:'school:wind', kind:'school-page', spellId:'wind', title:'风页',
    description:'冰在前，剑轮随身旋转。风在前，宽阔的寒锋向前推进。',
    tradeoff:'先学风，第二座结界后再取火页。',
  },
};

export const GLASS_RULE_CARDS = {
  trace: {
    id:'rule:trace', kind:'rule-card', ruleId:'trace', title:'留痕',
    description:'双咒本轮首次命中留下玻璃印，留在印中的追兵再受两跳伤害。',
    tradeoff:'直接命中威力降 10%，目标走出印圈就能躲开。',
    hitScale:.9, radius:1.25, life:1.5, pulses:[.42,1.08], targets:3, damage:1.6, maxFields:4,
  },
  split: {
    id:'rule:split', kind:'rule-card', ruleId:'split', title:'折光',
    description:'双咒本轮首次命中向附近至多两个其他敌人折射。',
    tradeoff:'直接命中威力降 10%，孤立目标无法提供折射。',
    hitScale:.9, radius:2.7, targets:2, damage:1.8,
  },
  pull: {
    id:'rule:pull', kind:'rule-card', ruleId:'pull', title:'聚心',
    description:'双咒本轮首次命中时，将周围最多三名普通追兵拉向命中点。',
    tradeoff:'牵引本身不造成伤害，精英、首领与正在瞄准的射手能抵抗。',
    hitScale:1, radius:2.7, targets:3, distance:1.35,
  },
};
