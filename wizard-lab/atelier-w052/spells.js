// W.05 spell grammar. This module compiles owned cards into immutable,
// serializable semantics; it never chooses targets or applies damage.
export const SPELL_ORDER = Object.freeze(['ice', 'fire', 'lightning', 'wind', 'mirror']);
export const OWNED_SPELLS = SPELL_ORDER;
export const MAX_CHAIN_LENGTH = 3;

const definitions = {
  ice: { name: '冰剑', glyph: '剑', shape: 'sword', primaryColor: '#45caff', accentColor: '#f2fcff',
    description: '有剑格、刃脊和剑尖的寒冰长剑，自动飞向敌人。',
    modifierDescription: '为前一法术附加寒冰、冻结与尖冰命中效果。' },
  fire: { name: '火球', glyph: '焰', shape: 'fireball', primaryColor: '#ff6c24', accentColor: '#ffe17a',
    description: '裹着翻卷火焰的火球，命中后爆开。',
    modifierDescription: '为前一法术附加爆裂、热核与扩散冲击。' },
  lightning: { name: '雷电', glyph: '雷', shape: 'chain', primaryColor: '#7f43ff', accentColor: '#fff172',
    description: '分叉电弧跳向敌人，连起邻近目标。',
    modifierDescription: '让前一法术命中后接出跳跃雷弧。' },
  wind: { name: '旋风', glyph: '风', shape: 'tornado', primaryColor: '#3bd5a5', accentColor: '#d9fff2',
    description: '立体旋风卷向敌群，留下清楚的螺旋风带。',
    modifierDescription: '改变前一法术轨迹：冰剑环绕成轮，其余主体卷成旋涡。' },
  mirror: { name: '镜像', glyph: '镜', shape: 'mirror-bolts', primaryColor: '#f16fb8', accentColor: '#ffe5fc',
    description: '棱镜般的魔力弹分向敌人。',
    modifierDescription: '增加前一法术的副本与展开数量。' }
};
export const SPELLS = Object.freeze(Object.fromEntries(SPELL_ORDER.map(id => {
  const d = definitions[id];
  return [id, Object.freeze({ id, ...d, color: d.primaryColor, symbol: d.glyph })];
})));
export const SPELL_LIST = Object.freeze(SPELL_ORDER.map(id => SPELLS[id]));

const emptyCounts = () => Object.fromEntries(SPELL_ORDER.map(id => [id, 0]));
const frozen = value => {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    for (const child of Object.values(value)) frozen(child);
    Object.freeze(value);
  }
  return value;
};

// Topology describes an arrangement, not an unlocked recipe. All modifier
// levels remain present even when one of them determines the broad silhouette.
function topologyFor(carrier, counts, mods) {
  if (carrier === 'ice') {
    if (mods.wind) return 'sword-wheel';
    if (mods.mirror) return 'sword-fan';
    if (mods.lightning) return 'sword-network';
    if (mods.fire) return 'sword-burst';
    return 'sword';
  }
  const vortex = carrier === 'wind' || mods.wind > 0;
  if (vortex) {
    if (counts.fire && counts.ice) return 'frostfire-vortex';
    if (counts.fire) return 'fire-vortex';
    if (counts.ice) return 'frost-vortex';
    if (counts.lightning) return 'storm-vortex';
    if (counts.mirror) return 'mirror-vortex';
    return 'tornado';
  }
  if (carrier === 'fire') return mods.mirror ? 'fire-fan' : 'fireball';
  if (carrier === 'lightning') return mods.mirror ? 'branched-lightning' : 'chain';
  return mods.mirror ? 'prism-fan' : 'mirror-bolts';
}

function familyName(carrier, topology, mods) {
  const forms = {
    'sword-wheel': '旋霜剑轮', 'sword-fan': '重影剑雨',
    'sword-network': '霜刃雷网', 'sword-burst': '熔心冰爆',
    'frostfire-vortex': '熔霜龙卷', 'fire-vortex': '烈焰龙卷',
    'frost-vortex': '寒霜龙卷', 'storm-vortex': '雷霆旋暴',
    'mirror-vortex': '重影旋涡', 'fire-fan': '重影火群',
    'branched-lightning': '分叉雷网', 'prism-fan': '多重棱镜'
  };
  if (forms[topology]) return forms[topology];
  const extra = SPELL_ORDER.filter(id => mods[id]).map(id =>
    `${SPELLS[id].name}${mods[id] > 1 ? `×${mods[id]}` : ''}`);
  return extra.length ? `${SPELLS[carrier].name}·${extra.join('·')}` : SPELLS[carrier].name;
}

/**
 * Compile 1..3 owned spell IDs, including repeats. Invalid input returns null.
 * Slot 1 is the carrier; slots 2/3 are accumulated modifiers. Their order is
 * retained in key/nodes but may commute: 155 legal chains are not 155 promised
 * unique abilities. Repeated modifiers increase their semantic level.
 *
 * counts includes the carrier; mods excludes it. Neither contains damage,
 * cooldowns, target lists or a prescribed physical projectile count. The
 * simulation decides those and the renderer follows its actual event IDs.
 */
export function compileSpellChain(input = ['ice']) {
  if (!Array.isArray(input) || input.length < 1 || input.length > MAX_CHAIN_LENGTH) return null;
  // Array#some skips holes, so iterate values to reject sparse invalid chains.
  for (const id of input) if (typeof id !== 'string' || !Object.hasOwn(SPELLS, id)) return null;
  const nodes = input.slice(), carrier = nodes[0], base = SPELLS[carrier];
  const counts = emptyCounts(), mods = emptyCounts();
  for (let i = 0; i < nodes.length; i++) { counts[nodes[i]]++; if (i) mods[nodes[i]]++; }
  const key = nodes.join('>'), topology = topologyFor(carrier, counts, mods);
  const primaryColor = base.primaryColor;
  const accentColor = nodes.length > 1 ? SPELLS[nodes[nodes.length - 1]].primaryColor : base.accentColor;
  const colors = [primaryColor, accentColor];
  const additions = SPELL_ORDER.filter(id => mods[id]).map(id =>
    `${SPELLS[id].modifierDescription}${mods[id] > 1 ? `（${mods[id]}层）` : ''}`);
  const effects = {
    freeze: counts.ice, explosion: counts.fire, chain: counts.lightning,
    wind: counts.wind, mirror: counts.mirror,
    orbitBlades: carrier === 'ice' && mods.wind > 0,
    chainOnHit: mods.lightning > 0,
    explode: carrier === 'fire' || mods.fire > 0,
    copyLevel: mods.mirror,
    mirrorCarrier: carrier === 'mirror'
  };
  return frozen({
    version: 'W.05', key, nodes, chain: nodes.slice(), carrier,
    name: familyName(carrier, topology, mods),
    chainLabel: nodes.map(id => SPELLS[id].name).join(' → '),
    description: `${base.description}${additions.join('')}`,
    counts, mods, modifiers: { ...mods }, effects,
    primaryColor, accentColor, color: primaryColor, colors,
    delivery: { kind: carrier, shape: base.shape },
    visual: { shape: base.shape, topology, colors: colors.slice(), fxkey: key,
      palette: Object.fromEntries(SPELL_ORDER.map(id => [id, SPELLS[id].primaryColor])) }
  });
}
