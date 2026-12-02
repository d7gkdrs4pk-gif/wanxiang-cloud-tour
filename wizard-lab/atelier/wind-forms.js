import { BATTLE_RULES } from './rules.js?v=w05';

// Mirrors replay the first real element. When wind leads, the first different
// element gives the moving air its shape; a third element still acts on hits.
export function windFormFor(nodes) {
  if (!nodes.includes('wind')) return null;
  const carrier = nodes.find(id => id !== 'mirror');
  if (carrier === 'ice') return 'sword-wheel';
  if (carrier === 'fire') return 'fire-vortex';
  if (carrier === 'lightning') return 'gale-lance';
  const element = nodes.find(id => id !== 'wind' && id !== 'mirror');
  return { ice: 'frost-front', lightning: 'storm-cloud', fire: 'ember-stream' }[element] || null;
}

export function windProfile(nodes, ranks = {}, carriers = BATTLE_RULES.carriers) {
  const form = windFormFor(nodes);
  const windRank = Math.max(1, ranks.wind || 1);
  const extraWind = nodes.filter(id => id === 'wind').length - 1;
  const extraLightning = Math.max(0, nodes.filter(id => id === 'lightning').length - 1);
  switch (form) {
    case 'sword-wheel':
      return { form, baseDamage: Math.max(.65, carriers.ice.damage * .6) };
    case 'fire-vortex':
      return { form, baseDamage: Math.max(.65, carriers.fire.damage * .6) };
    case 'frost-front':
      return { form, baseDamage: carriers.ice.damage, speed: 6.1, reach: 7.3, halfDepth: .22,
        baseWidth: .95, fullWidth: 1.9 + .1 * windRank + .22 * extraWind, bend: .52 };
    case 'gale-lance':
      return { form, baseDamage: carriers.lightning.damage * .9, speed: 13, reach: 7.4,
        halfWidth: .32 + .02 * windRank + .06 * extraWind, maxContacts: 4 + extraLightning };
    case 'storm-cloud':
      return { form, baseDamage: carriers.lightning.damage * .5, radius: 1.45 + .1 * windRank + .2 * extraWind,
        life: 1.82 + .12 * (windRank - 1), cadence: .65, maxContacts: 2 + extraLightning };
    case 'ember-stream':
      return { form, baseDamage: carriers.fire.damage * .52, speed: 5.8, reach: 7.6,
        halfWidth: .48 + .04 * windRank + .08 * extraWind, maxTrail: 2.25, cadence: .32 };
    default:
      return null;
  }
}
