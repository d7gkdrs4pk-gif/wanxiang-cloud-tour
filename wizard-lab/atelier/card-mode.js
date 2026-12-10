// Integration for the opt-in ice-staff trial. The formal chapter never loads this module.
import {createCardBattle} from './card-battle.js?v=c1';
import {createCardArt} from './card-art.js?v=c1';
import {createCardUI} from './card-ui.js?v=c1';
import {CARD_TRIAL} from './card-rules.js?v=c1';

const byId=id=>document.getElementById(id);
const adventure='https://wanxiang-cloud-tour.pages.dev/wizard-lab/chapter-trial.html?v=w192';

export function createCardMode({onChoose,control}) {
  const ui=createCardUI({onChoose});
  const title=control?'原版冰剑对照':'冰剑刻印';
  document.title='怪诞小法师 · '+title+' C.1';
  const otherMode='card-trial.html?v=c1'+(control?'':'&control=1');
  const survival=`坚持 ${CARD_TRIAL.duration} 秒`;
  const description=control?`同一片温室，同一批敌人。用霜尖杖原有的两柄追踪冰剑${survival}。`:
    `带霜尖杖在温室${survival}。先选冰剑飞法，再选命中效果，两枚刻印合用到本局结束。`;
  function entry() {
    byId('entry-kicker').textContent='万色温室 · 构筑试验 C.1';
    byId('start-panel').querySelector('h1').textContent=title;
    byId('entry-copy').textContent=description;
    byId('entry-study').textContent=control?'自动双剑 · 同场对照':'移动、引怪，冰剑会自动出手。选牌时战斗暂停。';
    byId('entry-study').hidden=false;
    byId('start').textContent=control?'开始对照局':'带霜尖杖出发';
    for(const id of ['chapter-list','starter-list','start-notes','equipment-unlock','equipment-loadout'])byId(id).hidden=true;
    for(const anchor of byId('start-panel').querySelectorAll('.entry-links a'))anchor.hidden=true;
    const comparison=byId('queen-entry'), normal=byId('normal-entry');
    comparison.hidden=false;comparison.href=otherMode;
    comparison.textContent=control?'试玩冰剑刻印':'同场比较原版冰剑';
    normal.hidden=false;normal.href=adventure;normal.textContent='正式冒险';
    byId('combo').hidden=true;byId('combo-name').hidden=true;byId('pause-compose').hidden=true;
  }
  function result(s) {
    byId('result-kicker').textContent='万色温室 · '+title;
    byId('result-title').textContent=s.cards.completed?`守过了 ${CARD_TRIAL.duration} 秒`:s.phase==='retired'?'已收杖':'小法师倒下了';
    byId('result-route').textContent=control?'原版冰剑 · 双剑追踪':'霜尖杖 · 本局刻印';
    byId('restart').textContent=control?'再试一次原版冰剑':'重选一组刻印';
    byId('change-starter').textContent='返回试验入口';
    for(const id of ['chapter-reward','result-experiment','result-unlock','result-notes','next-chapter','result-study','equipment-result','awakening-result','circuit-result'])byId(id).hidden=true;
  }
  return {
    control, ui, entry, result, createArt:createCardArt,
    makeBattle:obstacles=>createCardBattle({seed:CARD_TRIAL.seed,obstacles,control}),
    goal:`${control?'原版双剑':'冰剑刻印'} · 存活 ${CARD_TRIAL.duration} 秒`,
    objective:survival+(control?'，观察原版双剑的追踪与命中。':'，边走边试你选的冰剑刻印。'),
    home:'card-trial.html?v=c1'+(control?'&control=1':'')
  };
}
