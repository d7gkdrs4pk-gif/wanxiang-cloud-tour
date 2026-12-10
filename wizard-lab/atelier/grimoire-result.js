import {createGrimoireBloom} from './grimoire-bloom.js?v=g24';
import {GLASS_RULE_CARDS} from './glass-rules.js?v=g1';
import {SPELLS} from './spells.js?v=w057a';

const names=id=>SPELLS[id]?.name ?? GLASS_RULE_CARDS[id]?.title ?? id;
const stampNames={pursuit:'逐花印',crossfire:'穿行印'};
const deathAdvice={
  'caster-bolt':'瞄准线定住后横移。手里有反咒瓶时，等弹体飞近再掷。',
  'garden-root-bloom':'看到脚下冒出花苞，就离开花苞的破土圈。',
  'garden-root-sweep':'守卫举起根臂时往侧面走，绕过正面的扫击范围。',
  'ward-seed-burst':'看地上的孢刺标记，走到标记之间的空地。',
  'ward-rush':'对手停步蓄力时横移，让出冲锋直线。',
  'ward-pulse':'地面亮起震地圈时，向圈外走。',
  'ward-resonance':'留意铃鸣时的地面标记，穿过两道预警之间的空隙。',
  'elite-stomp':'看清重击落点，趁守卫蓄力时离开亮圈。',
  contact:'先沿怪群外缘绕行，留出可以转身的空地。',
};
const emptyMastery={earned:[],newInRun:[],progress:{pursuit:0,crossfire:0}};

function nextExperiment(known,previous,mastery,encounter) {
  if(known.includes('wind') && known.includes('fire')){
    // Start with the opposite tactical question when both stamps have the
    // same discovery state; otherwise lead with the missing one.
    const hasPursuit=mastery.earned.includes('pursuit'),hasCross=mastery.earned.includes('crossfire');
    if(!encounter){
      const reverse=previous[0]==='fire'?['wind','fire']:['fire','wind'];
      return {chain:reverse,action:'试 '+reverse.map(names).join(' → '),goal:reverse[0]==='wind'
        ?'把追兵引成一列，转身用火线烧穿。':'让火龙卷追着分散的敌人移动。'};
    }
    if(hasPursuit && hasCross){
      const chain=previous[0]==='fire'?['wind','fire']:['fire','wind'];
      return {chain,action:encounter.cleanClear?'再守两阵':'试无伤守阵',
        goal:encounter.cleanClear?'两枚印已齐。这次换一个起手，再守两阵。':'两枚印已齐。从花庭射手出场到石径清场，试着避开每次伤害。'};
    }
    const testCross=hasPursuit!==hasCross?hasPursuit:previous.join('/')==='fire/wind';
    return testCross
      ? {chain:['wind','fire'],action:'迎战石径纵队',goal:'风在前、火在后，把纵队引到同一股火带上。目标是一次命中三名追兵。'}
      : {chain:['fire','wind'],action:'迎战花庭散阵',goal:'火在前、风在后。把追敌龙卷带向分散的两名射手。'};
  }
  const second=known.find(id=>id!=='ice');
  if(second){
    const chain=previous[0]==='ice'?[second,'ice']:['ice',second];
    const goal=chain.join('/')==='fire/ice'?'让冻结火球在追兵中间炸开。':
      chain.join('/')==='ice/fire'?'让冰剑在怪群中命中，观察爆燃的位置。':
      chain.join('/')==='wind/ice'?'迎着狭路追兵挥出寒锋。':'贴着怪群外缘走，让剑轮擦过追兵。';
    return {chain,action:'试 '+chain.map(names).join(' → '),goal};
  }
  return {chain:['ice'],action:'寻找元素书匣',goal:'从出生点往左下方走，到书匣选一页元素，试出第一组双咒。'};
}

function flaskHighlight(flask,burstCount){
  const pulse=flask?.lastBurst;
  if(!pulse)return null;
  const removed=Number.isFinite(burstCount)?burstCount:(pulse.clearedShots?.length||0);
  const repelled=pulse.repelled?.length||0;
  if(!removed&&!repelled)return null;
  const parts=[];
  if(removed)parts.push('截碎 '+removed+' 枚飞弹');
  if(repelled)parts.push('震退'+(repelled>=12?'至少':'')+' '+repelled+' 只小怪');
  return {score:removed*16+repelled,text:'一瓶'+parts.join('，')+'。'};
}

export function createGrimoireResult() {
  const el=id=>document.getElementById(id),panel=el('result-panel'),sheet=panel.querySelector('.result');
  panel.classList.add('g24-result');
  function part(tag,id,content=''){
    const n=document.createElement(tag);n.id=id;n.textContent=content;return n;
  }
  const imprint=part('span','g24-stamp');
  const header=el('result-title').parentElement;header.append(imprint);
  const records=part('dl','g24-records'),lines=[];
  for (const [id,label] of [['g24-pages','本局新收'],['g24-highlight','战斗手记'],['g24-next','下局实验']]) {
    const group=document.createElement('div'),term=document.createElement('dt'),value=part('dd',id);
    term.textContent=label;group.append(term,value);records.append(group);lines.push([group,value]);
  }
  el('restart').before(records);
  const skip=part('button','g24-bloom-skip','跳过开花');skip.type='button';skip.hidden=true;panel.append(skip);
  let world=null,starting=new Set(),bestFlask,lastFall,lastHitChain,report=null,bloom=null;
  let raf=0,played=0,anchor=null;
  function endBloom() {
    cancelAnimationFrame(raf);raf=0;
    skip.hidden=true;panel.classList.remove('g24-blooming');sheet.inert=false;
    if(skip===document.activeElement)el('restart').focus({preventScroll:true});
  }
  function reset() {
    endBloom();bloom?.remove();bloom=null;anchor=null;played=0;
    bestFlask=null;lastFall=null;lastHitChain=null;report=null;starting=new Set();
  }
  skip.addEventListener('click',endBloom);
  panel.addEventListener('keydown',e=>{
    if(e.key==='Escape' && !skip.hidden){e.preventDefault();endBloom();}
  });
  function begin(run) {
    reset();
    starting=new Set([...run.ownedSpells,...run.bookRules]);
  }
  function observe(s,events) {
    for(const e of events){
      if(e.type==='flaskBurst'){
        const found=flaskHighlight(s.flask,e.clearedCount);
        if(found && (!bestFlask || found.score>bestFlask.score))bestFlask=found;
      }
      if(e.type==='enemyHurt' && e.damage>0 && e.chain?.length)lastHitChain=e.chain;
      if(e.type==='enemyDead'){
        lastFall={x:e.x,y:e.y};
        if(e.chain?.length)lastHitChain=e.chain;
      }
    }
  }
  function reveal(s,colors) {
    if(!world)return;
    bloom=createGrimoireBloom(world,s,colors,lastFall);anchor=bloom.anchor;played++;
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){bloom.draw(1);return;}
    panel.classList.add('g24-blooming');sheet.inert=true;skip.hidden=false;
    const start=performance.now(),duration=1220;
    function animate(now) {
      const t=Math.min(1,(now-start)/duration);
      bloom.draw(t);
      if(t<1)raf=requestAnimationFrame(animate);
      else endBloom();
    }
    raf=requestAnimationFrame(animate);
  }
  function show(s,mastery=emptyMastery,cause='') {
    if(report)return;
    const won=s.phase==='won',lost=s.phase==='lost',quick=s.grimoireEncounter?.showcase;
    const known=s.grimoire.knownSpells,colors=lastHitChain??s.spellChain,school=colors[0];
    const pages=[...known,...s.grimoire.knownRules].filter(id=>!starting.has(id));
    const awards=mastery.newInRun.map(id=>stampNames[id]).filter(Boolean);
    const encounter=s.grimoireEncounter;
    const next=nextExperiment(known,s.spellChain,mastery,encounter);
    let highlight=bestFlask?.text || '';
    if(!highlight && encounter?.cleanClear && !awards.length)highlight='从花庭开战到石径清场，全程无伤。';
    if(!highlight && encounter?.streamBest>=2)highlight='一股火带命中 '+encounter.streamBest+' 名石径追兵。';
    if(!highlight && mastery.progress?.pursuit>0)highlight='追敌龙卷击中花庭的 '+mastery.progress.pursuit+' 名射手。';
    if(!highlight && s.gardenTrial?.counters?.procs)highlight='双咒技法在本局触发 '+s.gardenTrial.counters.procs+' 次。';
    const broken=s.chapterInfo?.exploration?.destroyed || 0;
    if(!highlight && broken)highlight='破除了 '+broken+' 座守界结界。';
    if(!highlight && s.stats.casterInterrupts)highlight='打断后排射手 '+s.stats.casterInterrupts+' 次。';
    const received=[...pages.map(names),...awards];
    const title=won?(quick?'花庭与石径已守住':'花园守卫已击败'):lost?'小法师倒下了':'小法师收起法杖';
    const route=lost?(cause||'小法师受到致命一击')+'。'+(deathAdvice[s.result?.cause]||deathAdvice.contact):
      (won?'收杖咒序　':'主动收杖　')+s.spellChain.map(names).join(' → ');
    el('result-kicker').textContent=quick?'万色温室 · 咒序试炼':'第一关 · 万色温室';
    el('result-title').textContent=title;el('result-route').textContent=route;
    el('result-experiment').hidden=true;
    imprint.textContent=won?(quick?'守阵':'通关'):awards.length?'获印':'';
    imprint.hidden=!imprint.textContent;
    for(const [i,text] of [received.join(' · '),highlight,next.goal].entries()){
      const [line,value]=lines[i];line.hidden=!text;value.textContent=text;
    }
    el('restart').textContent='再开一局 · '+next.action;
    el('change-starter').textContent='返回温室入口';
    panel.dataset.outcome=s.phase;panel.dataset.school=school;
    report={phase:s.phase,cause:s.result?.cause||null,title,pages,awards,highlight,school,next};
    if(won)reveal(s,colors);
  }
  return {begin,observe,show,reset,attachWorld(scope){world=scope;},
    nextChain:()=>[...(report?.next.chain||[])],
    snapshot:()=>({report,bloomPlayed:played,blooming:!skip.hidden,bloomAnchor:anchor})};
}
