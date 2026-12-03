// Distances are measured on the floor. The arrow follows its projection into the fixed game camera.
export function createExplorationUI(bounds, screenDepth) {
  const byId = id => document.getElementById(id);
  const compass = byId('explore-compass'), arrow = byId('compass-arrow');
  const title = byId('compass-title'), distance = byId('compass-distance'), progress = byId('compass-progress');
  const meter = byId('seal-health'), fill = byId('seal-health-fill'), life = byId('seal-life');
  const summon = byId('summon-queen'), feedback = byId('explore-feedback');
  const map = byId('expedition-map'), chart = map.querySelector('.expedition-chart'), key = map.querySelector('.expedition-key');
  const text = (node, message) => { if (node.textContent !== message) node.textContent = message; };
  const hide = (node, value) => { if (node.hasAttribute('hidden') !== value) node.toggleAttribute('hidden', value); };
  const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const garden = {
    map:'温室地图', task:'唤醒铃花', type:'bloom', verb:'已醒', altar:'花冠祭台',
    summon:'召唤守卫', boss:'花园守卫', bossId:'guardian',
    hint:'粉花是铃花，走近即可唤醒。金色方块是可选补给，可以点选地点追踪。',
    fight:'花园守卫已现身，边移动边施法。',
  };
  const corridor = {
    map:'回廊地图', task:'破坏封印', type:'seal', verb:'已破', altar:'潮镜祭台',
    summon:'召唤蛾后', boss:'镜翅蛾后', bossId:'queen',
    hint:'红菱是封印，金方是宝物。点选地点更改罗盘。', fight:'镜翅蛾后已现身，横移躲开她的光轨。',
  };
  const labels = expedition => expedition.kind === 'garden' ? garden : corridor;
  const altar = expedition => ({...expedition.altar, id:'altar', name:labels(expedition).altar});
  function objective(expedition) {
    const copy = labels(expedition);
    if (expedition.summoned) return copy.fight;
    if (expedition.destroyed === expedition.required) return '返回' + copy.altar + '，点「' + copy.summon + '」。';
    return copy.hint;
  }
  function summary(expedition) {
    const goal = expedition.kind === 'garden' ? '已醒铃花' : '已破封印';
    return goal + ' ' + expedition.destroyed + '/' + expedition.required + ' · 宝物 ' + expedition.collected + '/' + expedition.total;
  }
  let pinned = null, tab = 'seal', mapState = null, feedbackUntil = -1;

  function targetOf(expedition, player) {
    if (pinned === 'altar' && expedition.destroyed === expedition.required) return altar(expedition);
    const pinnedSite = expedition.seals.find(s => s.id === pinned && !s.destroyed) ||
      expedition.shards.find(s => s.id === pinned && !s.collected);
    if (pinnedSite) return pinnedSite;
    if (expedition.destroyed === expedition.required) return altar(expedition);
    return expedition.seals.reduce((best, seal) => !seal.destroyed &&
      (!best || range(seal, player) < range(best, player)) ? seal : best, null);
  }

  function hud(expedition, player, time, active) {
    hide(byId('chapter-goal'), Boolean(expedition));
    hide(compass, !expedition);
    hide(summon, !(expedition?.canSummon && active));
    hide(feedback, !expedition || !active || time >= feedbackUntil);
    if (!expedition) return;
    const copy = labels(expedition);
    text(byId('summon-label'), copy.summon);
    text(progress, copy.verb + ' ' + expedition.destroyed + '/' + expedition.required);
    if (expedition.summoned) {
      hide(arrow, true); hide(meter, true);
      compass.dataset.target = copy.bossId; compass.dataset.kind = 'boss';
      text(title, '击败' + copy.boss); text(distance, '');
      return;
    }
    const target = targetOf(expedition, player);
    if (!target) return;
    const kind = target.id === 'altar' ? 'altar' : 'reward' in target ? 'loot' : copy.type;
    const dx = target.x - player.x, dy = target.y - player.y, meters = Math.ceil(Math.hypot(dx, dy));
    const facing = 'rotate(' + Math.round(Math.atan2(dx, -dy * screenDepth) * 180 / Math.PI) + 'deg)';
    if (arrow.style.transform !== facing) arrow.style.transform = facing;
    hide(arrow, false);
    if (compass.dataset.target !== target.id) compass.dataset.target = target.id;
    if (compass.dataset.kind !== kind) compass.dataset.kind = kind;
    text(title, target.name);
    text(distance, kind === 'altar' && expedition.canSummon ? '已抵达' : meters + ' 米');
    const engaged = kind === 'seal' && meters <= 6;
    hide(meter, !engaged);
    if (engaged) {
      const health = Math.ceil(target.hp) + '/' + target.maxHp;
      text(life, health);
      const scale = 'scaleX(' + Math.max(0, target.hp / target.maxHp) + ')';
      if (fill.style.transform !== scale) fill.style.transform = scale;
    }
  }

  function picked(event, time) {
    if (event.type === 'gardenBloom') {
      if (event.awakened === event.required) pinned = 'altar';
      feedback.dataset.kind = 'bloom';
      text(feedback, event.awakened === event.required ? '铃花已齐鸣 · 返回花冠祭台' :
        event.name + '已苏醒 · ' + event.awakened + '/' + event.required);
    } else if (event.type === 'tideSealBreak') {
      pinned = event.destroyed === event.required ? 'altar' : pinned;
      feedback.dataset.kind = 'seal';
      text(feedback, event.destroyed === event.required ? '三座封印已破 · 返回潮镜祭台' :
        event.name + '已破 · ' + event.destroyed + '/' + event.required);
    } else {
      feedback.dataset.kind = 'loot';
      text(feedback, event.name + ' · ' + event.reward);
    }
    feedbackUntil = time + 3;
  }

  function pin(point, kind, label, visited = false, tracked = false) {
    const marker = document.createElement('i');
    marker.className = kind + (visited ? ' visited' : '') + (tracked ? ' tracked' : '');
    marker.title = label;
    const x = (point.x - bounds.minX) / (bounds.maxX - bounds.minX);
    const y = (point.y - bounds.minY) / (bounds.maxY - bounds.minY);
    marker.style.left = (5 + 90 * x) + '%';
    marker.style.top = (5 + 90 * y) + '%';
    return marker;
  }

  function pause(expedition, player) {
    mapState = expedition ? {expedition, player} : null;
    hide(map, !expedition || expedition.summoned);
    if (map.hidden) return;
    const target = targetOf(expedition, player), copy = labels(expedition), marks = [], rows = [];
    map.dataset.theme = copy.type; text(byId('tide-map-heading'), copy.map);
    for (const button of map.querySelectorAll('button[data-kind]')) {
      const kind = button.dataset.kind;
      button.setAttribute('aria-pressed', String(kind === tab));
      text(button, (kind === 'seal' ? copy.task : '可选宝物') + ' ' + (kind === 'seal' ? expedition.destroyed + '/' + expedition.required :
        expedition.collected + '/' + expedition.total));
    }
    const sites = tab === 'seal' ? [...expedition.seals] : expedition.shards;
    if (tab === 'seal' && expedition.destroyed === expedition.required) sites.unshift(altar(expedition));
    for (const site of sites) {
      const tracked = target?.id === site.id, done = site.destroyed || site.collected;
      const button = document.createElement('button'), detail = document.createElement('small');
      button.type = 'button'; button.dataset.site = site.id; button.disabled = Boolean(done);
      button.setAttribute('aria-pressed', String(tracked));
      button.textContent = (done ? '✓ ' : tracked ? '➤ ' : '') + site.name +
        (done ? '' : ' · ' + Math.ceil(range(site, player)) + ' 米');
      if (site.id === 'altar') detail.textContent = copy.summon;
      else if (tab === 'loot') detail.textContent = site.reward;
      else if (copy === garden) detail.textContent = done ? '铃花已开' : '靠近即可唤醒';
      else detail.textContent = done ? '封印已破' : '耐久 ' + Math.ceil(site.hp) + '/' + site.maxHp;
      button.append(detail); rows.push(button);
    }
    marks.push(pin(expedition.altar, 'altar', '祭台', false, target?.id === 'altar'));
    for (const s of expedition.seals) marks.push(pin(s, copy.type, s.name, s.destroyed, s.id === target?.id));
    for (const s of expedition.shards) marks.push(pin(s, 'loot', s.name, s.collected, s.id === target?.id));
    marks.push(pin(player, 'player', '你的位置'));
    chart.replaceChildren(...marks); key.replaceChildren(...rows);
  }
  map.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || !mapState) return;
    if (button.dataset.kind) tab = button.dataset.kind;
    else if (button.dataset.site) pinned = button.dataset.site;
    else return;
    pause(mapState.expedition, mapState.player);
    if (button.dataset.site) key.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  });
  function reset() {
    pinned = null; tab = 'seal'; feedbackUntil = -1; mapState = null;
    hide(feedback, true); hide(summon, true); hide(map, true);
  }
  return {hud, pause, picked, reset, objective, summary};
}
