// W.05 original garden layout. Simulation and visible scenery share these footprints.
export const WORLD_OBSTACLES = Object.freeze([
  Object.freeze({ id: 'west-planter', x: -2.4, y: -.8, r: .48 }),
  Object.freeze({ id: 'east-planter', x: 2.4, y: 1, r: .48 }),
  Object.freeze({ id: 'rainbow-house-west', x: -1.65, y: -6.5, r: 1.10 }),
  Object.freeze({ id: 'rainbow-house-middle', x: 0, y: -6.5, r: 1.10 }),
  Object.freeze({ id: 'rainbow-house-east', x: 1.65, y: -6.5, r: 1.10 }),
  Object.freeze({ id: 'northern-glasshouse', x: 12, y: -16, r: 1.65 }),
  Object.freeze({ id: 'rose-glasshouse', x: -12, y: 15, r: 1.65 }),
  Object.freeze({ id: 'crystal-fountain', x: 11.5, y: -3.8, r: 1.50 })
]);

export const GARDEN_ZONES = Object.freeze([
  Object.freeze({ id: 'rainbow', name: '虹彩温室', x: 0, y: -5, color: '#8c67b2' }),
  Object.freeze({ id: 'blossom', name: '绯花回廊', x: -11, y: -9, color: '#dd6f9e' }),
  Object.freeze({ id: 'crystal', name: '青晶水庭', x: 11.5, y: -3.8, color: '#46aea7' }),
  Object.freeze({ id: 'mushroom', name: '金伞蘑径', x: 2.5, y: 13, color: '#d4a349' })
]);

export function gardenZoneAt(x = 0, y = 0) {
  if (y > 7) return GARDEN_ZONES[3];
  if (x > 6) return GARDEN_ZONES[2];
  if (x < -6) return GARDEN_ZONES[1];
  return GARDEN_ZONES[0];
}
