// The compass follows the same screen-right and screen-down axes as the virtual stick.
export function createExplorationUI(bounds, screenDepth) {
  const byId = id => document.getElementById(id);
  const compass = byId('explore-compass'), arrow = byId('compass-arrow');
  const title = byId('compass-title'), distance = byId('compass-distance'), progress = byId('compass-progress');
  const summon = byId('summon-queen'), feedback = byId('explore-feedback');
  const map = byId('expedition-map'), chart = map.querySelector('.expedition-chart'), key = map.querySelector('.expedition-key');
  const text = (node, message) => { if (node.textContent !== message) node.textContent = message; };
  const hide = (node, value) => { if (node.hasAttribute('hidden') !== value) node.toggleAttribute('hidden', value); };
  const range = (point, player) => Math.hypot(point.x - player.x, point.y - player.y);
  let pinned = null, mapState = null, feedbackUntil = -1;

  function targetOf(expedition, player) {
    if (expedition.collected === expedition.total) return {id:'altar', name:'潮镜祭台', ...expedition.altar};
    const remaining = expedition.shards.filter(site => !site.collected);
    return remaining.find(site => site.id === pinned) || remaining.reduce((best, site) =>
      !best || range(site, player) < range(best, player) ? site : best, null);
  }
  function hud(expedition, player, time, active) {
    hide(byId('chapter-goal'), Boolean(expedition));
    hide(compass, !expedition);
    hide(summon, !(expedition?.canSummon && active));
    hide(feedback, !expedition || !active || time >= feedbackUntil);
    if (!expedition) return;
    text(progress, '潮镜 ' + expedition.collected + '/' + expedition.total);
    if (expedition.summoned) {
      hide(arrow, true);
      compass.dataset.target = 'queen';
      text(title, '击败镜翅蛾后');
      text(distance, '');
      return;
    }
    const target = targetOf(expedition, player);
    if (!target) return;
    const dx = target.x - player.x, dy = target.y - player.y;
    const angle = Math.round(Math.atan2(dx, -dy * screenDepth) * 180 / Math.PI);
    const facing = 'rotate(' + angle + 'deg)';
    if (arrow.style.transform !== facing) arrow.style.transform = facing;
    hide(arrow, false);
    if (compass.dataset.target !== target.id) compass.dataset.target = target.id;
    text(title, target.name);
    text(distance, expedition.canSummon ? '已抵达' : Math.ceil(range(target, player)) + ' 米');
  }
  function picked(event, time) {
    text(feedback, event.name + ' · ' + event.reward);
    feedbackUntil = time + 3;
  }
  function pin(point, kind, title) {
    const marker = document.createElement('i');
    marker.className = kind;
    marker.title = title;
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
    const target = targetOf(expedition, player);
    const marks = [pin(expedition.altar, 'altar', '潮镜祭台')];
    const rows = [];
    for (const site of expedition.shards) {
      const tracked = target?.id === site.id;
      marks.push(pin(site, site.collected ? 'visited' : tracked ? 'tracked' : '', site.name));
      const button = document.createElement('button'), reward = document.createElement('small');
      button.type = 'button';
      button.dataset.site = site.id;
      button.disabled = site.collected;
      button.setAttribute('aria-pressed', String(tracked));
      button.textContent = (site.collected ? '✓ ' : tracked ? '➤ ' : '') + site.name + (site.collected ? '' : ' · ' + Math.ceil(range(site, player)) + ' 米');
      reward.textContent = site.reward;
      button.append(reward);
      rows.push(button);
    }
    marks.push(pin(player, 'player', '你的位置'));
    chart.replaceChildren(...marks);
    key.replaceChildren(...rows);
  }
  key.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || !mapState) return;
    pinned = button.dataset.site;
    pause(mapState.expedition, mapState.player);
    key.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  });
  function reset() {
    pinned = null; feedbackUntil = -1; mapState = null;
    hide(feedback, true); hide(summon, true); hide(map, true);
  }
  return {hud, pause, picked, reset};
}
