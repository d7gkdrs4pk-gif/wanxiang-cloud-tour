// Give the player a readable approach, a second rank and then time to cut a
// way through. All members enter from a sector, leaving the other flank open.
const formations = {
  1: [[0, 0], [-.62, .18], [.62, .18], [-1.16, .46], [1.16, .46], [0, .7]],
  2: [[-.28, 0], [.28, .12], [-.79, .4], [.83, .48], [-1.25, .77], [1.3, .83]],
  3: [[0, 0], [-.5, .37], [.5, .37], [-.94, .76], [.94, .76], [0, .92]],
};
const rankIntervals = {1: 1.24, 2: 1.12, 3: 1.16};
const approachAngles = [-1.88, -1.26, 1.87, -1.53, 1.24];
const fieldRanks = {
  1: [...formations[1], [-1.6, .75], [1.6, .75], [-.58, 1.03], [.58, 1.03]],
  2: [...formations[2], [-.52, 1.18], [.52, 1.30], [-1.66, 1.2], [1.68, 1.2]],
  3: [...formations[3], [-1.4, 1.14], [1.4, 1.14], [-.63, 1.45], [.63, 1.45]],
};
// Two advancing flanks leave the opposite half of the aisle free.
const flankOffsets = [-.91, 1.04, -.62, .77];

function packSites(battle, count, angle, formation) {
  const { x, y } = battle.player;
  const sites = [];
  const dx = Math.cos(angle), dy = Math.sin(angle);
  for (const [across, back] of formation) {
    const forward = 3.95 + back;
    const px = x + dx * forward - dy * across, py = y + dy * forward + dx * across;
    if (!battle.terrainLegal(px, py, .24)) continue;
    if (battle.enemies.some(enemy => !enemy.dead && Math.hypot(enemy.x - px, enemy.y - py) <= enemy.r + .27)) continue;
    sites.push({ x: px, y: py });
    if (sites.length === count) break;
  }
  return sites;
}

function spawnSites(battle, count, angle, formation) {
  let best = [];
  for (const turn of [0, -.45, .45, -1.4, 1.4, Math.PI]) {
    const sites = packSites(battle, count, angle + turn, formation);
    if (sites.length > best.length) best = sites;
    if (best.length === count) break;
  }
  return best;
}

function countNearby(battle, radius) {
  const {x, y} = battle.player;
  return battle.enemies.reduce((n, e) => n + Number(!e.dead && (e.x-x)**2 + (e.y-y)**2 < radius**2), 0);
}

function advanceHuntPacks(battle, input) {
  const state = battle.packClock, {beat, cycle} = state;
  const chapter = battle.chapter, seals = battle.exploration.destroyed;
  const boss = battle.elite.spawned, wave = chapter === 3 ? battle.wave : battle.waveIndex;
  if (boss && battle.time < battle.elite.spawnedAt + 3) {
    state.nextAt = battle.elite.spawnedAt + 3;
    return;
  }

  // The garden rolls a broad line, the corridor feeds two offset files, and
  // the tower advances in wedges. Each burst leaves an unoccupied flank and a
  // gap before the next group. Boss escorts come in a single, smaller pulse.
  const beats = boss ? 1 : chapter === 1 ? 3 : 4;
  const rest = boss ? 5.8 : Math.max(2.7, 4.8 - .3 * chapter - .29 * seals);
  state.nextAt = battle.time + (beat + 1 >= beats ? rest : rankIntervals[chapter]);
  state.beat = (beat + 1) % beats;
  if (state.beat === 0) state.cycle++;

  // Keep the four-beat tower march, but leave room between the wedges for
  // the king's rings and his wardens. Only ordinary arrivals use this scale.
  const crowd = chapter === 3 ? .86 : 1;
  const share = battle.rules.mobs.rankShare ?? 1;
  const closeLimit = Math.round((boss ? 9 : 10 + 2 * chapter + seals) * crowd * share);
  if (countNearby(battle, 2.9) >= closeLimit) return;
  // Leave the final part of a floor telegraph clear for the dodge.
  if (battle.rays?.some(r => r.phase === 'flash' || r.remaining < .42) ||
      battle.rings?.some(r => !r.hit && Math.abs(r.strikeAt - battle.time) < .38)) {
    state.nextAt = battle.time + .65;
    state.beat = beat; state.cycle = cycle;
    return;
  }

  // Stragglers on a long crossing can catch up under their own movement and
  // collision rules. Restore marching speed before they reach contact range.
  for (const enemy of battle.enemies) {
    if (enemy.dead || !enemy.marchSpeed || enemy.rangedCaster) continue;
    const distance = Math.hypot(enemy.x-battle.player.x, enemy.y-battle.player.y);
    enemy.speed = enemy.marchSpeed + Math.max(0, Math.min(1.35, (distance-5.5)*.24));
  }
  const nearby = countNearby(battle, 6.8);
  const wanted = Math.round((boss ? 8 + chapter * 2 : 22 + chapter * 3 + seals * 2) * crowd * share);
  const rankSize = boss ? 3 + chapter : 5 + chapter + Number(beat !== 0) + Math.min(2, seals);
  const count = Math.min(wanted - nearby, Math.round(rankSize * crowd));
  if (count <= 0) return;
  const moving = Math.hypot(input?.x || 0, input?.y || 0) > .18 && battle.player.moving;
  const bearing = moving ? Math.atan2(input.y, input.x) : approachAngles[cycle % approachAngles.length];
  const flank = boss ? .84 : flankOffsets[beat % flankOffsets.length];
  const angle = bearing + (cycle % 2 ? -flank : flank);
  const sites = spawnSites(battle, count, angle, fieldRanks[chapter]);
  if (share < 1 && sites.length) {
    // Carry the fractional rank forward so even a five-mob boss escort
    // alternates between five and four. Blocked beats do not spend a rank.
    const quota = sites.length * share + (state.rankRemainder ?? .5);
    sites.length = Math.floor(quota + 1e-8);
    state.rankRemainder = quota - sites.length;
  }

  for (let i = 0; i < sites.length; i++) {
    const rearGuard = !boss && beat > 0 && i === sites.length-1;
    const enemy = battle._spawnMob(sites[i], rearGuard ? 'sprout' : 'mote');
    if (!enemy) break;
    if (enemy.combatRank) continue;
    enemy.packMember = true;
    if (boss) enemy.bossEscort = true;
    const fresh = cycle === 0 && beat === 0;
    const hp = fresh ? 1.65 : 1.7 + .18 * chapter + .26 * seals + .18 * wave;
    enemy.r = rearGuard ? .23 : .19;
    enemy.hp = enemy.maxHp = rearGuard ? hp + 2.2 : hp;
    enemy.damage = rearGuard ? 4 + chapter : chapter === 1 ? 2 : 2 + chapter;
    const pace = rearGuard ? .96 : chapter === 2 ? 1.51 : 1.24;
    enemy.speed = enemy.marchSpeed = pace + .055 * chapter + .055 * seals + .07 * wave;
  }
}

export function advanceChapterPacks(battle, input) {
  const state = battle.packClock;
  if (battle.phase !== 'play' || !state || battle.time < state.nextAt || !Number.isFinite(battle._spawnClock)) return;
  if (battle.wardPaths) return advanceHuntPacks(battle, input);
  if (battle.elite.spawned || battle.time + 14 >= battle.rules.elite.at) return;
  const { beat, cycle } = state;
  const wave = battle.chapter === 3 ? battle.wave : battle.waveIndex;
  const seals = battle.exploration?.destroyed;
  const pursuit = battle.chapter === 2 && seals != null;
  const beats = pursuit ? 4 : 3;
  const count = pursuit ? 7 + Number(seals >= 2) : Math.min(6, 4 + Number(battle.chapter > 1) + Number(wave > 0));
  const rest = pursuit ? 5.6 - seals * .35 : Math.max(5, 8.1 - wave * .65);
  const interval = beat === beats - 1 ? rest : pursuit ? 1.36 - seals * .08 : 1.75;
  state.nextAt = battle.time + interval;
  state.beat = (beat + 1) % beats;
  if (state.beat === 0) state.cycle++;

  // Keep cue readability while the clock tower's first boss is on screen.
  if (battle.chapter === 3 && battle.champions[0].spawned && !battle.champions[0].defeated) return;
  // A player already fighting at close range gets the gap between arrivals.
  // The tower needs more clearance to read its expanding rings.
  const closeLimit = battle.chapter === 3 ? 8 : pursuit ? 17 + seals : 14;
  if (countNearby(battle, Math.sqrt(8.4)) >= closeLimit) return;
  const angle = approachAngles[cycle % approachAngles.length] + (pursuit ? flankOffsets : [-.56, .52, -.05])[beat];
  const sites = spawnSites(battle, count, angle, pursuit ? fieldRanks[2] : formations[battle.chapter]);
  for (const site of sites) {
    const enemy = battle._spawnMob(site, 'mote');
    if (!enemy) break;
    if (enemy.combatRank) continue;
    enemy.packMember = true;
    enemy.r = .19;
    enemy.hp = enemy.maxHp = battle.chapter === 3 ? .68 + .14 * wave : 1.6 + .42 * wave;
    enemy.damage = 2;
    enemy.speed *= pursuit ? 1.03 + seals * .045 : battle.chapter === 3 ? .81 : .90;
  }
}
