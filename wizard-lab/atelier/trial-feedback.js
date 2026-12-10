const NUMBER_LIMIT = 16;
const NUMBER_LIFE = .68;
const MERGE_WINDOW = .12;

function formatValue(value) {
  // Combat applies several multipliers; 2.3 × .85 falls just below 1.955 in binary.
  const rounded = Math.round((value + Number.EPSILON * Math.max(1, value) * 2) * 100) / 100;
  if (value > 0 && rounded === 0) return String(Math.round(value * 1000) / 1000 || '<0.001');
  return String(rounded);
}

function element(tag, className) {
  const node = document.createElement(tag);
  node.className = className;
  return node;
}

function setHidden(node, hidden) {
  if (node.hidden !== hidden) node.hidden = hidden;
}

function createGauge(rank, parent) {
  const node = element('div', 'foe-health foe-health-' + rank);
  node.id = 'trial-' + rank + '-hp';
  node.hidden = true;
  node.setAttribute('role', 'meter');
  node.setAttribute('aria-valuemin', '0');
  const title = element('b', 'foe-health-name');
  const track = element('span', 'foe-health-track');
  const fill = element('i', 'foe-health-fill');
  const value = element('span', 'foe-health-value');
  track.append(fill);
  node.append(title, track, value);
  parent.append(node);
  return { node, title, fill, value, enemy: null };
}

function updateGauge(gauge, enemy, prefix) {
  const previous = gauge.enemy;
  gauge.enemy = enemy;
  const node = gauge.node;
  if (!enemy) {
    if (previous) {
      node.hidden = true;
      delete node.dataset.enemyId;
      node.removeAttribute('aria-valuenow');
      node.removeAttribute('aria-valuemax');
    }
    return;
  }
  if (previous?.id !== enemy.id) {
    gauge.title.textContent = enemy.combatName ? prefix + ' · ' + enemy.combatName : prefix;
    node.setAttribute('aria-label', gauge.title.textContent + '生命');
    node.dataset.enemyId = String(enemy.id);
  }
  if (previous?.hp !== enemy.hp || previous?.maxHp !== enemy.maxHp) {
    const label = formatValue(enemy.hp) + ' / ' + formatValue(enemy.maxHp);
    gauge.value.textContent = label;
    node.setAttribute('aria-valuenow', String(enemy.hp));
    node.setAttribute('aria-valuemax', String(enemy.maxHp));
    gauge.fill.style.transform = 'scaleX(' + Math.min(1, Math.max(0, enemy.hp / enemy.maxHp)) + ')';
  }
}

// World-space damage labels move with the camera even while a hit is fading.
// The guardian's meter instead stays in the HUD when the player moves away.
// The corridor elites have different silhouettes in the fixed oblique view.
// Give the floating bell handle and the ram's swept horns a clear margin.
const corridorLabelHeight = {summoner:1.77, charger:1.49, warden:2.87};

export function createTrialFeedback({ hud, toWorld, eliteLimit = 1, impactClearance = 0, groupCrowdHits = false }) {
  const layer = element('div', 'trial-feedback');
  layer.id = 'trial-feedback';
  layer.classList.toggle('crowd-readout', groupCrowdHits);
  layer.hidden = true;
  document.body.append(layer);
  const elites = Array.from({ length: eliteLimit }, (_, index) => {
    const gauge = createGauge('elite', layer);
    if (index) gauge.node.id = 'trial-elite-hp-' + (index + 1);
    return gauge;
  });
  const boss = createGauge('boss', hud);
  const point = toWorld(0, 0, 0);
  const occupiedX = new Float32Array(NUMBER_LIMIT), occupiedY = new Float32Array(NUMBER_LIMIT);
  const labelWidth = new Float32Array(NUMBER_LIMIT);
  const pool = Array.from({ length: NUMBER_LIMIT }, () => {
    const node = element('span', 'damage-number');
    node.hidden = true;
    node.setAttribute('aria-hidden', 'true');
    layer.append(node);
    return { node, active: false, targets: groupCrowdHits ? new Set() : null };
  });
  let visible = false;
  let lastEventId = 0;
  let groupedAttacks = 0, groupedHits = 0, largestGroup = 0;

  function displayBoss() {
    const show = visible && Boolean(boss.enemy);
    setHidden(boss.node, !show);
    if (hud.classList.contains('guardian-meter-visible') !== show) {
      hud.classList.toggle('guardian-meter-visible', show);
    }
  }

  function setVisible(value) {
    if (visible === value) return;
    visible = value;
    layer.hidden = !visible;
    displayBoss();
  }

  function reset() {
    for (const slot of pool) {
      slot.active = false;
      slot.node.hidden = true;
    }
    for (const gauge of elites) updateGauge(gauge, null);
    updateGauge(boss, null);
    displayBoss();
    lastEventId = 0;
    groupedAttacks = groupedHits = largestGroup = 0;
  }

  function addHit(event, ranked, role) {
    const echo = event.mirrorEchoId != null;
    // A field or flask delivers several real damage events for one impact.
    // IDs come from the battle, so simultaneous casts cannot borrow each other's damage.
    const canGroup = groupCrowdHits && !ranked && event.sourceId != null;
    let slot = pool.find(s => {
      if (!s.active || s.echo !== echo || event.time - s.born > MERGE_WINDOW) return false;
      if (!canGroup) return !s.canGroup && s.enemyId === event.enemyId;
      return s.canGroup && s.source === event.source && s.sourceId === event.sourceId &&
        s.castId === event.castId && s.mirrorEchoId === event.mirrorEchoId;
    });
    if (!slot) {
      slot = pool.find(s => !s.active);
      if (!slot) {
        // Keep boss/elite damage legible even during a large area hit.
        for (const entry of pool) {
          if (entry.ranked && !ranked) continue;
          if (!slot || (slot.ranked && !entry.ranked) || (slot.ranked === entry.ranked && entry.born < slot.born)) slot = entry;
        }
        if (!slot) return;
      }
      Object.assign(slot, { active: true, enemyId: event.enemyId, echo, ranked,
        firstEventId: event.id, born: event.time, hits: 0, amount: 0, canGroup,
        source: event.source, sourceId: event.sourceId, castId: event.castId, mirrorEchoId:event.mirrorEchoId,
        x:event.x, y:event.y });
      slot.targets?.clear();
      slot.node.dataset.enemyId = String(event.enemyId);
      slot.node.classList.toggle('echo-damage', echo);
    }
    slot.labelHeight = corridorLabelHeight[role] ?? (ranked === 'boss' ? 2.12 : 1.02);
    if (groupCrowdHits) {
      const prior = slot.targets.size;
      slot.targets.add(event.enemyId);
      if (slot.targets.size > 1) {
        if (prior === 1) { groupedAttacks++; groupedHits += slot.hits; }
        groupedHits++;
        largestGroup = Math.max(largestGroup,slot.targets.size);
      }
      slot.node.classList.toggle('crowd-total', slot.targets.size > 1);
      slot.node.classList.toggle('ranked-hit', Boolean(ranked));
    }
    // Use the cluster's centre, not whichever victim was processed last.
    const weight = canGroup ? 1/(slot.hits+1) : 1;
    slot.x += (event.x-slot.x)*weight;
    slot.y += (event.y-slot.y)*weight;
    slot.lastEventId = event.id;
    slot.amount += event.damage;
    slot.hits++;
    slot.node.textContent = formatValue(slot.amount);
    slot.node.dataset.amount = String(slot.amount);
    slot.node.dataset.hits = String(slot.hits);
    slot.node.dataset.hitNote = slot.targets?.size > 1 ? ' / '+slot.targets.size+'只' :
      slot.hits > 1 ? slot.hits + '击' : '';
  }

  function project(x, y, height, camera, width, screenHeight) {
    toWorld(x, y, height, point).project(camera);
    if (Math.abs(point.x) >= 1 || Math.abs(point.y) >= 1 || Math.abs(point.z) >= 1) return false;
    point.x = (point.x * .5 + .5) * width;
    point.y = (-point.y * .5 + .5) * screenHeight;
    return true;
  }

  function update(s, events, camera) {
    if (s.phase !== 'play' && s.phase !== 'upgrade') { reset(); return; }
    const width = window.innerWidth, height = window.innerHeight;
    const champions = s.enemies.filter(e => !e.dead && e.hp > 0 && e.combatRank === 'elite' && (!e.wardId || e.wardActive));
    const guardian = s.enemies.find(e => !e.dead && e.hp > 0 && (e.combatRank === 'boss' || e.elite)) || null;
    updateGauge(boss, guardian, '首领');
    displayBoss();
    // The four wards coexist across the map. Reserve the available labels for
    // opponents that the player can actually see, nearest first.
    const anchors = [];
    for (const enemy of champions) {
      const labelHeight = corridorLabelHeight[enemy.chapterRole] ?? (enemy.wardId ? 1.7 : 1.08);
      if (project(enemy.x, enemy.y, labelHeight, camera, width, height))
        anchors.push({enemy, x:point.x, y:point.y, distance:Math.hypot(enemy.x-s.player.x, enemy.y-s.player.y)});
    }
    anchors.sort((a,b) => a.distance-b.distance);
    for (let i = 0; i < elites.length; i++) {
      const elite = elites[i], anchor = anchors[i], champion = anchor?.enemy;
      updateGauge(elite, champion || null, '精英');
      if (!champion) continue;
      if (i && Math.abs(anchor.x-anchors[0].x) < 108 && Math.abs(anchor.y-anchors[0].y) < 29)
        anchor.y = anchors[0].y + (anchor.y >= anchors[0].y ? 29 : -29);
      setHidden(elite.node, false);
      const x = 'clamp(4px, calc(' + Math.round(anchor.x) + 'px - 50%), calc(100vw - 100% - 4px))';
      const y = 'clamp(4px, calc(' + Math.round(anchor.y - 3 - impactClearance) + 'px - 100%), calc(100vh - 100% - 4px))';
      elite.node.style.transform = 'translate(' + x + ',' + y + ')';
    }
    for (const slot of pool) {
      if (slot.active && s.time - slot.born >= NUMBER_LIFE) {
        slot.active = false;
        slot.node.hidden = true;
      }
    }
    for (const event of events) {
      if (event.id <= lastEventId) continue;
      lastEventId = event.id;
      if (event.type !== 'enemyHurt' || !(event.damage > 0) || s.time - event.time >= NUMBER_LIFE) continue;
      const ranked = event.combatRank || (event.enemyId === guardian?.id || event.elite ? 'boss' :
        champions.some(champion => champion.id === event.enemyId) ? 'elite' : '');
      const role = ranked === 'boss' ? guardian?.chapterRole : ranked === 'elite' ? champions.find(e => e.id === event.enemyId)?.chapterRole : undefined;
      addHit(event, ranked, event.chapterRole ?? role);
    }
    // Stagger close hits into short rows. Avoid covering the elite's overhead
    // meter and leave the enemy's feet and the ground warning unobstructed.
    let placed = 0;
    let heroX=0, heroY=0;
    if (groupCrowdHits && project(s.player.x,s.player.y,0,camera,width,height)) {
      heroX=point.x; heroY=point.y;
    }
    // Place the ranked damage first. An ordinary pack can then move aside.
    const ordered = groupCrowdHits ? pool.filter(slot=>slot.active).sort((a,b)=>Number(Boolean(b.ranked))-Number(Boolean(a.ranked))) : pool;
    for (const slot of ordered) {
      if (!slot.active) continue;
      const age = Math.max(0, s.time - slot.born) / NUMBER_LIFE;
      const onScreen = project(slot.x, slot.y, slot.labelHeight, camera, width, height);
      setHidden(slot.node, !onScreen);
      if (!onScreen) continue;
      const drift = (slot.firstEventId % 2 ? 1 : -1) * (3 + 8 * age);
      const halfWidth = slot.targets?.size>1 ? 36+slot.node.textContent.length*4 : 15;
      const edge = groupCrowdHits ? halfWidth+3 : 20;
      const x = Math.round(Math.min(width-edge, Math.max(edge, point.x+drift)));
      let y = point.y - impactClearance - (slot.ranked === 'elite' ? 31 : 4) - 22 * age;
      if (groupCrowdHits && !slot.ranked && Math.abs(x-heroX)<halfWidth+13 &&
          y>heroY-54 && y<heroY+10) y=heroY-54;
      for (let retry = 0; retry < 2; retry++) {
        let collision = false;
        for (let i = 0; i < placed; i++) {
          const clearance = groupCrowdHits ? halfWidth+labelWidth[i]+2 : 25;
          if (Math.abs(x - occupiedX[i]) < clearance && Math.abs(y - occupiedY[i]) < 13) { collision = true; break; }
        }
        if (!collision) break;
        y -= 13;
      }
      labelWidth[placed] = halfWidth;
      occupiedX[placed] = x;
      occupiedY[placed++] = y;
      slot.node.style.transform = 'translate(' + x + 'px,' + Math.round(y) + 'px) translate(-50%,-100%)';
      slot.node.style.opacity = String(Math.min(1, (1 - age) * 3));
    }
  }
  function snapshot() {
    const meter = gauge => gauge.enemy && { id: gauge.enemy.id, hp: gauge.enemy.hp, maxHp: gauge.enemy.maxHp,
      visible: visible && !gauge.node.hidden };
    return {
      numbers: pool.filter(slot => slot.active).map(slot => ({
        enemyId: slot.enemyId, firstEventId: slot.firstEventId, lastEventId: slot.lastEventId, amount: slot.amount,
        ...(groupCrowdHits ? {targets:slot.targets.size, source:slot.source, sourceId:slot.sourceId, rank:slot.ranked || null} : {}),
        hits: slot.hits, text: slot.node.textContent, echo: slot.echo, visible: visible && !slot.node.hidden,
      })),
      ...(groupCrowdHits ? {grouping:{attacks:groupedAttacks, hits:groupedHits, largest:largestGroup}} : {}),
      elite: meter(elites[0]), boss: meter(boss),
      ...(elites.length > 1 ? { elites: elites.map(meter).filter(Boolean) } : {}),
    };
  }
  return { update, reset, setVisible, snapshot };
}
