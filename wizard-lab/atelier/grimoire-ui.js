import {createGlassUI} from './glass-ui.js?v=g1';
import {GLASS_RULE_CARDS} from './glass-rules.js?v=g1';
import {SPELLS} from './spells.js?v=w057a';
import {ORDER_STAMPS} from './grimoire-mastery.js?v=g24';

const el=id=>document.getElementById(id);
const spells=['ice','fire','wind'];
const techniques=Object.keys(GLASS_RULE_CARDS);
const bookSize=spells.length+techniques.length;
const g1='https://experiment-garden-g1.wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=g1&practice=glass';
const spellUse={
  ice:'冰剑追击目标。接火页后，双剑命中时爆燃；接风页后，剑轮随身旋转。',
  fire:'火球命中后爆开。火页在前、冰页在后，爆开的火球会冻结追兵。',
  wind:'风从法杖向前推进。风页在前、冰页在后，寒锋会扫过前方的怪群。',
};
const title=id=>SPELLS[id]?.name??GLASS_RULE_CARDS[id].title;
const source=id=>id==='ice'?'初始收录':spells.includes(id)?'温室书匣可择一页。破除第二座结界后，还能学会另一页。':'击败守界精英，走近它掉落的技法页。';

function node(tag,cls,content) {
  const n=document.createElement(tag);
  if(cls)n.className=cls;
  if(content)n.textContent=content;
  return n;
}
function button(id,cls,copy) {
  const b=node('button',cls,copy);
  b.type='button';
  if(id)b.id=id;
  return b;
}
function icon(id) {
  const art=node('span','g2-seal g1-pane');
  art.dataset.pane=id;
  art.setAttribute('aria-hidden','true');
  return art;
}
function buildHero(close) {
  const band=node('header','g2-cover');
  const copy=node('div','g2-cover-copy');
  const heading=node('h2','','魔法书');heading.id='g2-library-title';
  const count=node('p','g2-archive-count');
  copy.append(node('span','g2-cover-kicker','歪帽法师手记 · 温室卷'),heading,count);
  const illustration=node('span','g2-book-art');illustration.setAttribute('aria-hidden','true');
  band.append(copy,illustration,close);
  return {band,count};
}

// Miniature ink diagrams use the same flame atlas as the real fire vortex.
function orderDiagram(id) {
  const stage=node('span','g24-trajectory');
  stage.dataset.form=id;stage.setAttribute('aria-hidden','true');
  stage.append(node('i','g24-cast-route'),node('i','g24-enemy'),node('i','g24-enemy'));
  if(id==='crossfire')stage.append(node('i','g24-enemy'));
  stage.append(node('i','g24-cast'));
  return stage;
}

function masteryPage(getMastery) {
  const section=node('section','g24-stamp-page');
  const heading=node('div','g2-section-head'),count=node('small','g2-meter');
  heading.append(node('h3','','温室咒印'),count);
  const list=node('div','g24-stamp-list');
  const badges=new Map();
  for(const stamp of ORDER_STAMPS) {
    const item=node('article','g24-stamp');
    const seal=node('b','g24-seal',stamp.name),copy=node('div','g24-stamp-copy'),status=node('small');
    const line=node('p','g24-stamp-line');
    line.append(node('strong','',stamp.order),status);
    copy.append(line,node('span','',stamp.description));
    item.append(seal,copy);list.append(item);badges.set(stamp.id,{item,status});
  }
  section.append(heading,list);
  return {root:section,update(){
    const state=getMastery();
    count.textContent=state.earned.length+' / '+ORDER_STAMPS.length+' 枚';
    for(const stamp of ORDER_STAMPS){
      const {item,status}=badges.get(stamp.id),has=state.earned.includes(stamp.id);
      item.dataset.earned=String(has);
      status.textContent=has?'已盖印':'本局 '+state.progress[stamp.id]+'/'+stamp.target;
    }
  }};
}

function orderComparison() {
  const root=node('div','g24-order-comparison');
  root.setAttribute('role','group');root.setAttribute('aria-label','风火轨迹对照');
  for(const stamp of ORDER_STAMPS){
    const figure=node('figure','g24-order-figure');figure.dataset.stamp=stamp.id;
    const caption=node('figcaption');
    caption.append(node('b','',stamp.order),node('span','',stamp.id==='pursuit'?'追敌':'穿列'));
    figure.append(orderDiagram(stamp.id),caption);root.append(figure);
  }
  return {root,update(chain){
    root.hidden=!(chain.length===2 && chain.includes('fire') && chain.includes('wind'));
    if(root.hidden)return;
    for(const figure of root.children) {
      const current=figure.dataset.stamp===(chain[0]==='fire'?'pursuit':'crossfire');
      figure.classList.toggle('g24-prepared',current);
      if(current)figure.setAttribute('aria-current','true');
      else figure.removeAttribute('aria-current');
    }
  }};
}

// A single archive layout serves the lobby reading desk and the paused field book.
function makeArchive(id,onPick,sessionText,getMastery) {
  const root=node('div','g2-archive');root.id=id;
  const cards=new Map(), meters=[];
  for(const [group,label,items] of [['spells','元素法术',spells],['rules','双咒技法',techniques]]) {
    const section=node('section','g2-section');
    const heading=node('div','g2-section-head'), count=node('small','g2-meter');
    heading.append(node('h3','',label),count);
    const grid=node('div','g2-stamps');
    for(const page of items) {
      const b=button(null,'g2-stamp');b.dataset.bookId=page;
      const state=node('small','g2-stamp-state');
      b.append(icon(page),node('strong','',title(page)),state);
      b.addEventListener('click',()=>onPick(page));
      grid.append(b);cards.set(page,{b,state});
    }
    meters.push({count,group,items});section.append(heading,grid);root.append(section);
  }
  const detail=node('div','g2-inscription');detail.setAttribute('aria-live','polite');
  const art=icon('ice'),body=node('div','g2-inscription-copy');
  const name=node('h4'),meta=node('span','g2-detail-meta'),text=node('p'),how=node('small','g2-detail-source');
  body.append(meta,name,text,how);detail.append(art,body);root.append(detail);
  const prints=getMastery?masteryPage(getMastery):null;
  if(prints)root.append(prints.root);
  const session=node('p','g2-session',sessionText);root.append(session);
  function update(known,selected,rule,chain,field) {
    for(const {count,group,items} of meters)count.textContent=known[group].length+' / '+items.length+' 页';
    for(const [id,{b,state}] of cards) {
      const isSpell=spells.includes(id),owned=(isSpell?known.spells:known.rules).includes(id);
      const equipped=field && (isSpell?chain.includes(id):rule===id);
      const lead=equipped && isSpell && chain[0]===id;
      state.textContent=owned ? (equipped ? (isSpell?(lead?'起手位':'附咒位'):'技法位'):'已收录'):
        (isSpell?'书匣待寻':'精英掉落');
      b.dataset.owned=String(owned);b.dataset.inspected=String(id===selected);b.dataset.equipped=String(equipped);
      b.setAttribute('aria-label',title(id)+'，'+state.textContent);
      b.setAttribute('aria-pressed',String(field&&!isSpell ? equipped : id===selected));
    }
    const isSpell=spells.includes(selected),owned=(isSpell?known.spells:known.rules).includes(selected);
    meta.textContent=owned?'已收录 · '+(isSpell?'元素法术':'双咒技法'):'待发现 · '+(isSpell?'元素法术':'双咒技法');
    name.textContent=title(selected);art.dataset.pane=selected;
    text.textContent=isSpell?spellUse[selected]:GLASS_RULE_CARDS[selected].description;
    how.textContent=owned&&!isSpell?GLASS_RULE_CARDS[selected].tradeoff:source(selected);
    session.hidden=known.persistent!==false;prints?.update();
  }
  return {root,update};
}

export function createGrimoireUI({getCollection,getMastery,edition='G.2',windShowcase=false,flaskShowcase=false,orderShowcase=false}) {
  const base=createGlassUI();
  const sessionText=orderShowcase?'本页借用风与火。新学的法术和咒印保存在试演手册。':flaskShowcase?'这是反咒瓶试用手册，收录仅在本页保留。':windShowcase?'这是试装手册，本页可试用风与火。':'当前浏览器仅能在本次打开期间保存藏页。';
  document.body.classList.add('g2-book');
  const desk=node('dialog','g2-desk');desk.id='g2-library';desk.setAttribute('aria-labelledby','g2-library-title');
  const leave=button('g2-library-close','g2-close','×');leave.setAttribute('aria-label','合上魔法书');
  const {band,count}=buildHero(leave);
  let viewed='ice',pendingRule=null,run=null,chain=[],pageTab=false;
  const lobby=makeArchive('g2-lobby-pages',id=>{viewed=id;refreshLobby();},sessionText,getMastery);
  desk.append(band,lobby.root);document.body.append(desk);
  const read=button('g2-library-entry','g2-entry-book');
  const bookArt=node('span','g2-book-art');bookArt.setAttribute('aria-hidden','true');
  const readText=node('span','g2-entry-title');readText.append(node('strong','','翻开魔法书'));
  const summary=node('small');readText.append(summary);
  read.append(bookArt,readText,node('span','g2-entry-arrow','›'));el('start').before(read);
  read.addEventListener('click',()=>{viewed='ice';refreshLobby();desk.showModal();});
  leave.addEventListener('click',()=>desk.close());
  function refreshLobby() {
    const known=getCollection();count.textContent='收录 '+(known.spells.length+known.rules.length)+' / '+bookSize+' 页';
    lobby.update(known,viewed,null,[],false);
  }

  const work=el('workshop'),panel=work.querySelector('.spell-workbench');
  work.setAttribute('aria-label','魔法书 · 装配法杖与技法');
  const head=panel.querySelector('.workbench-heading');
  head.querySelector('h2').textContent='魔法书';head.querySelector('.kicker').textContent='温室卷 · 战斗暂停';
  el('workshop-close').setAttribute('aria-label','合上并取消改动');
  const nav=node('div','g2-tabs');nav.setAttribute('role','group');nav.setAttribute('aria-label','魔法书分页');
  const gearTab=button('g2-tab-loadout','g2-tab','魔法组合'),pagesTab=button('g2-tab-pages','g2-tab','藏页与技法');
  nav.append(gearTab,pagesTab);head.after(nav);
  const gear=node('div','g2-loadout');gear.id='g2-gear-page';
  for(const child of [...panel.children]) {
    if(child===head || child===nav || child===el('apply-chain') || child===el('workbench-foot'))continue;
    gear.append(child);
  }
  nav.after(gear);
  const comparison=getMastery?orderComparison():null;
  if(comparison)el('rotate-chain').parentElement.after(comparison.root);
  const field=makeArchive('g2-run-pages',id=>{
    viewed=id;
    if(techniques.includes(id)&&run?.bookRules.includes(id))pendingRule=pendingRule===id?null:id;
    renderField();
  },sessionText,getMastery);
  const equipped=node('p','g2-binding');equipped.setAttribute('aria-live','polite');
  const shelf=node('div','g2-field-shelf');shelf.append(equipped,field.root);gear.after(shelf);
  function renderField() {
    if(!run)return;
    gear.hidden=pageTab;shelf.hidden=!pageTab;
    gearTab.setAttribute('aria-pressed',String(!pageTab));pagesTab.setAttribute('aria-pressed',String(pageTab));
    const known={spells:run.ownedSpells,rules:run.bookRules,persistent:getCollection().persistent};
    field.update(known,viewed,pendingRule,chain,true);comparison?.update(chain);
    equipped.textContent=(pendingRule?'技法位 · '+title(pendingRule):'技法位 · 空')+
      (pendingRule && (chain.length<2||chain[0]===chain[1])?'　需两种元素触发':run.bookRules.length?'　点已藏技法可换装':'　拾取精英掉落的页');
    const desc=el('spell-preview').querySelector('.g1-workshop-rule');
    desc.hidden=!pendingRule;
    if(pendingRule)desc.textContent='技法位 · '+title(pendingRule)+'　'+(new Set(chain).size===2?GLASS_RULE_CARDS[pendingRule].description:'装入两种不同元素后生效。');
    el('apply-chain').textContent='装上法杖，继续战斗';
    el('workbench-foot').hidden=pageTab || !el('workbench-foot').textContent.startsWith('已');
  }
  function flip(next) {pageTab=next;renderField();panel.scrollTop=0;}
  gearTab.addEventListener('click',()=>flip(false));pagesTab.addEventListener('click',()=>flip(true));
  const combo=el('combo');combo.setAttribute('aria-label','打开魔法书，调整魔法组合和技法');
  el('combo-button-label').textContent='魔法书';
  const comboArt=combo.querySelector('.skill-star');comboArt.classList.add('g2-book-art');comboArt.textContent='';
  combo.append(node('small','g2-hud-book-caption','魔法组合'));el('pause-compose').textContent='打开魔法书';

  return {
    entry() {
      base.entry();el('entry-kicker').textContent='第一关 · 魔法书 '+edition;
      el('entry-study').textContent='书匣藏法术，守界精英掉技法。收录的书页下次冒险还能用。';
      const known=getCollection();summary.textContent='已收录 '+(known.spells.length+known.rules.length)+' / '+bookSize+' 页';
      const previous=el('garden-entry');
      if(edition==='G.2.4'){
        previous.textContent='G.2.3 对照';previous.href='chapter-trial.html?v=g23&practice=book';
        const alternate=el('wind-entry');
        alternate.hidden=false;
        alternate.href='chapter-trial.html?v=g24&practice=book'+(orderShowcase||windShowcase||flaskShowcase?'':'&showcase=order');
        alternate.textContent=orderShowcase||windShowcase||flaskShowcase?'进入常规温室':'试练两种风火咒序';
      }else if(edition==='G.2.3'){
        previous.textContent='G.2.2 对照';previous.href='chapter-trial.html?v=g22&practice=book';
        const alternate=el('wind-entry');
        alternate.hidden=false;
        alternate.href='chapter-trial.html?v=g23&practice=book'+(flaskShowcase||windShowcase?'':'&showcase=flask');
        alternate.textContent=flaskShowcase||windShowcase?'进入常规温室':'试用反咒瓶';
      }else if(edition==='G.2.2'){
        previous.textContent='G.2.1 对照';previous.href='chapter-trial.html?v=g21&practice=book';
        const alternate=el('wind-entry');
        alternate.hidden=false;
        alternate.href='chapter-trial.html?v=g22&practice=book'+(windShowcase?'':'&showcase=wind');
        alternate.textContent=windShowcase?'进入常规温室':'试用风火组合';
      }else{previous.textContent='上一版温室 G.1';previous.href=g1;}
      if(orderShowcase){
        el('entry-kicker').textContent='第一关 · 风火试阵 '+edition;
        el('entry-copy').textContent='先守花庭，再走石径。敌阵变了，可以翻开魔法书，交换火与风的位置。';
        el('entry-study').textContent='本次借用风、火两页。试阵获得的熟练印只记在本页。';
        el('start').textContent='开始风火试阵';
        summary.textContent='试阵手册 · 临时藏页';
      }else if(flaskShowcase){
        el('entry-kicker').textContent='第一关 · 反咒瓶试用 '+edition;
        el('entry-copy').textContent='出生点右下方有一只翡翠瓶。走近拾取，等孢弹逼近或小怪围上来时掷瓶。';
        el('entry-study').textContent='一次能携带一瓶。常规温室的瓶子由后排射手掉落。';
        el('start').textContent='试用反咒瓶';
        summary.textContent='试用手册 · 仅本页保存';
      }else if(windShowcase){
        el('entry-kicker').textContent='第一关 · 风火试装 '+edition;
        el('entry-copy').textContent='火球接旋风会卷起追敌的火龙卷。进场后打开魔法书，换序可试贴地火流。';
        el('entry-study').textContent='本页借用风、火两页，试装记录仅在本页保留。';
        el('start').textContent='试用火龙卷';
        summary.textContent='试装手册 · '+known.spells.length+' 种法术';
      }
    },
    renderChoices(activeRun) {
      const handled=base.renderChoices(activeRun);
      if(handled && activeRun.progress.choices[0]?.kind==='school-page') {
        el('upgrade-level').textContent='温室书匣 · 战斗暂停';el('upgrade-title').textContent='收录哪一页法术？';
        el('learning-hint').textContent='书页进入魔法书。回到温室后，仍可随时装到法杖上。';
      }
      return handled;
    },
    beginWorkshop(activeRun) {
      run=activeRun;chain=[...run.spellChain];pendingRule=run.glassRule;viewed=pendingRule||chain[0]||'ice';pageTab=false;panel.scrollTop=0;
    },
    workshop(activeRun,draft) {
      base.workshop(activeRun,draft);run=activeRun;chain=draft;renderField();
    },
    applyWorkshop(activeRun) {return pendingRule===activeRun.glassRule || activeRun.equipBookRule(pendingRule);},
    hud(s) {base.hud(s);},
    reset() {base.reset();run=null;chain=[];pendingRule=null;pageTab=false;if(desk.open)desk.close();},
  };
}
