import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {createWizardAnimator} from '../motion.js?v=w01';
import {createJoystick} from '../joystick.js?v=w021';
import {TrialBattle} from './trial-battle.js?v=w17';
import {createTrialFeedback} from './trial-feedback.js?v=g24';
import {describeTrialSpell} from './trial-readout.js?v=w09';
import {createTrialJournal, createTrialId} from './trial-journal.js?v=w06';
import {BATTLE_RULES,BATTLE_OBSTACLES} from './rules.js?v=w05';
import {SPELLS,SPELL_LIST,compileSpellChain} from './spells.js?v=w057a';
import {createGarden} from './garden.js?v=g1';
import {createBattleAudio} from './audio.js?v=g23';
import {createHeroBook} from './hero-book.js?v=w05';
import {createMirrorEchoes} from './mirror-echoes.js?v=w057a';
import {RIGHT,DOWN,VIEW_HEIGHT,MIN_VIEW_WIDTH,toWorld,createBattleCamera,followBattleCamera} from './world.js?v=w05';
const icons={ice:'<path d="M30 4 38 25 34 36 28 36 24 25Z" fill="currentColor" stroke="#eaffff" stroke-width="2"/><path d="M17 36 43 36 39 42 34 40 34 52 28 52 28 40 21 42Z" fill="#b29be4" stroke="#655082"/><path d="M30 9 30 32" stroke="white" stroke-width="2"/>',fire:'<path d="M34 4C39 19 51 22 49 36 48 54 16 56 14 37 12 25 24 22 25 11 28 20 33 24 34 4Z" fill="currentColor"/><path d="M32 28C39 37 42 39 36 46 24 52 21 40 32 28Z" fill="#ffe695"/>',lightning:'<path d="M38 3 13 34 29 34 22 56 50 23 34 23Z" fill="currentColor" stroke="#fff8c6" stroke-width="2"/>',wind:'<path d="M8 27C3 9 49 5 51 23 53 38 17 41 13 30 8 17 47 16 47 32 47 44 27 52 22 48" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round"/><path d="M12 48C21 55 37 56 43 47" fill="none" stroke="#a7f7d5" stroke-width="3"/>',mirror:'<g fill="none" stroke="currentColor" stroke-width="3" opacity=".6"><path d="M7 29 20 7 27 29Z M10 52 13 35 25 35 28 52Z"/><circle cx="19" cy="31" r="5"/></g><path d="M23 31 42 5 47 29 56 35 24 37Z M27 56 32 42 47 40 53 56Z" fill="currentColor"/><ellipse cx="39" cy="38" rx="9" ry="7" fill="#493667"/><path d="M35 37 35 40 M42 37 42 40" stroke="#fff8c6" stroke-width="3"/>'};

const $ = id => document.getElementById(id);
const canvas = $('scene');
const hud = document.querySelector('.hud');
const controls = document.querySelector('.controls');
const campaign = document.body.hasAttribute('data-campaign');
const query = new URLSearchParams(location.search);
const practiceRoute = campaign ? query.get('practice') : null;
const bookPractice = practiceRoute === 'book';
const refinedIce = bookPractice && query.get('v') !== 'g2';
const refinedWind = refinedIce && query.get('v') !== 'g21';
const refinedFlask = refinedWind && query.get('v') !== 'g22';
const revisedBook = refinedFlask && query.get('v') !== 'g23';
const orderShowcase = revisedBook && query.get('showcase') === 'order';
const flaskShowcase = refinedFlask && query.get('showcase') === 'flask';
const windShowcase = refinedWind && query.get('showcase') === 'wind';
const bookEdition = revisedBook ? 'G.2.4' : refinedFlask ? 'G.2.3' : refinedWind ? 'G.2.2' : refinedIce ? 'G.2.1' : 'G.2';
const glassPractice = practiceRoute === 'glass' || bookPractice;
const wardChapter = practiceRoute === 'wards' ? ([2,3].includes(Number(query.get('chapter'))) ? Number(query.get('chapter')) : 1) :
  practiceRoute === 'garden' ? 1 : ['2','explore'].includes(practiceRoute) ? 2 : practiceRoute === '3' ? 3 : 0;
const wardPractice = Boolean(wardChapter);
const gardenPractice = wardChapter === 1, explorePractice = wardChapter === 2;
const bridgePractice = campaign && query.get('practice') === 'bridge';
let bridgeLead = query.get('lead') === 'lightning' ? 'lightning' : 'ice';
let resultRecipe = null;
const equipmentPractice = campaign && query.get('practice') === 'gear';
const requestedChapter = Number(query.get('chapter'));
const bossChapter = practiceRoute === 'queen' ? 2 : practiceRoute === 'boss' ? ([2,3].includes(requestedChapter) ? requestedChapter : 1) : 0;
const bossPractice = bossChapter !== 0;
const windPractice = campaign && query.get('practice') === 'wind';
const practiceChapter = (glassPractice ? 1 : 0) || wardChapter || bossChapter || (windPractice || equipmentPractice || bridgePractice ? 2 : 0);
const practice = practiceChapter !== 0;
const partners = ['ice','fire','lightning','mirror'];
const openingPartner = partners.includes(query.get('pair')) ? query.get('pair') : 'ice';
const openingWindFirst = query.get('lead') !== 'element';
document.body.classList.toggle('bridge-practice', bridgePractice);
document.body.classList.toggle('wind-practice', windPractice);
if (bossPractice || bridgePractice) document.querySelector('.trial-xp').hidden=true;
const journal = createTrialJournal(practice ? null : undefined);
const stageVersion = bookPractice ? '怪诞小法师 · 万色温室 · 魔法书 '+bookEdition : glassPractice ? '怪诞小法师 · 万色温室 G.1' : campaign ? '怪诞小法师 · 万色魔法园 W.19.2' : '怪诞小法师 · 花园试炼 W.06.2';
const mirrorRoute = !campaign && query.get('route') === 'mirror';
const mirrorOpeningSeed = 29911;
const feedback = createTrialFeedback({hud,toWorld,eliteLimit:campaign?2:1,impactClearance:refinedIce?12:0,groupCrowdHits:revisedBook});
const HERO_VISUAL_SCALE = .8;
const HERO_FOOT_Y = -.01116 * HERO_VISUAL_SCALE;
const modelURL = new URL('../battle/hero-lod/odd-wizard-lod.glb?v=w05', import.meta.url).href;
const modelPoint = new THREE.Vector3(), previous = new THREE.Vector3(), direction = new THREE.Vector3(), tipWorld = new THREE.Vector3();
const shadows = [], errors = [], frames = [];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const input = {x:0,y:0,active:false}, keys = new Set(), audio = createBattleAudio({refinedFlask});
const state = {ready:false,started:false,paused:false,composing:false,returnToPause:false,softwareRendering:false,
  runId:0,visualTime:0,lastNow:0,renderFrameCounter:0,viewHeight:VIEW_HEIGHT,heading:Math.atan2(DOWN.x,DOWN.z),
  lastPhase:'start',inputLockUntil:0,sound:true};
let renderer,scene,camera,cameraTarget,actor,model,animator,garden,combat,book,run,lastMotion,modelInfo,sun,mirrorEchoes;
let recipeBook, explorationUI, renderFieldRelicChoices, updateCounterFlaskArt;
let campaignRuns, PracticeBattle, makeBossPractice, chapterJournal, chapterArt, windReadout, equipmentUI, equipmentArt;
let glass, glassArt, iceSwordArt;
let practiceTip='fork';
let rayHintStage=0, thirdBellHintShown=false;
let seenStudyBreakthrough=false;
let chapter=practiceChapter||1, starter=startingStaff(chapter), journalId, lastSettlement, draft=[], drag=null;
let renderedEventId=0, animatedEventId=0, noticeUntil=0, calloutUntil=0, hurtStart=-99;
const ended = phase => ['won','lost','retired'].includes(phase);
const clamp = (x,lo=0,hi=1) => Math.max(lo,Math.min(hi,x));
const angleDelta = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
const clock = time => [Math.floor(time / 60), Math.floor(time % 60)].map(n=>String(n).padStart(2,'0')).join(':');
function setText(id, value) { if ($(id).textContent !== value) $(id).textContent=value; }
function setHidden(id, hide) { if ($(id).hidden !== hide) $(id).hidden=hide; }
function spell() { return run.spell; }
function spellName(value) { return windReadout ? windReadout.windSpellName(value) : value.name; }
function notice(message, seconds=2.3) {
  setText('notice',message); noticeUntil=performance.now()+seconds*1000;
}
function callout(message) { setText('combo-callout',message); calloutUntil=performance.now()+720; }
function element(tag,className='',text='') {
  const node=document.createElement(tag);
  if(className)node.className=className;
  if(text)node.textContent=text;
  return node;
}
function spellIcon(id) {
  const icon=document.createElementNS('http://www.w3.org/2000/svg','svg');
  icon.setAttribute('viewBox','0 0 64 64');
  icon.setAttribute('aria-hidden','true');
  icon.style.color=SPELLS[id].primaryColor;
  icon.innerHTML=icons[id];
  return icon;
}
const joystick=createJoystick({
  element:$('joystick'),knob:$('knob'),input,
  canStart:()=>state.ready&&state.started&&!state.paused&&!state.composing&&run.phase==='play',
  onStart:()=>{keys.clear();void audio.unlock();}
});
function clearInput(){joystick.release();keys.clear();}
function onPress(id,handler) {
  $(id).addEventListener('click',e=>{
    if(performance.now()<state.inputLockUntil)return;
    void audio.unlock();
    handler(e);
  });
}
function recordNotes(container,view,previousView=null) {
  const notes=[];
  const next=view.goals.find(goal=>!goal.done);
  for(const goal of view.goals) {
    if(previousView && goal.done && !previousView.goals.find(old=>old.id===goal.id)?.done)
      notes.push(element('p','research-done','研究完成 · '+goal.title+(goal.id==='ember'?'，已解锁余烬杖。':'')));
  }
  if(next) {
    const line=element('p');
    line.append(element('strong','','下个研究 · '),document.createTextNode(next.title+' '),
      element('span','study-meter',next.current+' / '+next.target));
    notes.push(line,element('p','',next.description));
  } else notes.push(element('p','',view.nextGoal));
  if(view.runs) {
    const folio=element('details','collection'),list=element('ul');
    const summary=element('summary','','研究手记 · 已记录 '+view.knownChains.length+' 种组合');
    for(const chain of view.knownChains) {
      const spell=compileSpellChain(chain);
      if(!spell)continue;
      const item=element('li');item.append(element('strong','',spellName(spell)),element('span','',spell.chainLabel));
      list.append(item);
    }
    const goals=element('ul','journal-goals');
    for(const goal of view.goals) {
      const item=element('li');
      item.append(element('span','',goal.title),element('span','study-meter',goal.done?'已达成':goal.current+' / '+goal.target));
      goals.append(item);
    }
    folio.append(summary,list,goals,element('p','',view.runs+' 次探索 · '+view.wins+' 次击败守卫'));
    notes.push(folio);
  }
  if(!view.persistent)notes.push(element('p','','当前浏览器仅在本次打开期间保留研究。'));
  container.replaceChildren(...notes);
}
const starterNames = {ice:'霜尖杖',fire:'余烬杖',lightning:'雷纹杖',mirror:'镜雷复咒',frostMirror:'霜镜杖'};
const chapterTitles = {1:'万色温室',2:'琉璃回廊',3:'倒影钟楼'};
const bossNames = {1:'花园守卫',2:'镜翅蛾后',3:'失拍钟王'};
const bossHints = {
  1:'看守卫举起根臂。沿横扫预警的侧面走，脚下冒出花苞时再挪一步。',
  2:'蛾后展开镜翅后会锁定光轨。横移躲开第一道折光，小心她转身追瞄。',
  3:'看清钟面从哪里展开。穿过第一拍后，留意下一拍会不会换一个钟心。'
};
const chapterNumber = n => ['','第一关','第二关','第三关'][n];
function startingStaff(n) { return n===3?'frostMirror':n===2?'lightning':'ice'; }
function availableStaffs(view) {
  if(!campaign || chapter===1)return view.starters;
  if(chapter===3)return ['frostMirror'];
  return !practice && chapterJournal.view().mirrorUnlocked ? ['lightning','mirror'] : ['lightning'];
}
function chapterIntro() {
  if(bridgePractice)return '两批追兵经过同一座铜桥。选一种咒序，守住桥头。';
  if(equipmentPractice)return '练习借你雷纹杖和一枚发条蛙。用两种杖头分别迎击同一批追兵。';
  if(bossPractice)return bossHints[chapter];
  if(windPractice)return '在这里可以试用全部风系搭配。点选元素，再对调风的位置，看攻击会落在哪里。';
  if(chapter===3)return '击败四处守界精英，回祭台召唤钟王。小心发条针手，钟王的第二拍会封住前路。';
  if(chapter===2)return '击破四座结界，回祭台召唤蛾后。棱镜弩蛾藏在怪群后排，借水闸掩护接近它。';
  return '击破四座结界，回祭台召唤花园守卫。留意后排的绒灯孢手，击倒它可以捡到反咒瓶。';
}
function studyProgress() {
  return campaign && !windPractice && !bossPractice && !bridgePractice ? run.studyProgress() : null;
}
function emberGoal(view) { return view.goals.find(goal=>goal.id==='ember'); }
function emberCount(goal) { return '累计收割 '+goal.current+'/'+goal.target+' 解锁余烬杖'; }
function entryStudyText(view) {
  if(wardPractice)return '沿用正式法杖的 '+run.spellSlots+' 个连接位。本次试玩单独结算。';
  if(bridgePractice)return '独立练习 · 冰、雷各一阶 · 发条蛙一枚';
  if(windPractice||bossPractice)return '独立试招 · 退出后保留原有冒险进度。';
  const study=studyProgress();
  const rules='本局可修 '+study.limit+' 系，法杖可装 '+run.spellSlots+' 格';
  const goal=emberGoal(view);
  if(practice)return rules+'。本次练习不保存进度。';
  return chapter===1&&!goal.done?rules+' · '+emberCount(goal):rules+'。击败'+study.champion+'可升三阶。';
}
function renderStudySpells(id) {
  const study=studyProgress(), list=$(id);
  list.hidden=!study;
  if(!study)return;
  const spells=run.ownedSpells.map(id=>{
    const chip=element('span','study-chip');
    const rank=run.progress.ranks[id];
    chip.append(spellIcon(id),document.createTextNode(SPELLS[id].name+' '+rank+'阶'));
    return chip;
  });
  list.replaceChildren(element('b','study-caption','已修 '+study.schools+'/'+study.limit+' 系 · '+run.spellSlots+' 个连接位'),...spells);
}
function rankCardText(choice) {
  if(choice.kind!=='train'||choice.spellId==='mirror')return windReadout?windReadout.windUpgradeText(choice,run.spell):choice.description;
  const nextRank=run.progress.ranks[choice.spellId]+1, name=SPELLS[choice.spellId].name;
  const effects={ice:'冻结更久',lightning:'雷链多跳一次',fire:'爆燃波及更远',wind:'旋风覆盖更宽'};
  if(refinedIce && choice.spellId==='ice' && nextRank===2)return '冰剑威力提升。纯冰瞄准守界精英时，两剑合击同一目标。';
  if(bookPractice && nextRank>run.spellSlots)return '本局提高'+name+'的威力，魔法书继续保留这道法术。';
  if(nextRank>run.spellSlots)return '升阶即增强威力。正式第二关首胜后，点「觉醒法杖」可连续接入三枚'+name+'。';
  const repeated=nextRank===2?name+' → '+name:'连续接入三枚'+name;
  return '升阶即增强威力。魔法组合可选'+repeated+'，'+effects[choice.spellId]+'。';
}
function renderAwakening(place, progress, confirmed=false) {
  const ready = !practice && progress.awakeningReady;
  const show = (ready || confirmed) && (place === 'entry' || (chapter === 2 && run.phase === 'won'));
  setHidden('awakening-'+place, !show);
  if (!show) return;
  $('awakening-'+place).classList.toggle('is-awakened', confirmed);
  setHidden('awaken-'+place, !ready);
  setText('awakening-'+place+'-status', confirmed ? '第三格已开启 · 此后每一关均可接入三枚符文。' :
    '已获觉醒资格 · 觉醒后永久开启第三格。');
}
function renderChapterSelection() {
  if(glass){glass.ui.entry();return;}
  const progress=chapterJournal.view();
  for(const button of $('chapter-list').querySelectorAll('[data-chapter]')) {
    const n=Number(button.dataset.chapter);
    button.disabled=practice ? n!==practiceChapter : n>progress.unlockedChapter;
    button.setAttribute('aria-pressed',String(n===chapter));
    const label=chapterNumber(n);
    const locked=button.disabled && !practice;
    const cleared=progress.completedChapters.includes(n);
    button.querySelector('small').textContent=locked?chapterNumber(n-1)+'后开放':label+(cleared?' ✓':'');
    button.setAttribute('aria-label',label+' '+chapterTitles[n]+(locked?'，通关'+chapterNumber(n-1)+'开放':cleared?'，已通关':''));
  }
  renderAwakening('entry',progress);
  setHidden('garden-entry',practice||chapter===1);
  setHidden('explore-entry',practice);
  setHidden('bridge-entry',wardPractice||bridgePractice||bossPractice);
  setHidden('bridge-loadout',!bridgePractice);
  if(bridgePractice) {
    for(const option of $('bridge-loadout').querySelectorAll('[data-bridge-lead]'))
      option.setAttribute('aria-pressed',String(option.dataset.bridgeLead===bridgeLead));
    setText('bridge-hint',recipeBook.bridgeRecipes[bridgeLead].hint);
  }
  setHidden('chapter-list',wardPractice||windPractice||bossPractice||equipmentPractice||bridgePractice);
  setHidden('starter-list',wardPractice||windPractice||bossPractice||equipmentPractice||bridgePractice);
  setHidden('wind-entry',wardPractice||windPractice||equipmentPractice||bridgePractice||bossPractice);
  setHidden('tower-entry',practice);
  setHidden('corridor-entry',!bossPractice);
  setHidden('queen-entry',practice && !wardPractice);
  $('queen-entry').href='chapter-trial.html?v=w192&practice=boss&chapter='+chapter;
  setText('queen-entry','练习首领 · '+bossNames[chapter]);
  if(bossPractice){
    $('corridor-entry').href='chapter-trial.html?v=w192&practice=wards&chapter='+chapter;
    setText('corridor-entry','试玩'+chapterTitles[chapter]+'结界');
  }
  setText('entry-kicker',wardPractice?chapterNumber(chapter)+' · 破界试玩':bridgePractice?'琉璃回廊 · 咒序练习':equipmentPractice?'琉璃回廊 · 装备练习':bossPractice?chapterTitles[chapter]+' · 首领练习':windPractice?'琉璃回廊 · 搭配练习':practice?chapterNumber(chapter)+' · 独立试玩':'正式冒险 · '+chapterNumber(chapter));
  $('start-panel').querySelector('h1').textContent=wardPractice?chapterTitles[chapter]:bridgePractice?'冰雷桥头':equipmentPractice?'杖头与诱饵':bossPractice?bossNames[chapter]:windPractice?'风系试招':practice?chapterTitles[practiceChapter]:'万色魔法园';
  setText('entry-copy',chapterIntro());
  setHidden('entry-study',false);
  setText('entry-study',entryStudyText(journal.view()));
  setText('start',wardPractice?'进入'+chapterTitles[chapter]:bridgePractice?'带'+recipeBook.bridgeRecipes[bridgeLead].name+'上桥':equipmentPractice?'带装备进回廊':bossPractice?'挑战'+bossNames[chapter]:windPractice?'开始风系试招':practice?'开始'+chapterNumber(chapter)+'试玩':'进入'+chapterTitles[chapter]);
  setHidden('normal-entry',!practice);
  setHidden('start-notes',practice);
  equipmentUI.entry({visible:equipmentPractice||(!practice&&progress.equipmentUnlocked),
    locked:!practice&&!progress.equipmentUnlocked,tip:equipmentPractice?practiceTip:progress.staffTip,practice:equipmentPractice});
  if(wardPractice || bridgePractice || bossPractice)setHidden('equipment-entry',true);
  if(!practice){
    const records=progress.frostRecords;
    const notes=[];
    if(records.bestShellHits)notes.push('冰壳最高同击 '+records.bestShellHits+' 只');
    if(records.bestBlocked)notes.push('单障最多拦下 '+records.bestBlocked+' 只');
    if(progress.frostBookmark)notes.push('下局配方 · '+recipeBook.bridgeRecipes[progress.frostBookmark].order);
    setText('bridge-record',notes.join('　·　'));
    setHidden('bridge-record',!notes.length);
    const words=progress.completedChapters.map(n=>chapterTitles[n]);
    const names={'wind-order':'冰风换序','triple-arc':'一雷三响','echo-strike':'分身三响'};
    const experiments=progress.completedExperiments.map(id=>names[id]||id);
    setText('chapter-record',(words.length?'已通关 · '+words.join('、'):'首胜奖励 · 雷电书页')+(progress.towerSealUnlocked?'　已收藏 · 钟楼印记':'')+
      (experiments.length?'　已完成实验 · '+experiments.join('、'):''));
  }
}
function selectChapter(n) {
  if(!campaign || state.started || (practice?n!==practiceChapter:n>chapterJournal.view().unlockedChapter))return;
  if(n===chapter)return;
  chapter=n;starter=startingStaff(n);
  run=makeBattle();
  chapterArt.setChapter(chapter);
  renderStarter();
}
if(campaign)$('chapter-list').addEventListener('click',event=>{
  const button=event.target.closest('[data-chapter]');
  if(button&&!button.disabled)selectChapter(Number(button.dataset.chapter));
});
function hasMirrorOpening() { return mirrorRoute && state.runId===0 && starter==='ice'; }
function renderStarter() {
  const view=journal.view();
  const staffs=availableStaffs(view);
  if(!staffs.includes(starter))starter=staffs[0];
  if(campaign)renderChapterSelection();
  else setText('entry-copy',hasMirrorOpening()?'第一次升级选镜像并接在冰剑后，第二次升级选镜像二阶。':'习得法术，自由组合，击败花园守卫。');
  const staffButtons=staffs.map(id=>{
    const button=element('button','starter'),label=element('span');
    button.dataset.starter=id;
    button.setAttribute('aria-pressed',String(id===starter));
    const detail=id==='frostMirror'?(run.spellSlots===3?'冰剑 → 镜像 → 雷电':'冰剑 → 镜像'):id==='mirror'?'雷电＋镜像':'起手 · '+SPELLS[id].name;
    label.append(element('strong','',starterNames[id]),element('small','',detail));
    button.append(spellIcon(id==='frostMirror'?'mirror':id),label);
    return button;
  });
  $('starter-list').replaceChildren(...staffButtons);
  if(!practice)recordNotes($('start-research'),view);
}
$('starter-list').addEventListener('click',e=>{
  const item=e.target.closest('[data-starter]');
  if(item && availableStaffs(journal.view()).includes(item.dataset.starter)){starter=item.dataset.starter;renderStarter();}
});
function renderChoices() {
  if(glass?.ui.renderChoices(run))return;
  if(renderFieldRelicChoices?.(run))return;
  const p=run.progress;
  const relic=p.choices[0]?.kind==='relic';
  const study=studyProgress();
  const breakthrough=Boolean(study?.advanced&&!seenStudyBreakthrough);
  if(breakthrough)seenStudyBreakthrough=true;
  $('upgrade-panel').classList.toggle('relic-choice',relic);
  setText('upgrade-level',relic?'双面司钟已击败 · 战斗已暂停':breakthrough?study.champion+'已击败 · 本局突破':'等级 '+p.level+' · 战斗已暂停');
  setText('upgrade-title',relic?'选一件钟楼遗物':breakthrough?'三阶精修已开放':'选一份魔法心得');
  const hint=relic?'两件遗物可带走一件。之后可修第四系，也可继续三阶精修。':run.learningHint();
  if(campaign) {
    if(relic)setHidden('study-spells',true);
    else renderStudySpells('study-spells');
  }
  setText('learning-hint',hint);
  setHidden('learning-hint',!hint);
  const kinds={learn:'习得法术',train:'精修法术',utility:'生存心得',relic:'钟楼遗物'};
  const options=p.choices.map(choice=>{
    const button=element('button','upgrade-option');
    button.dataset.upgrade=choice.id; button.dataset.kind=choice.kind; button.dataset.spell=choice.spellId||'';
    const icon=element('span','option-icon'),content=element('span');
    if(SPELLS[choice.spellId]){
      icon.style.setProperty('--tint',SPELLS[choice.spellId].primaryColor+'24');
      icon.append(spellIcon(choice.spellId));
    } else if(choice.kind==='relic') {
      const mark=document.createElementNS('http://www.w3.org/2000/svg','svg');
      mark.setAttribute('viewBox','0 0 36 40');
      mark.setAttribute('aria-hidden','true');
      icon.classList.add(choice.id);
      mark.innerHTML=choice.id==='prism'?
        '<path d="M4 27 12 9l10 20Z" fill="#50a6a0"/><path d="m15 7 8-5 9 24-10 9-8-9Z" fill="#8b64ac" stroke="#51345f" stroke-width="1.4"/><path d="m15 7 8 13 0 13m0-13 8 5" fill="none" stroke="#eddef5" stroke-width="1.6"/>':
        '<path d="m6 7 23-3-2 5-18 3Z" fill="#ae8554" stroke="#674a32"/><path d="m24 8-6 16" stroke="#63544a" stroke-width="3"/><circle cx="16" cy="29" r="8" fill="#cb994f" stroke="#68493a" stroke-width="1.5"/><path d="m11 27 5-4 5 4-3 5-3 1Z" fill="#58a29a"/>';
      icon.append(mark);
    } else icon.textContent='✧';
    const rank=p.ranks[choice.spellId];
    const kind=campaign&&choice.kind==='train'?'本局精修 · '+rank+'阶 → '+(rank+1)+'阶':kinds[choice.kind];
    content.append(element('small','option-type',kind),element('strong','option-title',choice.title),
      element('span','option-desc',campaign?rankCardText(choice):choice.description));
    button.append(icon,content,element('span','option-arrow','›'));
    return button;
  });
  $('upgrade-list').replaceChildren(...options);
}
$('upgrade-list').addEventListener('click',e=>{
  const button=e.target.closest('[data-upgrade]');
  if(!button || run?.phase!=='upgrade' || performance.now()<state.inputLockUntil)return;
  const choice=run.progress.choices.find(c=>c.id===button.dataset.upgrade);
  if(!choice || !run.chooseUpgrade(choice.id))return;
  glass?.recordPages?.(run);
  state.lastNow=performance.now();
  if(run.phase==='upgrade'){renderChoices();state.inputLockUntil=performance.now()+240;return;}
  gateMenus();
  if(bookPractice && choice.kind==='school-page'){
    notice(SPELLS[choice.spellId].name+'已收入魔法书。可在书中调整两格顺序。',4);
  }
  else if(glass && choice.id.startsWith('school:')){
    notice(spell().chainLabel+' 已装配。点「魔法组合」可交换先后。',4);
  }
  else if(choice.kind==='learn')openWorkshop(choice.spellId);
  else if(choice.kind==='train'&&choice.spellId==='mirror'&&run.progress.ranks.mirror===2) {
    notice(run.spell.counts.mirror?'镜像二阶生效，下一次施放会召出两位分身。':'镜像二阶生效，接入一枚镜像即可召出两位分身。',3.5);
  }
  else if(bookPractice&&choice.kind==='train'){
    if(refinedIce && choice.spellId==='ice' && run.progress.ranks.ice===2)notice('冰剑二阶 · 纯冰双剑会合击锁定的守界精英。',3.2);
    else notice(SPELLS[choice.spellId].name+' · 本局已升至'+run.progress.ranks[choice.spellId]+'阶',2.5);
  }
  else if(campaign&&choice.kind==='train'&&choice.spellId!=='mirror'){
    const rank=run.progress.ranks[choice.spellId], name=SPELLS[choice.spellId].name;
    notice(name+'升到'+rank+'阶。'+(rank>run.spellSlots?'法杖觉醒后可连上第三枚符文。':'魔法组合可连上 '+rank+' 枚'+name+'。'),3.4);
  }
  else notice(choice.title+'已生效');
});
function renderCircuitResult(s,progress) {
  const totals=s.frostCircuit?.totals;
  const canRecommend=bridgePractice||(!practice&&progress.lightningUnlocked);
  resultRecipe=canRecommend?recipeBook.nextBridgeLead(s,bridgePractice?bridgeLead:null):null;
  setHidden('circuit-result',!resultRecipe);
  if(!resultRecipe)return;
  const highlights=[];
  if(totals?.bestShellHits)highlights.push('一次放电击中 '+totals.bestShellHits+' 只');
  if(totals?.bestBlocked)highlights.push('单道冰障拦下 '+totals.bestBlocked+' 只');
  setText('circuit-best',highlights.join(' · ')||(totals?.shellsPlanted?'冰壳已落地，追兵尚未触发':totals?.frostLocks?'雷链末端已结冰，后排尚未撞上':'本次还没有冰雷战果'));
  const next=recipeBook.bridgeRecipes[resultRecipe];
  setText('circuit-next',next.name+' · '+next.hint);
  setText('retry-recipe',(bridgePractice?'换序再试 · ':'记住并重玩 · ')+next.order);
  const saved=progress.frostBookmark===resultRecipe;
  setText('bookmark-recipe',saved?'已记入手记':'只记入手记');
  $('bookmark-recipe').disabled=saved;
  setHidden('bookmark-recipe',practice);
}
function renderChapterResult(s,prior,previousView) {
  const info=s.chapterInfo,won=s.phase==='won';
  const progress=practice?prior:chapterJournal.settle(journalId,s);
  renderCircuitResult(s,progress);
  const firstClear=won && !prior.completedChapters.includes(chapter);
  const reward={1:'雷电书页',2:'镜像书页',3:'钟楼印记'}[chapter];
  const found={1:'雷电书页回到了杖上。已获得分岔杖头和发条诱饵，可带进琉璃回廊。',2:'已取得镜像书页与法杖觉醒资格。倒影钟楼已开放。',3:'两声钟终于合拍。钟楼印记已收入你的冒险手记。'};
  const text=bridgePractice?'本次练习不写入正式手记。':practice?'本次独立试玩结束。在正式冒险中可保存'+reward+'。':
    firstClear?found[chapter]:prior.completedChapters.includes(chapter)?'手记已收藏 · '+reward:'击败'+info.bossName+'可永久取得'+reward+'。';
  setText('chapter-reward',text);
  renderAwakening('result',progress);
  renderStudySpells('result-study');
  const previous=emberGoal(previousView), goal=emberGoal(journal.view());
  const showEmber=!practice&&chapter===1&&!previous.done;
  setHidden('result-unlock',!showEmber);
  if(showEmber)setText('result-unlock',goal.done?'永久解锁余烬杖 · 下局可用火球起手。':emberCount(goal)+'，下次从这里继续。');
  const seal=document.querySelector('spell-page-stamp');
  seal.setAttribute('school',{1:'lightning',2:'mirror',3:'clock'}[chapter]);
  seal.hidden=!won || practice;
  const experiment=info.experiment;
  setText('result-experiment',(experiment.done?'实验完成':'本局实验')+' · '+experiment.label+'　'+experiment.current+'/'+experiment.target);
  setHidden('result-experiment',windPractice||bossPractice||bridgePractice);
  setHidden('equipment-result',!s.lure?.enabled);
  if(s.lure?.enabled) {
    const discharge=s.staffTip==='fork'?'分岔放电 '+s.equipmentFork.splitCasts+' 次':'原装杖头';
    const lure=s.lure.deployed?'发条蛙引开 '+s.lure.attractedCount+' 只怪':'诱饵未用';
    setText('equipment-result',discharge+' · '+lure);
  }
  setHidden('result-notes',practice);
  $('result-notes').open=false;
  const forward=won&&!practice&&chapter<progress.unlockedChapter;
  setHidden('next-chapter',!forward);
  setText('next-chapter',chapter===1?'带雷电进第二关　↗':'进入倒影钟楼　↗');
  $('restart').className=forward?'secondary':'primary';
  setText('restart',bridgePractice?'用同一咒序再试':bossPractice?'再战'+bossNames[chapter]:windPractice?'重开风系试招':practice?'再次试玩'+chapterTitles[chapter]:won&&chapter===2?'带镜像重返回廊':'重玩本关');
  equipmentUI.entry({visible:forward,afterVictory:forward,tip:progress.staffTip,practice:equipmentPractice});
  setText('change-starter',bridgePractice?'返回选择咒序':equipmentPractice?'返回选择杖头':practice?'前往正式冒险':'返回章节选择');
}
function finishRun() {
  if(lastSettlement===journalId)return;
  lastSettlement=journalId;
  const snap=run.snapshot(),previousView=journal.view(),prior=chapterJournal?.view();
  if(!practice){
    const view=journal.settle(journalId,snap,run.phase);
    recordNotes($('result-research'),view,previousView);
  }
  if(campaign && !glass)renderChapterResult(snap,prior,previousView);
  const won=run.phase==='won',retired=run.phase==='retired';
  if(retired){
    // Retirement can be pressed while a pair is frozen under the pause menu.
    mirrorEchoes.update(snap,0,state.visualTime);
    combat.reset(state.runId);
  }
  setText('result-kicker',campaign?(bossPractice?'首领练习':practice?'独立试玩':chapterNumber(chapter))+' · '+chapterTitles[chapter]:'万色魔法园 · '+starterNames[starter]);
  setText('result-title',bridgePractice&&won?'桥头守住了':won?(snap.chapterInfo?.bossName||'花园守卫')+'已击败':retired?'本次探索已结算':'小法师倒下了');
  const deathCauses = {
    'elite-stomp':'倒在守卫的重击下',
    'corridor-charge':'被棱角晶羊的冲锋击中',
    'corridor-ray':run.elite.spawned?'被蛾后的光轨击中':'被水闸机关的折光击中',
    'bell-wave':'被扩散的钟波击中',
    'caster-bolt':'被远程射手的飞弹击中',
    'ward-resonance':'被守界铜铃的回震击中',
    'ward-rush':'被守界精英的冲锋击中',
    'ward-pulse':'被守界精英的震地击中',
    'ward-seed-burst':'被孢刺击中',
    'garden-root-bloom':'被破土的棘根击中',
    'garden-root-sweep':'被守卫的根臂扫中',
  };
  const cause=bridgePractice&&won?'两批追兵已清退':won?'首领战胜利':retired?'主动收杖':deathCauses[run.result?.cause]||'被近身的怪物击倒';
  const expedition=bossPractice?null:snap.chapterInfo?.exploration;
  setText('result-route',cause+(expedition?' · '+explorationUI.summary(expedition):'')+' · 收杖时装备'+spellName(spell()));
  if(glass)glass.result(snap,cause);
  setText('result-level',String(run.progress.level));
  setText('result-kills',String(run.stats.kills));setText('result-time',clock(run.time));
  state.paused=false;state.composing=false;
  state.inputLockUntil=performance.now()+330;
}
function gateMenus() {
  const phase=state.started?run.phase:'start';
  if(phase!==state.lastPhase) {
    clearInput();
    if(phase==='upgrade'){renderChoices();state.inputLockUntil=performance.now()+240;}
    if(ended(phase)){feedback.reset();finishRun();}
    state.lastPhase=phase;
  }
  const playing=phase==='play';
  feedback.setVisible(playing&&!state.paused&&!state.composing);
  hud.hidden=!state.started;
  hud.inert=!playing||state.paused;
  controls.hidden=!playing||state.paused;
  setHidden('start-panel',!state.ready||state.started);
  setHidden('pause-panel',!playing||!state.paused||state.composing);
  setHidden('upgrade-panel',phase!=='upgrade');
  setHidden('workshop',!state.composing);
  setHidden('result-panel',!ended(phase));
  $('pause').disabled=!playing||state.composing;
  updateLureButton();
  if(campaign && (!playing || state.paused))setHidden('explore-feedback',true);
}
function setPaused(value) {
  if(!state.started||run.phase!=='play'||state.composing)return;
  state.paused=value;clearInput();state.lastNow=performance.now();
  setText('pause-route',glass?glass.loadout(run.snapshot()):spell().chainLabel);
  if(campaign && value) {
    const snap=run.snapshot(), info=snap.chapterInfo, expedition=bossPractice?null:info.exploration;
    explorationUI.pause(orderShowcase?null:expedition,snap.player,snap.grimoireEncounter);
    setText('pause-objective',orderShowcase?'清退两侧孢手，随后沿罗盘走进石径。可在魔法书中换序。':expedition?explorationUI.objective(expedition):bridgePractice?'守住两批桥头追兵。结算后可换另一种顺序迎战同一批怪。':bossPractice?bossHints[chapter]:windPractice?'搭配练习 · 可随时换元素或对调顺序。':
      info.objective+'。'+run.learningHint()+'  选做实验 · '+info.experiment.label+'（'+info.experiment.current+'/'+info.experiment.target+'）。');
  }
  gateMenus();
}
function makeBattle(seed=(Math.random()*0x100000000)>>>0) {
  if(glass)return glass.makeBattle({obstacles:BATTLE_OBSTACLES});
  if(!campaign)return new TrialBattle({seed,starter,obstacles:BATTLE_OBSTACLES});
  const progress=chapterJournal.view(), comboAwakened=progress.comboAwakened;
  const loadout={obstacles:BATTLE_OBSTACLES,comboAwakened};
  if(wardPractice)return campaignRuns.createWardPractice({...loadout,chapter:wardChapter,seed});
  if(bridgePractice)return campaignRuns.createBridgePractice({...loadout,lead:bridgeLead});
  if(bossPractice)return makeBossPractice({...loadout,chapter:bossChapter});
  if(windPractice)return new PracticeBattle({...loadout,
    opening:openingWindFirst?['wind',openingPartner]:[openingPartner,'wind']});
  if(equipmentPractice)return new campaignRuns.EquipmentPractice({...loadout,staffTip:practiceTip});
  return campaignRuns.createCampaignBattle({...loadout,seed,chapter,starter:starter==='mirror'?'lightning':starter,
    staffTip:progress.staffTip,lightningUnlocked:progress.lightningUnlocked,mirrorUnlocked:progress.mirrorUnlocked,
    startWithMirror:starter==='mirror'},progress.equipmentUnlocked);
}
function canUseLure() {
  return state.started && !state.paused && !state.composing && run.phase==='play' &&
    performance.now()>=state.inputLockUntil;
}
function updateLureButton() {
  if(!equipmentUI)return;
  const lure=run.clockworkLure;
  equipmentUI.battle({enabled:state.started&&Boolean(lure?.enabled),canAct:canUseLure(),
    charges:lure?.charges??0,active:Boolean(lure?.active)});
}
function deployLure() {
  if(!canUseLure() || !run.deployLure?.())return;
  void audio.unlock();
  updateLureButton();
}
function changeTip(tip) {
  if(state.started&&!ended(run.phase))return;
  if(equipmentPractice)practiceTip=tip;
  else if(practice||!chapterJournal.equipTip(tip))return;
  if(!state.started)run=makeBattle();
}
function newRun(replayChain) {
  const staffs=availableStaffs(journal.view());
  if(!staffs.includes(starter))starter=staffs[0];
  if(campaign){
    explorationUI.reset();
    document.querySelector('spell-page-stamp').hidden=true;
    chapterArt.setChapter(chapter);
  }
  const seed=hasMirrorOpening()?mirrorOpeningSeed:undefined;
  clearInput();
  lastDrawnPhase=null;
  Object.assign(state,{runId:state.runId+1,started:true,paused:false,composing:false,returnToPause:false,
    visualTime:0,lastPhase:'new',lastNow:performance.now()});
  rayHintStage=0;thirdBellHintShown=false;
  seenStudyBreakthrough=false;
  renderedEventId=animatedEventId=0;hurtStart=-99;noticeUntil=calloutUntil=0;
  journalId=createTrialId();run=makeBattle(seed);draft=[];
  if(replayChain?.length)run.setSpellChain(replayChain);
  glass?.outcome?.begin(run);
  audio.reset(state.runId);combat.reset();mirrorEchoes?.reset();equipmentArt?.reset();feedback.reset();
  glass?.ui.reset();glassArt?.reset();iceSwordArt?.reset();
  toWorld(run.player.x,run.player.y,HERO_FOOT_Y,actor.position);state.heading=Math.atan2(DOWN.x,DOWN.z);
  actor.rotation.y=state.heading;actor.updateMatrixWorld(true);animator.reset();
  lastMotion=animator.update(0,{moving:false,speed:0,heading:state.heading});
  followBattleCamera(camera,cameraTarget,run.player,0,true);
  state.inputLockUntil=performance.now()+140;
  if(windPractice)syncWindControls();
  const wardHint = '跟随罗盘迎战守界精英。暂停地图可改选结界或追踪遗物。';
  gateMenus();notice(bookPractice?glass.openingHint(run):glass?'沿罗盘寻找守界精英。霜尖杖会自动迎敌。':bridgePractice?recipeBook.bridgeRecipes[bridgeLead].hint:equipmentPractice?'点发条诱饵，再拉开距离，留意追兵转向。':bossPractice?bossHints[chapter]:windPractice?'拖动走位，点「对调顺序」试另一种打法。':campaign?wardHint:'拖动摇杆走位，击败怪物积累经验。',3);
}
function currentPartner() {
  const nodes=run.spellChain;
  return nodes.length===2 && nodes.includes('wind') ? nodes.find(id=>partners.includes(id)) : null;
}
function syncWindControls() {
  const partner=currentPartner();
  for(const button of $('wind-controls').querySelectorAll('[data-wind-partner]'))
    button.setAttribute('aria-pressed',String(button.dataset.windPartner===partner));
  $('wind-swap').disabled=!partner || partner==='mirror';
  setText('wind-swap',partner==='mirror'?'镜像复放':'对调顺序 ⇄');
}
if(windPractice) {
  setHidden('wind-controls',false);
  $('wind-controls').addEventListener('click',event=>{
    const button=event.target.closest('button');
    if(!button || button.disabled || !state.started || state.paused || state.composing || run.phase!=='play')return;
    const partner=button.dataset.windPartner;
    const next=partner ? (run.spellChain[0]==='wind'?['wind',partner]:[partner,'wind']) : [...run.spellChain].reverse();
    if(next.join('|')===run.spellChain.join('|') || !run.setSpellChain(next))return;
    resetSpellEffects();
    syncWindControls();
  });
}
function tile(id) {
  const s=SPELLS[id],node=element('span','spell-tile');
  node.style.setProperty('--spell-color',s.primaryColor);
  node.style.setProperty('--spell-wash',s.primaryColor+'30');
  node.dataset.spell=id;node.append(spellIcon(id),element('span','',s.name));
  return node;
}
let selectedSpell = null;
function slotCapacity() { return run.spellSlots ?? 3; }
function supportsChain(nodes) {
  const used={};
  return nodes.length<=slotCapacity() && nodes.every(id=>(used[id]=(used[id]||0)+1)<=run.maxCopies(id));
}
const chainOrderHint='第一个元素决定主体，其余元素附加效果。镜像放在哪一位都会延迟复放。';
function orderHint() {
  return windReadout && draft.includes('wind') && draft.length > 1
    ? '风放在首位时，接在后面的第一种冰、火或雷决定风形。镜像放在哪一格都会复放。'
    : chainOrderHint;
}
function renderWorkbench() {
  if(campaign) {
    const lead=chapterJournal.view().frostBookmark;
    setHidden('apply-bookmark',!lead||practice);
    if(lead&&!practice){
      const recipe=recipeBook.bridgeRecipes[lead],ready=supportsChain(recipe.nodes);
      $('apply-bookmark').disabled=!ready;
      setText('apply-bookmark',ready?'装上手记配方 · '+recipe.order:'手记配方 · '+recipe.order+'（本局学齐后可装）');
    }
  }
  const capacity=slotCapacity();
  if(campaign) {
    setHidden('chain-capacity',false);
    setText('chain-capacity','已装备 '+draft.length+' / '+capacity+' 格'+(capacity===3?' · 法杖已觉醒':''));
  }
  const owned=SPELL_LIST.filter(s=>run.progress.ranks[s.id]>0);
  $('spell-library').replaceChildren(...owned.map(s=>{
    const b=element('button','library-spell');b.dataset.library=s.id;
    b.setAttribute('aria-label',s.name+'，'+run.progress.ranks[s.id]+'阶');
    b.setAttribute('aria-pressed', String(selectedSpell===s.id));
    b.append(tile(s.id),element('small','library-rank',run.progress.ranks[s.id]+'阶'));
    return b;
  }));
  const carrier=Math.max(0,draft.findIndex(id=>id!=='mirror'));
  $('chain-slots').replaceChildren(...Array.from({length:3},(_,i)=>{
    const slot=element('div','chain-slot');
    if(i>=capacity) {
      slot.classList.add('slot-locked');slot.dataset.lockedSlot=String(i);
      const ready = campaign && chapterJournal.view().awakeningReady;
      slot.setAttribute('aria-label',ready?'已获觉醒资格。回到正式冒险首页，点觉醒法杖开启第三格。':
        '第三格已锁定。正式第二关首胜可获得觉醒资格，再点觉醒法杖开启。');
      const lock=document.createElementNS('http://www.w3.org/2000/svg','svg');
      lock.setAttribute('viewBox','0 0 24 26');lock.setAttribute('aria-hidden','true');
      lock.innerHTML='<path d="M7 11V8a5 5 0 0 1 10 0v3" fill="none" stroke="currentColor" stroke-width="2"/><rect x="4" y="10" width="16" height="13" rx="3" fill="currentColor"/><path d="m12 14 2 2-2 3-2-3Z" fill="#f1eaf0"/>';
      const label=element('span','chain-role',ready?'已获资格':'二关首胜');
      label.append(document.createElement('br'),document.createTextNode(ready?'回首页觉醒':'觉醒解锁'));
      slot.append(lock,label);
      return slot;
    }
    slot.dataset.slot=String(i);
    if(selectedSpell) {
      slot.classList.add('pick-slot');slot.tabIndex=0;
      slot.setAttribute('aria-label','用'+SPELLS[selectedSpell].name+'替换第'+(i+1)+'格');
    }
    if(draft[i]) {
      const remove=element('button','slot-remove','×');remove.dataset.remove=String(i);
      remove.setAttribute('aria-label','移除'+SPELLS[draft[i]].name);
      slot.append(tile(draft[i]),remove);
    }else slot.append(element('span','slot-empty','＋'));
    slot.append(element('span','chain-role',draft[i]==='mirror'?'复咒分身':i===carrier?'主体法术':'连接法术'));
    return slot;
  }));
  const c=supportsChain(draft)?compileSpellChain(draft):null;
  $('apply-chain').disabled=!c||!supportsChain(draft);
  $('rotate-chain').disabled=draft.length<2;$('split-chain').disabled=draft.length<2;
  setText('preview-chain',c?.chainLabel||'连接位为空');
  setText('preview-name',c?spellName(c):'选一道起手法术');
  const describe=windReadout?.describeWindSpell || describeTrialSpell;
  const readout=c?describe(run,c):null;
  setText('preview-description',readout?.description||'点上方的法术，放入第一个连接位。');
  setText('preview-numbers',readout?.numbers||'');
  if(campaign) {
    const changed = c && draft.some(id => id!==draft[0]);
    setHidden('order-comparison', !changed);
    if(changed) {
      const alternate = compileSpellChain([...draft.slice(1), draft[0]]);
      const other = describe(run,alternate);
      setText('alternate-name', alternate.chainLabel + ' · ' + spellName(alternate));
      setText('alternate-description', other.description);
      setText('alternate-numbers', other.numbers);
    }
  }
  glass?.ui.workshop(run,draft);
  $('preview-colors').replaceChildren(...draft.map(id=>{const swatch=element('i');swatch.style.setProperty('--swatch',SPELLS[id].primaryColor);return swatch;}));
}
function openWorkshop(learnedId=null) {
  if(!state.started||run.phase!=='play'||state.composing)return;
  state.returnToPause=state.paused;state.paused=true;state.composing=true;clearInput();
  draft=[...run.spellChain];
  glass?.ui.beginWorkshop?.(run);
  const full=draft.length===slotCapacity();
  selectedSpell=full?learnedId:null;
  if(learnedId && !full)draft.push(learnedId);
  const hint=learnedId&&full?'已习得'+SPELLS[learnedId].name+'。点一格替换，或保留现有组合。':
    learnedId?'已习得'+SPELLS[learnedId].name+'。选好连接顺序，再装到法杖上。':'点法术加入组合。格子满时，再点要替换的一格。';
  setText('workbench-hint',hint);
  if(campaign)$('order-comparison').open=false;
  setText('workbench-foot',orderHint());
  renderWorkbench();gateMenus();
}
function closeWorkshop() {
  if(!state.composing)return;
  clearInput();drag=null;setHidden('spell-drag-ghost',true);
  state.composing=false;state.paused=state.returnToPause;state.lastNow=performance.now();
  state.inputLockUntil=performance.now()+130;gateMenus();
}
function resetSpellEffects() {
  combat.reset();mirrorEchoes?.reset();feedback.reset();audio.reset(state.runId);
}
function applyChain() {
  if(!state.composing||!supportsChain(draft))return;
  if(bookPractice){
    if(draft.join('|')!==run.spellChain.join('|') && !run.setSpellChain(draft))return;
    glass.ui.applyWorkshop(run);
  } else {
    if(!run.setSpellChain(draft))return;
    resetSpellEffects();
  }
  state.returnToPause=false;
  if(windPractice)syncWindControls();
  closeWorkshop();notice('已装配 · '+(bookPractice?glass.loadout(run.snapshot()):spellName(spell())),2);
}
function acceptDraft(next) {
  if(supportsChain(next)){draft=next;selectedSpell=null;setText('workbench-foot',orderHint());}
  else setText('workbench-foot','已达到本局可接入次数，请调整连接顺序或选择另一道法术。');
  renderWorkbench();
}
function addAt(id,slot) {
  if(slot>=slotCapacity())return;
  const next=[...draft];next[Math.min(slot,draft.length)]=id;acceptDraft(next);
}
function chooseFromLibrary(id) {
  if(draft.length<slotCapacity()){addAt(id,draft.length);return;}
  selectedSpell=selectedSpell===id?null:id;
  setText('workbench-foot',selectedSpell?'已选'+SPELLS[id].name+'，点连接位替换。':orderHint());
  renderWorkbench();
}
const workbench=$('workshop');
workbench.addEventListener('pointerdown',e=>{
  if(!state.composing||e.button!==0 || drag)return;
  const remove=e.target.closest('[data-remove]');
  if(remove)return;
  const library=e.target.closest('[data-library]'),slot=e.target.closest('[data-slot]');
  const index=slot?Number(slot.dataset.slot):null;
  if(!library&&(!slot||!draft[index]))return;
  e.preventDefault();drag={id:library?.dataset.library||draft[index],from:library?null:index,pointer:e.pointerId,x:e.clientX,y:e.clientY,moved:false};
  try{workbench.setPointerCapture(e.pointerId);}catch{}
});
workbench.addEventListener('pointermove',e=>{
  if(!drag||e.pointerId!==drag.pointer)return;
  if(Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>8)drag.moved=true;
  if(!drag.moved)return;
  const ghost=$('spell-drag-ghost');
  if(ghost.hidden){ghost.replaceChildren(tile(drag.id));ghost.hidden=false;}
  ghost.style.left=e.clientX+'px';ghost.style.top=e.clientY+'px';
  const target=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-slot]');
  for(const slot of $('chain-slots').children)slot.classList.toggle('drop-target',slot===target);
});
function finishDrag(e,cancel=false) {
  if(!drag||e.pointerId!==drag.pointer)return;
  const d=drag;drag=null;setHidden('spell-drag-ghost',true);
  if(workbench.hasPointerCapture(e.pointerId))workbench.releasePointerCapture(e.pointerId);
  if(cancel){renderWorkbench();return;}
  if(!d.moved){if(d.from===null)chooseFromLibrary(d.id);else if(selectedSpell)addAt(selectedSpell,d.from);return;}
  const under=document.elementFromPoint(e.clientX,e.clientY);
  if(under?.closest('[data-locked-slot]')){renderWorkbench();return;}
  const target=under?.closest('[data-slot]');
  if(d.from===null){if(target)addAt(d.id,Number(target.dataset.slot));else renderWorkbench();return;}
  const next=[...draft],index=target?Number(target.dataset.slot):-1;
  if(index<0||index>=next.length){next.splice(d.from,1);if(target)next.push(d.id);}
  else [next[d.from],next[index]]=[next[index],next[d.from]];
  acceptDraft(next);
}
workbench.addEventListener('pointerup',e=>finishDrag(e));
workbench.addEventListener('pointercancel',e=>finishDrag(e,true));
workbench.addEventListener('click',e=>{
  const remove=e.target.closest('[data-remove]');
  if(remove){const next=[...draft];next.splice(Number(remove.dataset.remove),1);acceptDraft(next);return;}
  const lib=e.target.closest('[data-library]');
  if(lib&&e.detail===0)chooseFromLibrary(lib.dataset.library);
});
workbench.addEventListener('keydown',e=>{
  const slot=e.target.closest('[data-slot]');
  if(selectedSpell && slot===e.target && (e.key==='Enter'||e.key===' ')){
    e.preventDefault();addAt(selectedSpell,Number(slot.dataset.slot));
  }
});
onPress('start',()=>{if(state.ready&&!state.started)newRun();});
onPress('combo',()=>openWorkshop());onPress('workshop-close',closeWorkshop);onPress('apply-chain',applyChain);
onPress('rotate-chain',()=>{if(draft.length>1)acceptDraft([...draft.slice(1),draft[0]]);});
onPress('split-chain',()=>acceptDraft(draft.slice(0,1)));
onPress('pause',()=>setPaused(true));onPress('resume',()=>setPaused(false));onPress('pause-compose',()=>openWorkshop());
if(campaign)onPress('counter-flask',()=>{
  if(canUseLure() && run.releaseFlask?.()) setHidden('counter-flask',true);
});
if(campaign)onPress('summon-queen',()=>{
  if(!state.started || state.paused || state.composing || run.phase!=='play')return;
  const summoned = run.summonBoss?.();
  if(summoned)setHidden('summon-queen',true);
});
onPress('retire',()=>{if(state.paused&&!state.composing&&run.retire()){state.paused=false;gateMenus();}});
onPress('restart',()=>{
  if(!ended(run.phase))return;
  if(campaign&&!practice&&chapter===2&&run.phase==='won'&&chapterJournal.view().mirrorUnlocked)starter='mirror';
  newRun(glass?.outcome?.nextChain());
});
if(campaign){
  for (const place of ['entry','result']) onPress('awaken-'+place,()=>{
    if (practice || !state.ready || (place==='entry' ? state.started : chapter!==2 || run.phase!=='won')) return;
    chapterJournal.awakenStaff();
    const progress=chapterJournal.view();
    if (place==='entry' && progress.comboAwakened) {
      run=makeBattle();
      renderStarter();
    }
    renderAwakening(place,progress,progress.comboAwakened);
  });
  $('bridge-loadout').addEventListener('click',e=>{
    const button=e.target.closest('[data-bridge-lead]');
    if(!bridgePractice||state.started||!button)return;
    bridgeLead=button.dataset.bridgeLead;
    run=makeBattle();
    renderStarter();
  });
  onPress('apply-bookmark',()=>{
    const lead=chapterJournal.view().frostBookmark;
    if(!lead||practice||!state.composing)return;
    const nodes=recipeBook.bridgeRecipes[lead].nodes;
    if(!supportsChain(nodes))return;
    draft=[...nodes];
    applyChain();
  });
  onPress('bookmark-recipe',()=>{
    if(!resultRecipe||practice||!ended(run.phase))return;
    if(chapterJournal.bookmarkRecipe(resultRecipe)){
      setText('bookmark-recipe','已记入手记');
      $('bookmark-recipe').disabled=true;
    }
  });
  onPress('retry-recipe',()=>{
    if(!resultRecipe||!ended(run.phase))return;
    if(bridgePractice)bridgeLead=resultRecipe;
    else if(practice||!chapterJournal.bookmarkRecipe(resultRecipe))return;
    newRun();
    if(!practice)notice('配方已记下。本局学齐冰与雷后，可在「魔法组合」一键装上。',3.3);
  });
}
if(campaign)onPress('next-chapter',()=>{
  if(practice||run.phase!=='won')return;
  const progress=chapterJournal.view();
  if(chapter>=progress.unlockedChapter)return;
  chapter++;starter=startingStaff(chapter);
  newRun();
});
onPress('change-starter',()=>{
  if(!ended(run.phase))return;
  if(glass && !bookPractice){location.assign('chapter-trial.html?v=g1&practice=glass');return;}
  if(practice&&!equipmentPractice&&!bridgePractice&&!bookPractice){location.assign('chapter-trial.html?v=w192');return;}
  state.started=false;state.paused=false;state.composing=false;
  if(bookPractice){glass.outcome?.reset();glass.ui.reset();glassArt.reset();iceSwordArt?.reset();explorationUI.reset();feedback.reset();}
  audio.reset(state.runId);combat.reset();mirrorEchoes?.reset();equipmentArt?.reset();run=makeBattle();
  updateCounterFlaskArt?.reset?.();
  noticeUntil=calloutUntil=0;hurtStart=-99;renderedEventId=animatedEventId=0;
  actor.rotation.y=state.heading=Math.atan2(DOWN.x,DOWN.z);
  toWorld(run.player.x,run.player.y,HERO_FOOT_Y,actor.position);animator.reset();
  followBattleCamera(camera,cameraTarget,run.player,0,true);renderStarter();gateMenus();
});
onPress('sound',()=>{state.sound=!state.sound;audio.setEnabled(state.sound);$('sound').setAttribute('aria-pressed',String(state.sound));setText('sound',state.sound?'音':'静');});
$('retry').onclick=()=>location.reload();
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase();
  if(k==='escape' && state.started && run.phase==='play'){e.preventDefault();if(state.composing)closeWorkshop();else setPaused(!state.paused);return;}
  if(k===' ' && (e.target===document.body||e.target===canvas)){e.preventDefault();if(!e.repeat)openWorkshop();return;}
  if(!state.started||state.paused||run?.phase!=='play'||!['w','a','s','d','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return;
  e.preventDefault();keys.add(k);
});
addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
function backgroundPause(){clearInput();if(!state.composing)setPaused(true);}
addEventListener('blur',backgroundPause);
document.addEventListener('visibilitychange',()=>{if(document.hidden)backgroundPause();});

function resize() {
  const v=window.visualViewport,gap=v?Math.max(0,innerHeight-v.height-v.offsetTop):0;
  document.documentElement.style.setProperty('--visual-bottom',gap+'px');
  if(!renderer||!camera)return;
  renderer.setPixelRatio(state.softwareRendering?.75:Math.min(2,devicePixelRatio||1));
  renderer.setSize(innerWidth,innerHeight,false);
  const ratio=innerWidth/innerHeight;
  state.viewHeight=Math.max(VIEW_HEIGHT,MIN_VIEW_WIDTH/ratio);
  camera.left=-state.viewHeight*ratio/2;camera.right=-camera.left;
  camera.top=state.viewHeight/2;camera.bottom=-camera.top;
  camera.updateProjectionMatrix();renderer.render(scene,camera);
}
addEventListener('resize',resize);
window.visualViewport?.addEventListener('resize',resize);
window.visualViewport?.addEventListener('scroll',resize);
function lights() {
  scene.background=new THREE.Color('#e5e9e4');
  scene.add(new THREE.HemisphereLight('#fff1fa','#9eb5aa',1.8));
  sun=new THREE.DirectionalLight('#fff2d6',3.1);
  sun.castShadow=!state.softwareRendering;sun.shadow.mapSize.set(1024,1024);
  Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.5,far:40});
  sun.shadow.bias=-.0003;sun.shadow.normalBias=.018;scene.add(sun,sun.target);
  const fill=new THREE.DirectionalLight('#d7dcff',.45);
  toWorld(4,1,4,fill.position);scene.add(fill);
}
function footShadows() {
  const stamp=document.createElement('canvas');stamp.width=stamp.height=64;
  const g=stamp.getContext('2d'),shadow=g.createRadialGradient(32,32,2,32,32,32);
  shadow.addColorStop(0,revisedBook?'#292638a8':'#32263d66');shadow.addColorStop(.4,revisedBook?'#33283d55':'#32263d33');shadow.addColorStop(1,'#32263d00');
  g.fillStyle=shadow;g.fillRect(0,0,64,64);
  const texture=new THREE.CanvasTexture(stamp);
  for(const side of ['L','R']){
    const mesh=new THREE.Mesh(new THREE.PlaneGeometry(revisedBook ? .58 : .46,revisedBook ? .42 : .34),new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false}));
    mesh.rotation.x=-Math.PI/2;mesh.scale.setScalar(HERO_VISUAL_SCALE);scene.add(mesh);
    shadows.push({side,mesh,node:model.getObjectByName('foot_'+side)});
  }
}
function updateShadows() {
  for(const shadow of shadows){
    shadow.node.getWorldPosition(modelPoint);
    shadow.mesh.position.set(modelPoint.x,.018,modelPoint.z);
    const sole=lastMotion?.feet?.[shadow.side]?.sole?.[1] || 0;
    shadow.mesh.material.opacity=Math.max(.25,.8-Math.max(0,sole-HERO_FOOT_Y)*2);
  }
}
function advance(dt) {
  state.visualTime+=dt;
  if(state.started) {
    const x=input.x+Number(keys.has('d')||keys.has('arrowright'))-Number(keys.has('a')||keys.has('arrowleft'));
    const y=input.y+Number(keys.has('s')||keys.has('arrowdown'))-Number(keys.has('w')||keys.has('arrowup'));
    run.step(dt,{x,y});
  }
  for(const event of run.events){
    if(event.id<=animatedEventId)continue;
    animatedEventId=event.id;
    if(event.type==='spellWindup'||event.type==='autoWindup')animator.triggerCast();
    if(event.type==='playerHurt')hurtStart=run.elapsedVisualTime-(event.age||0);
  }
  previous.copy(actor.position);toWorld(run.player.x,run.player.y,HERO_FOOT_Y,actor.position);
  const speed=actor.position.distanceTo(previous)/Math.max(dt,.0001);
  const moving=state.started&&run.phase==='play'&&run.player.moving;
  if(moving){
    toWorld(run.player.dirX,run.player.dirY,0,direction);
    state.heading+=angleDelta(state.heading,Math.atan2(direction.x,direction.z))*Math.min(1,dt*12);
  }
  actor.rotation.y=state.heading;
  lastMotion=animator.update(dt,{moving,speed:clamp(speed/BATTLE_RULES.player.speed),heading:state.heading});
  model.getObjectByName('head').rotation.x-=.16;
  if(book){book.rotation.z=-.16+Math.sin(state.visualTime*2.1)*.07;book.position.y=Math.sin(state.visualTime*2.1+.4)*.025;}
  model.updateMatrixWorld(true);updateShadows();
}
function updateHUD(s) {
  setText('hp-value',Math.ceil(s.player.hp)+' / '+s.player.maxHp);
  $('hp-fill').style.width=clamp(s.player.hp/s.player.maxHp)*100+'%';
  setText('level-label','等级 '+s.progress.level);
  setText('xp-value',s.progress.xp+' / '+s.progress.nextXp+' 经验');
  $('xp-fill').style.width=clamp(s.progress.xp/s.progress.nextXp)*100+'%';
  if(campaign){
    setHidden('counter-flask',!(s.flask?.charged && state.started && !state.paused && !state.composing && s.phase==='play'));
    explorationUI.hud(bossPractice?null:s.chapterInfo.exploration,s.player,s.time,state.started&&!state.paused&&!state.composing&&s.phase==='play',s.grimoireEncounter);
    const tower=s.chapterInfo.tower;
    const relic=tower?.relic==='prism'?'　回声棱镜':tower?.relic==='pendulum'?(tower.shield?'　护盾已充能':'　护心钟摆'):'';
    const study=s.chapterInfo.study;
    const location=equipmentPractice?'回廊装备练习':practice?'试玩 · '+chapterTitles[chapter]:chapterTitles[chapter];
    const bridge=s.chapterInfo.bridge;
    setText('chapter-goal',bridgePractice?'冰雷桥头　'+(bridge?.groups?'第 '+bridge.groups+' 批':'守桥准备')+' · 已清退 '+(bridge?.kills||0)+' 只':bossPractice?'首领练习 · '+chapterTitles[chapter]:windPractice?'风系搭配练习':
      location+'　已修 '+study.schools+'/'+study.limit+' 系　'+(study.advanced?'三阶已开':'可升二阶')+relic);
  }
  setText('timer',clock(s.time));setText('wave-label',s.elite.spawned&&!s.elite.defeated?(chapter===2?'蛾后战':chapter===3?'钟王战':'守卫战'):s.progress.waveLabel);
  setText('route-label',s.spell.chainLabel);setText('kill-label','收割 '+s.stats.kills);
  setText('combo-name',spellName(s.spell).replace('分身复咒',s.progress.ranks.mirror>=2?'双分身':'分身'));
  updateLureButton();
  const playing=state.started&&s.phase==='play';
  $('notice').classList.toggle('show',playing&&performance.now()<noticeUntil);
  $('combo-callout').classList.toggle('show',playing&&performance.now()<calloutUntil);
  glass?.ui.hud(s);
  $('hurt-veil').style.opacity=String(Math.max(0,1-(run.elapsedVisualTime-hurtStart)/.3));
  gateMenus();
}
const resolveMirrorStaffTip=(id,target)=>mirrorEchoes.getStaffTip(id,target);
let lastDrawnPhase=null;
function draw(now) {
  requestAnimationFrame(draw);
  const dt=state.lastNow?clamp((now-state.lastNow)/1000,0,.25):0;
  state.lastNow=now;
  if(!state.ready||state.paused||document.hidden)return;
  if(state.started && run.phase!=='play' && lastDrawnPhase===run.phase)return;
  let remaining=dt;
  while(remaining>1e-8 && (!state.started||run.phase==='play')){
    const step=Math.min(remaining,1/60);advance(step);remaining-=step;
  }
  followBattleCamera(camera,cameraTarget,run.player,dt);
  toWorld(run.player.x-3.5,run.player.y-4,8,sun.position);
  toWorld(run.player.x,run.player.y,.6,sun.target.position);sun.target.updateMatrixWorld();
  if(bookPractice && state.started)glass.recordPages(run);
  const s=run.snapshot(),events=s.events.filter(e=>e.id>renderedEventId);
  if(events.length)renderedEventId=events.at(-1).id;
  model.getObjectByName('staffTip').getWorldPosition(tipWorld);
  mirrorEchoes.update(s,dt,state.visualTime);
  if(state.started)feedback.update(s,events,camera);
  combat.update(s,dt,state.visualTime,events,{staffTip:tipWorld,runId:state.runId,configVersion:run.configVersion,getMirrorStaffTip:resolveMirrorStaffTip});
  garden.update(state.visualTime,run.player,{cameraX:cameraTarget.dot(RIGHT),halfWidth:state.viewHeight*innerWidth/innerHeight/2});
  chapterArt?.update(s,state.visualTime);
  equipmentArt?.update(s,state.visualTime,events);
  updateCounterFlaskArt?.(s,state.visualTime,events,state.runId);
  if(events.length)audio.consume(events.map(e=>{
    if(campaign && e.type==='chapterCharge')return {...e,type:'eliteWindup'};
    if(e.type==='bellStrike' && e.ownerId && e.ownerId===s.elite.id)return {...e,sovereign:true};
    return e;
  }));
  for(const e of events){
    if(e.type==='gardenPageFound')notice('拾到备用'+SPELLS[e.spellId].name+'书页。点「魔法组合」可替换一格。',4);
    if(e.type==='casterAim' && s.stats.casterShots === 0)notice('看到瞄准线就横移，也可以用冰剑打断。',2);
    if(e.type==='flaskBurst' && refinedFlask && e.clearedCount>0)
      notice('截碎 '+e.clearedCount+' 枚飞弹',1.25);
    if(e.type==='flaskDrop')notice('射手掉了反咒瓶，靠近拾取。',2);
    if(e.type==='flaskCaught' && s.flask.picked === 1)notice('点「掷反咒瓶」清除身边飞弹，震退小怪。',2.6);
    if(e.type==='chainChanged')callout(spellName(spell()));
    if(e.type==='eliteSpawn') {
      const warning=chapter===3?'失拍钟王现身，留意脚下的下一拍。':chapter===2?'镜翅蛾后展开了翅膀，当心脚下的光轨。':'绕过根臂，留意横扫后的第二次破土。';
      notice(warning,3);
    }
    if(e.type==='bellWarning'&&s.time<15)notice('地上的亮环会向外扩散，注意它要经过的位置。',3);
    if(e.type==='bellWarning' && e.beat===3 && e.relocked && !thirdBellHintShown){
      thirdBellHintShown=true;notice('第三拍换了钟心，留意新亮起的金圈。',2.3);
    }
    if(e.type==='bellBlock')notice('护心钟摆挡下了一击。',1.8);
    if(e.type==='chapterChampion'){
      const focus=e.combatName===s.chapterInfo.study.champion;
      notice(e.combatName+'现身'+(focus?'，靠近它可优先瞄准。':'。'),2.7);
    }
    if(e.type==='wardEngaged'||e.type==='wardBroken'||e.type==='wardSummoned'||e.type==='wardTreasure')explorationUI.picked(e,s.time);
    if(e.type==='bridgeArrival')notice(e.group===1?'桥头来敌，留意铜桥出口。':'第二批上桥，留意后排追兵。',2);
    if(e.type==='chapterSplit')notice('蛾后分出了残影，将它们引近就能连锁。',2.4);
    if(e.type==='corridorRayWarn') {
      const stage=e.originKind==='gate'?(e.staggered?2:1):(e.relocked?5:e.twin?4:3);
      if(stage>rayHintStage) {
        rayHintStage=stage;
        const hint=[null,'水闸折光镜亮起，横移躲开红线。','水闸的两道红线依次击发，躲开第一道后继续走位。',
          '蛾后正在聚光，横移走出箭纹。','两道镜光交叉，留意另一片翅膀的箭纹。','蛾后再次瞄准了。看准新的箭纹，再侧移。'];
        notice(hint[stage],2.5);
      }
    }
    if(e.type==='chapterExperiment'&&!windPractice)notice('实验完成 · '+s.chapterInfo.experiment.label,3);
  }
  if(bookPractice && events.length){
    const text=glass.takeStampNotice?.() || glass.pickupNotice(events,s);
    if(text)notice(text,3.8);
  }
  if(state.started)glass?.outcome?.observe(s,events);
  glassArt?.update(s,events);
  iceSwordArt?.update(s,events,tipWorld,resolveMirrorStaffTip);
  updateHUD(s);
  renderer.render(scene,camera);
  lastDrawnPhase=state.started?s.phase:'start';
  state.renderFrameCounter++;
  if(state.started){
    frames.push({now,renderFrameCounter:state.renderFrameCounter,time:run.time,runId:state.runId,phase:run.phase,
      configVersion:run.configVersion,chain:[...run.spellChain],hp:run.player.hp,kills:run.stats.kills,
      level:run.progress.level,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});
    if(frames.length>2000)frames.shift();
  }
}
function snapshot() {
  const s=run?.snapshot()||{},gl=renderer?.getContext(),ext=gl?.getExtension('WEBGL_debug_renderer_info');
  if (windReadout && s.spell) s.spell.name=spellName(s.spell);
  const p=actor?.getWorldPosition(new THREE.Vector3()),clip=p?.clone().project(camera);
  return {...s,...(campaign?{practice,wardPractice,gardenPractice,explorePractice,windPractice,bossPractice,queenPractice:bossChapter===2,equipmentPractice,bridgePractice,equipmentVisual:equipmentArt?.snapshot(),campaignProgress:chapterJournal?.view(),chapterVisual:chapterArt?.snapshot()}:{}),
    ...(glass?{gardenRuleArt:glassArt?.snapshot()}:{}),
    ...(revisedBook?{orderShowcase,mastery:glass?.mastery?.view(),resultArt:glass?.outcome?.snapshot()}:{}),
    ...(iceSwordArt?{iceSwordArt:iceSwordArt.snapshot()}:{}),
    ...(refinedFlask?{flaskArt:updateCounterFlaskArt?.snapshot?.(),flaskShowcase}:{}),
    ...(glassArt?.wind?{windArt:glassArt.wind.snapshot(),bookLootFX:glassArt.loot.snapshot(),windShowcase}:{}),
    version:stageVersion,ready:state.ready,started:state.started,starter,journal:journal.view(),
    paused:state.paused||s.phase==='upgrade',phase:state.composing?'compose':state.started?s.phase:'start',simulationPhase:s.phase,
    composition:{open:state.composing,draft:[...draft],saved:[...(s.spellChain||[])]},runId:state.runId,
    viewport:[innerWidth,innerHeight],DPR:renderer?.getPixelRatio(),input:{...input},joystick:joystick.snapshot(),
    footCSS:clip?[(clip.x*.5+.5)*innerWidth,(-clip.y*.5+.5)*innerHeight]:null,
    camera:camera?{position:camera.position.toArray(),target:cameraTarget.toArray(),viewHeight:state.viewHeight,fixedAngle:true}:null,
    model:{url:modelURL,loaded:!!model,...modelInfo,visualScale:actor?.scale.x},motion:animator?.snapshot(),
    garden:garden?.snapshot(),combat:combat?.snapshot(),feedback:feedback.snapshot(),mirrorEchoVisual:mirrorEchoes?.snapshot(),audio:audio.snapshot(),
    softwareRendering:state.softwareRendering,quality:{framebuffer:[canvas.width,canvas.height],samples:gl?.getParameter(gl.SAMPLES)},
    renderer:renderer?{calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,
      unmaskedRenderer:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):null}:null,errors:[...errors]};
}
window.__WIZARD_BATTLE={snapshot,frames:()=>[...frames],get audioStream(){return audio.audioStream;},get audioContext(){return audio.audioContext;}};
function fail(message) {
  errors.push(String(message));state.ready=false;clearInput();
  feedback.setVisible(false);
  for(const id of ['workshop','start-panel','pause-panel','upgrade-panel','result-panel'])setHidden(id,true);
  setHidden('loading',false);setText('load-copy','花园暂时没能打开，请重新载入。');setHidden('retry',false);
}
addEventListener('error',e=>fail(e.message));
addEventListener('unhandledrejection',e=>fail(e.reason?.message||e.reason));
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();fail('图形连接中断');});
async function boot() {
  const timer=setTimeout(()=>{setText('load-copy','还在准备花园，可以稍候或重新载入。');setHidden('retry',false);},20000);
  try {
    let createChapterArt,createCombatRenderer,createEquipmentArt,createExplorationUI,createCounterFlaskArt;
    if(campaign){
      const [battle,saves,art,visuals,readout,practiceModule,bossPracticeModule,loadout,gearArt,recipes,expedition,relicUI,flaskArt,glassMode]=await Promise.all([
        import(glassPractice?'./equipment-runs.js?v=g1':'./equipment-runs.js?v=w192'),import('./chapter-journal.js?v=w16'),import(glassPractice?'./tower-art.js?v=g1-coffer':'./tower-art.js?v=w19'),
        import(refinedWind?'./wind-combat-renderer.js?v=g22':refinedIce?'./wind-combat-renderer.js?v=g21':'./wind-combat-renderer.js?v=w17'),import('./wind-readout.js?v=w13'),windPractice?import('./wind-practice.js?v=w192'):null,
        bossPractice?import('./chapter-boss-practice.js?v=w192'):null,import('./equipment-ui.js?v=w12'),import('./equipment-art.js?v=w15a'),import('./bridge-recipes.js?v=w13'),import('./exploration-ui.js?v=g24'),import('./field-relic-ui.js?v=w15'),import(refinedFlask?'./counter-flask-g23.js?v=g23b':'./counter-flask-art.js?v=w17'),
        bookPractice?import('./grimoire-mode.js?v='+(revisedBook?'g24b':bookEdition.toLowerCase().replaceAll('.',''))).then(m=>m.createGrimoireMode({refinedIce,refinedWind,refinedFlask,windShowcase,flaskShowcase,revisedBook,orderShowcase})):
          glassPractice?import('./glass-mode.js?v=g1').then(m=>m.createGlassMode()):null]);
      glass=glassMode;
      renderFieldRelicChoices=relicUI.renderFieldRelicChoices;
      createExplorationUI=expedition.createExplorationUI;
      createCounterFlaskArt=flaskArt.createCounterFlaskArt;
      recipeBook=recipes;
      campaignRuns=battle;
      equipmentUI=loadout.createEquipmentUI({onTipChange:changeTip,onDeploy:deployLure});
      createEquipmentArt=gearArt.createEquipmentArt;
      PracticeBattle=practiceModule?.WindPracticeBattle;
      makeBossPractice=bossPracticeModule?.createBossPractice;
      windReadout=readout;
      createCombatRenderer=visuals.createCombatRenderer;
      chapterJournal=saves.createChapterJournal(glass?null:undefined);
      if (practice) {
        // Freeze the story entitlement on entry. A practice run has no save writer.
        const officialProgress=chapterJournal.view();
        chapterJournal={view:()=>officialProgress};
      }
      createChapterArt=art.createChapterArt;
      if(!practice){chapter=chapterJournal.view().unlockedChapter;starter=startingStaff(chapter);}
    }else ({createCombatRenderer}=await import('./combat-renderer.js?v=w10'));
    renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
    renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
    const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    state.softwareRendering=/SwiftShader|llvmpipe|software/i.test(ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'');
    renderer.shadowMap.enabled=!state.softwareRendering;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    scene=new THREE.Scene();({camera,target:cameraTarget}=createBattleCamera());lights();
    run=makeBattle();
    garden=createGarden({scene,softwareRendering:state.softwareRendering,toWorld,bounds:BATTLE_RULES.bounds,obstacles:BATTLE_OBSTACLES,gardenArt:glass?.gardenArt});
    if(glass)glassArt=glass.createArt({scene,toWorld});
    glass?.outcome?.attachWorld({THREE,scene,camera,renderer,toWorld});
    iceSwordArt=glass?.createIceSwordArt?.({scene,toWorld});
    if(campaign){
      explorationUI=createExplorationUI(BATTLE_RULES.bounds,camera.matrixWorld.elements[9]);
      chapterArt=createChapterArt({scene,toWorld,softwareRendering:state.softwareRendering});
      chapterArt.setChapter(chapter);
      updateCounterFlaskArt=createCounterFlaskArt(scene,toWorld);
      if(refinedFlask)updateCounterFlaskArt.ready.then(loaded=>{
        if(loaded)$('counter-flask').classList.add('engraved-flask');
      });
    }
    combat=createCombatRenderer({scene,toWorld,softwareRendering:state.softwareRendering,iceSwordArt,refinedWind,grimoireWindArt:glassArt?.wind});
    actor=new THREE.Group();actor.scale.setScalar(HERO_VISUAL_SCALE);toWorld(run.player.x,run.player.y,HERO_FOOT_Y,actor.position);
    actor.rotation.y=state.heading;scene.add(actor);followBattleCamera(camera,cameraTarget,run.player,0,true);resize();
    setText('load-copy','正在准备小法师和魔法…');
    const [gltf]=await Promise.all([new GLTFLoader().loadAsync(modelURL),combat.ready]);
    model=gltf.scene;actor.add(model);let meshes=0,triangles=0;
    model.traverse(o=>{
      if(!o.isMesh)return;
      meshes++;triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;
      o.castShadow=o.receiveShadow=true;
      for(const m of(Array.isArray(o.material)?o.material:[o.material]))m.side=THREE.FrontSide;
    });
    modelInfo={meshes,triangles};
    const socket=model.getObjectByName('bookSocket');
    if(socket){book=createHeroBook();socket.add(book);}
    mirrorEchoes=createMirrorEchoes({scene,toWorld,model,visualScale:HERO_VISUAL_SCALE});
    if(createEquipmentArt)equipmentArt=createEquipmentArt({scene,toWorld,staffTip:model.getObjectByName('staffTip')});
    animator=createWizardAnimator(model,{reducedMotion:reduced.matches,maxGroundSpeed:BATTLE_RULES.player.speed});
    animator.setMode('auto');reduced.addEventListener('change',e=>animator.setReducedMotion(e.matches));
    footShadows();lastMotion=animator.update(0,{moving:false,speed:0,heading:state.heading});updateShadows();
    state.ready=true;setHidden('loading',true);state.lastNow=performance.now();renderStarter();gateMenus();
  }catch(e){fail(e.message||String(e));}
  finally{clearTimeout(timer);}
}
boot();requestAnimationFrame(draw);
