import { GLASS_RULE_CARDS } from './glass-rules.js?v=g1';
import { SPELLS } from './spells.js?v=w057a';

const $ = id => document.getElementById(id);
const ruleTitles = id => GLASS_RULE_CARDS[id]?.title || '';
const combined = nodes => nodes?.length === 2 && nodes[0] !== nodes[1];
const firstGarden = 'https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w192&practice=wards&chapter=1';

function text(tag, css, copy) {
  const el=document.createElement(tag);
  el.className=css;
  el.textContent=copy;
  return el;
}

function pane(key) {
  const icon=text('span','g1-pane','');
  icon.dataset.pane=key;
  icon.setAttribute('aria-hidden','true');
  return icon;
}

function option(choice) {
  const btn=document.createElement('button');
  btn.type='button';
  btn.className='upgrade-option g1-pick';
  btn.dataset.upgrade=choice.id;
  btn.dataset.kind=choice.kind;
  const art=choice.spellId || choice.ruleId;
  btn.dataset.pane=art;
  const label=text('span','g1-copy','');
  label.append(text('strong','g1-option-name',choice.title),text('span','g1-option-effect',choice.description));
  if(choice.tradeoff) label.append(text('span','g1-option-cost',choice.tradeoff));
  btn.append(pane(art),label);
  return btn;
}

export function createGlassUI() {
  document.body.classList.add('g1-glass');
  const entryPane=pane('garden');
  $('start-panel').querySelector('.sheet-head').append(entryPane);
  const runRule=text('span','g1-hud-rule','');
  runRule.hidden=true;
  $('route-label').after(runRule);
  const bookRule=text('p','g1-workshop-rule','');
  $('spell-preview').append(bookRule);
  let hudKey='';

  function entry() {
    $('start-panel').querySelector('h1').textContent='万色温室';
    $('entry-kicker').textContent='第一关 · 双咒试炼 G.1';
    $('entry-copy').textContent='击败守界精英，破除四处结界，再回中央祭台召唤花园守卫。';
    $('entry-study').hidden=false;
    $('entry-study').textContent='以冰剑起手。先选元素搭配，再为双咒挑一张技法牌。';
    $('start').textContent='进入温室';
    for(const id of ['awakening-entry','chapter-list','bridge-loadout','starter-list','equipment-loadout','equipment-unlock','start-notes'])
      $(id).hidden=true;
    for(const link of $('start-panel').querySelectorAll('.entry-links a')) link.hidden=true;
    const original=$('garden-entry');
    original.hidden=false;
    original.href=firstGarden;
    original.textContent='原版温室对照';
  }

  function renderChoices(run) {
    const picks=run.progress.choices;
    const school=picks[0]?.kind==='school-page';
    const special=school || picks[0]?.kind==='rule-card';
    const layer=$('upgrade-panel');
    layer.classList.toggle('g1-draft',special);
    if(!special) return false;
    layer.classList.remove('relic-choice');
    $('study-spells').hidden=true;
    $('upgrade-level').textContent=school?'元素页 · 战斗暂停':'技法牌 · 战斗暂停';
    $('upgrade-title').textContent=school?'冰剑要接上哪种元素？':'为双咒选一张技法';
    $('learning-hint').textContent=school?'选中的元素会接在冰剑后面。点「魔法组合」可交换两格顺序。':
      '当前为'+run.spell.chainLabel+'。选定的技法会随本局任意异元素双咒生效。';
    $('learning-hint').hidden=false;
    $('upgrade-list').replaceChildren(...picks.map(option));
    return true;
  }

  function workshop(run,draft) {
    const current=run.glassRule;
    const next=draft.length===2 ? SPELLS[draft[1]].name : '';
    $('rotate-chain').textContent=next?'换序 · '+next+'先发':'交换先后';
    $('split-chain').textContent='只留第一格';
    $('apply-chain').textContent='装上，继续战斗';
    $('workbench-hint').textContent='点法术装入空格。两格已满时，点法术，再点要替换的一格。';
    const foot=$('workbench-foot');
    // Keep the original editor's selection and validation feedback when a
    // library tile is picked or a player tries to equip too many copies.
    foot.hidden=!foot.textContent.startsWith('已选') && !foot.textContent.startsWith('已达到');
    for(const slot of $('chain-slots').querySelectorAll('[data-slot]')) {
      const label=slot.querySelector('.chain-role');
      if(label) label.textContent=slot.dataset.slot==='0'?'首位 · 起手':'次位 · 附咒';
    }
    bookRule.hidden=!current;
    if(current) bookRule.textContent=combined(draft)
      ? '本局技法 · '+ruleTitles(current)+'　'+GLASS_RULE_CARDS[current].description
      : ruleTitles(current)+'待接入 · 两格放入不同元素后生效。';
  }

  function hud(s) {
    const rule=s.gardenTrial?.rule;
    const active=combined(s.spellChain);
    const key=rule ? rule+'/'+active : '';
    if(key===hudKey)return;
    hudKey=key;
    runRule.hidden=!rule;
    runRule.dataset.active=String(!!rule && active);
    runRule.textContent=rule ? ruleTitles(rule)+(active?'':' · 待接双咒') : '';
  }

  function reset() {
    hudKey='';runRule.hidden=true;bookRule.hidden=true;
    $('upgrade-panel').classList.remove('g1-draft');
  }

  return {entry,renderChoices,workshop,hud,reset};
}
