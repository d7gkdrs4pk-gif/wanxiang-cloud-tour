// Give the player a readable approach, a second rank and then time to cut a
// way through. All members enter from a sector, leaving the other flank open.
const formations = {
  1: [[0, 0], [-.62, .18], [.62, .18], [-1.16, .46], [1.16, .46], [0, .7]],
  2: [[-.28, 0], [.28, .12], [-.79, .4], [.83, .48], [-1.25, .77], [1.3, .83]],
  3: [[0, 0], [-.5, .37], [.5, .37], [-.94, .76], [.94, .76], [0, .92]],
};
const approachAngles = [-1.88, -1.26, 1.87, -1.53, 1.24];

function packSites(battle, count, angle) {
  const { x, y } = battle.player;
  const sites = [];
  const dx = Math.cos(angle), dy = Math.sin(angle);
  for (const [across, back] of formations[battle.chapter]) {
    const forward = 3.95 + back;
    const px = x + dx * forward - dy * across, py = y + dy * forward + dx * across;
    if (!battle.terrainLegal(px, py, .24)) continue;
    if (battle.enemies.some(enemy => !enemy.dead && Math.hypot(enemy.x - px, enemy.y - py) <= enemy.r + .27)) continue;
    sites.push({ x: px, y: py });
    if (sites.length === count) break;
  }
  return sites;
}

export function advanceChapterPacks(battle) {
  const state = battle.packClock;
  if (battle.phase !== 'play' || !state || battle.time < state.nextAt ||
      battle.elite.spawned || !Number.isFinite(battle._spawnClock) || battle.time + 14 >= battle.rules.elite.at) return;
  const { beat, cycle } = state;
  const wave = battle.chapter === 3 ? battle.wave : battle.waveIndex;
  const count = Math.min(6, 4 + Number(battle.chapter > 1) + Number(wave > 0));
  const interval = beat < 2 ? 1.75 : Math.max(5, 8.1 - wave * .65);
  state.nextAt = battle.time + interval;
  state.beat = (beat + 1) % 3;
  if (beat === 2) state.cycle++;

  // Keep cue readability while the clock tower's first boss is on screen.
  if (battle.chapter === 3 && battle.champions[0].spawned && !battle.champions[0].defeated) return;
  // A player already fighting at close range gets the gap between arrivals.
  // The tower needs more clearance to read its expanding rings.
  const closeLimit = battle.chapter === 3 ? 8 : 14;
  let close = 0;
  for (const enemy of battle.enemies) {
    const dx = enemy.x - battle.player.x, dy = enemy.y - battle.player.y;
    if (!enemy.dead && dx * dx + dy * dy < 8.4 && ++close >= closeLimit) return;
  }
  const angle = approachAngles[cycle % approachAngles.length] + [-.56, .52, -.05][beat];
  let sites = [];
  for (const turn of [0, -.45, .45, -1.4, 1.4, Math.PI]) {
    const candidate = packSites(battle, count, angle + turn);
    if (candidate.length > sites.length) sites = candidate;
    if (sites.length === count) break;
  }
  for (const site of sites) {
    const enemy = battle._spawnMob(site, 'mote');
    if (!enemy) break;
    if (enemy.combatRank) continue;
    enemy.packMember = true;
    enemy.r = .19;
    enemy.hp = enemy.maxHp = battle.chapter === 3 ? .68 + .14 * wave : 1.6 + .42 * wave;
    enemy.damage = 2;
    enemy.speed *= battle.chapter === 3 ? .81 : .90;
  }
}
