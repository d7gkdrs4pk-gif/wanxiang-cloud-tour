import { frostNames, frostOrder } from './ice-lightning.js?v=w11';

export const bridgeRecipes = {
  ice: { name: frostNames['ice>lightning'], order: '冰剑 → 雷电', nodes: ['ice', 'lightning'],
    hint: '冰剑留下冰壳。把下一批追兵引到它旁边，冰壳会向四周放电。' },
  lightning: { name: frostNames['lightning>ice'], order: '雷电 → 冰剑', nodes: ['lightning', 'ice'],
    hint: '雷链末端结冰。把追兵引成长队，让后排撞上冰障。' },
};

export function circuitLead(nodes) {
  return frostOrder(nodes)?.split('>')[0] ?? null;
}

export function nextBridgeLead(snapshot, practiceLead) {
  const used = snapshot.progress.usedChains.map(circuitLead).filter(Boolean);
  const selected = circuitLead(snapshot.spellChain);
  const last = used.includes(selected) ? selected : used.at(-1) ?? practiceLead;
  if (!last) return null;
  return last === 'ice' ? 'lightning' : 'ice';
}
