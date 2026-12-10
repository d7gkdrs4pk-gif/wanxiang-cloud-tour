// Floor positions also drive the compass; project depth before rotating its arrow.
export function createExplorationUI(bounds, screenDepth) {
  const byId = id => document.getElementById(id);
  const compass = byId('explore-compass'), arrow = byId('compass-arrow');
  const title = byId('compass-title'), distance = byId('compass-distance'), progress = byId('compass-progress');
  const meter = byId('seal-health'), fill = byId('seal-health-fill'), life = byId('seal-life');
  const summon = byId('summon-queen'), feedback = byId('explore-feedback');
  const map = byId('expedition-map'), chart = map.querySelector('.expedition-chart'), key = map.querySelector('.expedition-key');
  const themes = {
    garden: {map:'万色温室', tactic:'留意守卫抬臂，从侧面绕开。'},
    corridor: {map:'琉璃回廊', tactic:'看准蛾后的光轨，横向躲开。'},
    tower: {map:'倒影钟楼', tactic:'钟纹亮起时，先撤出它的范围。'},
  };
  const text = (node, value) => { if (node.textContent !== value) node.textContent = value; };
  const hide = (node, value) => { if (node.hasAttribute('hidden') !== value) node.toggleAttribute('hidden', value); };
  const range = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const canReturn = expedition => expedition.destroyed === expedition.required;
  const altar = expedition => ({...expedition.altar, id:'altar'});
  const summonLabel = expedition => '召唤' + expedition.bossName;
  const names = site => [...new Set(site.guardNames)].join('、');
  key.setAttribute('role', 'group');
  // The smaller encounter meters in the playfield already show the individual elite's HP.
  meter.querySelector('b').parentNode.replaceChildren(life);

  const legend = document.createElement('div');
  legend.className = 'expedition-legend';
  for (const [kind, label] of [['ward','结界'],['loot','宝匣'],['altar','祭台'],['player','你']]) {
    const entry = document.createElement('span'), symbol = document.createElement('i');
    symbol.className = kind; symbol.setAttribute('aria-hidden','true');
    entry.append(symbol, label); legend.append(entry);
  }
  map.append(legend);
  let pinned = null, tab = 'seal', mapState = null, feedbackUntil = -1;
  let current = null;

  function objective(expedition) {
    if (expedition.summoned) return expedition.bossName + '已现身。' + themes[expedition.kind].tactic;
    if (canReturn(expedition)) return '回' + expedition.altar.name + '，点「' + summonLabel(expedition) + '」。';
    return '击败每处结界的守界精英。四处结界全破后，回' + expedition.altar.name + '召唤首领。';
  }
  function summary(expedition) {
    return '结界已破 ' + expedition.destroyed + '/' + expedition.required +
      ' · 宝匣 ' + expedition.collected + '/' + expedition.total;
  }
  function targetOf(expedition, player) {
    const pinnedSite = expedition.seals.find(s => s.id === pinned && !s.destroyed) ||
      expedition.shards.find(s => s.id === pinned && !s.collected);
    if (pinnedSite) return pinnedSite;
    if (expedition.summoned) return null;
    if (canReturn(expedition)) return altar(expedition);
    return expedition.seals.reduce((best, site) => !site.destroyed &&
      (!best || range(site, player) < range(best, player)) ? site : best, null);
  }

  function routeSite(encounter){
    if(!encounter?.target || !['courtyard','walk','lane'].includes(encounter.stage))return null;
    const courtyard=encounter.stage==='courtyard', walking=encounter.stage==='walk';
    const group=courtyard?encounter.shooters:encounter.pursuers;
    return {...encounter.target,id:'order-route',name:courtyard?'花庭孢手':walking?'前往石径':'石径追兵',
      progress:walking?'第二阵':group.kills+' / '+group.total};
  }
  function hud(expedition, player, time, active, encounter) {
    current = expedition;
    hide(byId('chapter-goal'), Boolean(expedition));
    hide(compass, !expedition);
    hide(summon, !(expedition?.canSummon && active));
    hide(feedback, !expedition || !active || time >= feedbackUntil);
    if (!expedition) return;
    text(byId('summon-label'), summonLabel(expedition));
    const route=routeSite(encounter);
    const follow=route && (encounter.showcase || (!expedition.summoned && !canReturn(expedition) &&
      (pinned===route.id || (!pinned && range(player,route)<8))));
    const target=follow?route:targetOf(expedition,player);
    text(progress,follow?route.progress:expedition.summoned?'首领战':'破界 ' + expedition.destroyed + '/' + expedition.required);
    if (!target) {
      hide(arrow, true); hide(meter, true);
      compass.dataset.target = 'boss'; compass.dataset.kind = 'boss';
      text(title, expedition.bossName); text(distance, '');
      return;
    }
    const kind = follow ? 'order' : target.id === 'altar' ? 'altar' : 'guardsLeft' in target ? 'ward' : 'loot';
    const dx = target.x - player.x, dy = target.y - player.y, meters = Math.ceil(Math.hypot(dx, dy));
    const facing = 'rotate(' + Math.round(Math.atan2(dx, -dy * screenDepth) * 180 / Math.PI) + 'deg)';
    if (arrow.style.transform !== facing) arrow.style.transform = facing;
    hide(arrow, false);
    if (compass.dataset.target !== target.id) compass.dataset.target = target.id;
    if (compass.dataset.kind !== kind) compass.dataset.kind = kind;
    text(title, target.name);
    text(distance, kind === 'altar' && expedition.canSummon ? '已抵达' : meters + ' 米');
    const fighting = kind === 'ward' && target.engaged && meters <= 8;
    hide(meter, !fighting);
    if (fighting) {
      text(life, '守界精英 ' + target.guardsLeft + '/' + target.guardTotal);
      const scale = 'scaleX(' + Math.max(0, Math.min(1, target.hp / target.maxHp)) + ')';
      if (fill.style.transform !== scale) fill.style.transform = scale;
    }
  }

  function picked(event, time) {
    let kind = 'ward', message;
    if (event.type === 'wardBroken') {
      if (event.destroyed === event.required) {
        pinned = 'altar';
        message = '四处结界已破 · 返回' + (current?.altar.name ?? '祭台');
      } else {
        message = event.name + '已破 · ' + event.destroyed + '/' + event.required;
      }
    } else if (event.type === 'wardEngaged') {
      message = (event.name ?? '结界') + ' · 守界精英迎战';
    } else if (event.type === 'wardSummoned') {
      kind = 'boss';
      message = (current?.bossName ?? '首领') + '降临';
    } else if (event.type === 'wardTreasure') {
      kind = 'loot'; message = event.name + (event.reward ? ' · ' + event.reward : '');
    } else return;
    feedback.dataset.kind = kind;
    text(feedback, message);
    feedbackUntil = time + 2.6;
  }

  function pin(point, kind, label, {visited, tracked, number} = {}) {
    const marker = document.createElement('i');
    marker.className = [kind, visited && 'visited', tracked && 'tracked'].filter(Boolean).join(' ');
    marker.title = label;
    if (number) marker.textContent = visited ? '✓' : number;
    const x = (point.x - bounds.minX) / (bounds.maxX - bounds.minX);
    const y = (point.y - bounds.minY) / (bounds.maxY - bounds.minY);
    marker.style.left = (5 + 90 * x) + '%';
    marker.style.top = (5 + 90 * y) + '%';
    return marker;
  }

  function siteRow(site, number, tracked, player, expedition) {
    const button = document.createElement('button'), heading = document.createElement('strong');
    const label = document.createElement('span'), detail = document.createElement('small');
    const done = site.destroyed || site.collected;
    button.type = 'button'; button.dataset.site = site.id; button.disabled = Boolean(done);
    button.setAttribute('aria-pressed', String(tracked));
    label.textContent = site.name;
    if (number) {
      const mark = document.createElement('i'); mark.className = 'ward-index';
      mark.setAttribute('aria-hidden','true'); mark.textContent = done ? '✓' : number;
      heading.append(mark);
    }
    heading.append(label);
    if (site.id === 'order-route') detail.textContent = '风火试阵 · '+site.progress;
    else if (site.id === 'altar') detail.textContent = summonLabel(expedition);
    else if (tab === 'loot') detail.textContent = done ? '已领取' : site.reward;
    else if (done) detail.textContent = '已破界';
    else detail.textContent = '精英 ' + site.guardsLeft + '/' + site.guardTotal + ' · ' + names(site);
    if (!done) {
      const meters = document.createElement('em'); meters.textContent = Math.ceil(range(site, player)) + '米';
      heading.append(meters);
    }
    button.append(heading, detail);
    return button;
  }

  function pause(expedition, player, encounter) {
    mapState = expedition ? {expedition, player, encounter} : null;
    hide(map, !expedition);
    if (map.hidden) return;
    const route=(!expedition.summoned && !canReturn(expedition))?routeSite(encounter):null;
    const target=(route && pinned===route.id)?route:targetOf(expedition, player), marks = [], rows = [];
    map.dataset.theme = expedition.kind;
    text(byId('tide-map-heading'), themes[expedition.kind].map + '地图');
    for (const button of map.querySelectorAll('button[data-kind]')) {
      const isWard = button.dataset.kind === 'seal';
      button.setAttribute('aria-pressed', String(button.dataset.kind === tab));
      text(button, isWard ? '结界 ' + expedition.destroyed + '/' + expedition.required :
        '可选宝匣 ' + expedition.collected + '/' + expedition.total);
    }
    expedition.seals.forEach((site, index) => {
      const number = index + 1, tracked = target?.id === site.id;
      marks.push(pin(site, 'ward', site.name, {number, visited:site.destroyed, tracked}));
      if (tab === 'seal') rows.push(siteRow(site, number, tracked, player, expedition));
    });
    for (const site of expedition.shards) {
      const tracked = target?.id === site.id;
      marks.push(pin(site, 'loot', site.name, {visited:site.collected, tracked}));
      if (tab === 'loot') rows.push(siteRow(site, null, tracked, player, expedition));
    }
    if(route){
      const tracked=target?.id===route.id;
      marks.push(pin(route,'loot',route.name,{tracked}));
      if(tab==='seal')rows.unshift(siteRow(route,null,tracked,player,expedition));
    }
    const home = altar(expedition);
    marks.push(pin(home, 'altar', home.name, {tracked:target?.id === 'altar'}));
    if (tab === 'seal' && canReturn(expedition) && !expedition.summoned) {
      rows.unshift(siteRow(home, null, target?.id === 'altar', player, expedition));
    }
    marks.push(pin(player, 'player', '你的位置'));
    chart.replaceChildren(...marks); key.replaceChildren(...rows);
  }
  map.addEventListener('click', event => {
    const button = event.target.closest('button');
    if (!button || button.disabled || !mapState) return;
    if (button.dataset.kind) tab = button.dataset.kind;
    else if (button.dataset.site) pinned = button.dataset.site;
    else return;
    pause(mapState.expedition, mapState.player, mapState.encounter);
    if (button.dataset.site) key.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  });
  function reset() {
    current = null; pinned = null; tab = 'seal'; feedbackUntil = -1; mapState = null;
    hide(feedback, true); hide(summon, true); hide(map, true);
  }
  return {hud, pause, picked, reset, objective, summary};
}
