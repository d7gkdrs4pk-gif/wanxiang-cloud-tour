import { WORLD_OBSTACLES } from './garden-layout.js?v=w05';
// Independent W05 atelier: the whole authored garden is traversable.
export const BATTLE_RULES = Object.freeze({
  version:'W.05',
  bounds:Object.freeze({minX:-18,maxX:18,minY:-24,maxY:24}),
  player:Object.freeze({x:0,y:2.3,r:.25,speed:2.4,hp:80,iframe:.75}),
  auto:Object.freeze({initialCooldown:.45,interval:.85,windup:.31,castDuration:.84,range:6.8,reconfigureDelay:.35}),
  carriers:Object.freeze({
    ice:Object.freeze({interval:.85,speed:12,damage:1.8,r:.09,life:1.4}),
    fire:Object.freeze({interval:.95,speed:7.5,damage:2.2,r:.17,life:1.7}),
    lightning:Object.freeze({interval:1.05,speed:0,damage:2.3,r:.1,life:.4}),
    wind:Object.freeze({interval:1.25,speed:1.5,damage:.85,r:1.05,life:2.5}),
    mirror:Object.freeze({interval:.85,speed:10,damage:1.0,r:.095,life:1.6})
  }),
  combo:Object.freeze({windup:.31,castDuration:.84,cooldown:3.2,range:6.8,chainRange:1.9,chainCadence:.075}),
  mobs:Object.freeze({initialCap:24,eliteCap:23,contactDamage:4,spawnMinDistance:3.8,spawnMaxDistance:6.2,
    firstSpawnAt:1.15,initialInterval:.72,finalInterval:.55}),
  elite:Object.freeze({at:60,hp:45,r:.55,speed:.82,spawnMinDistance:5,spawnMaxDistance:6.2,
    windup:.9,radius:1.05,damage:12,recovery:1.2,cooldown:2.3}),
  maxStep:1/60,maxInputDt:.25,maxEvents:256,eventRetention:2.4,
  maxProjectiles:48,maxAreas:8,maxChains:24,maxOrbitBlades:48
});
export const BATTLE_OBSTACLES = WORLD_OBSTACLES;
