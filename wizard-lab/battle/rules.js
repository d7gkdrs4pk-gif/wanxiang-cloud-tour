// W.03: one-screen spell-combination trial. Units are authored garden metres.
export const BATTLE_RULES = Object.freeze({
  version: 'W.03',
  bounds: Object.freeze({ minX: -3.55, maxX: 3.55, minY: -4.85, maxY: 4.85 }),
  player: Object.freeze({ x: 0, y: 2.3, r: .25, speed: 1.8, hp: 80, iframe: .75 }),
  choiceAt: 6,
  auto: Object.freeze({ initialCooldown: .45, interval: .85, windup: .18,
    range: 5, speed: 10, damage: 1, freeze: 1.6, eliteFrost: .65, projectileRadius: .075,
    initialTargets: 2, combinedTargets: 3 }),
  combo: Object.freeze({ windup: .31, castDuration: .84, cooldown: 3.2, range: 5,
    chainDamage: 6, chainTargets: 7, chainRange: 1.8, chainCadence: .075,
    steamDelay: .16, steamRadius: 2, steamDamage: 5.5, steamPush: .9 }),
  mobs: Object.freeze({ initialCap: 24, eliteCap: 12, contactDamage: 4,
    firstSpawnAt: 1.15, initialInterval: .62, finalInterval: .42 }),
  elite: Object.freeze({ at: 44, hp: 45, r: .55, speed: .82,
    windup: .9, radius: 1.05, damage: 12, recovery: 1.2, cooldown: 2.3 }),
  maxStep: 1 / 60,
  maxInputDt: .25,
  maxEvents: 256,
  eventRetention: 2.4
});
export const BATTLE_OBSTACLES = Object.freeze([
  Object.freeze({ id: 'west-planter', x: -2.4, y: -.8, r: .48 }),
  Object.freeze({ id: 'east-planter', x: 2.4, y: 1, r: .48 })
]);
