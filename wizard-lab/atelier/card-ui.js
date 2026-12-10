import { CARD_RULES } from './card-rules.js?v=c1';

const art = {
  pierce: { night:'#14394d', pool:'#337491', edge:'#9bdedb', ice:'#72d5e0', facet:'#397c9f', light:'#f1fff4' },
  fan:    { night:'#154239', pool:'#43846b', edge:'#c4df9c', ice:'#99dfba', facet:'#428885', light:'#ffffd8' },
  return: { night:'#393052', pool:'#855d8f', edge:'#ddbed6', ice:'#c9b5ed', facet:'#756bb1', light:'#fff3e1' },
  linger: { night:'#153d4b', pool:'#4c8383', edge:'#b2e5ce', ice:'#99ded9', facet:'#498ca8', light:'#f5ffe4' },
  split:  { night:'#422b48', pool:'#9b5c7c', edge:'#ecbac0', ice:'#efa5c8', facet:'#976c9a', light:'#fff0d6' },
  focus:  { night:'#44374c', pool:'#8a6c68', edge:'#f6d59f', ice:'#efd6a3', facet:'#a57a84', light:'#fffbe1' }
};

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
}

// Paint the six illustrations once. The bright ridges and the cutout around
// each trajectory are sized for a phone, including when two lines of copy wrap.
function paintCard(canvas, id) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const ink = art[id], scale = Math.min(2, Math.max(1, window.devicePixelRatio || 1));
  canvas.width = 100 * scale; canvas.height = 100 * scale;
  ctx.scale(scale,scale);
  const glow = ctx.createRadialGradient(56,45,3,50,50,68);
  glow.addColorStop(0,ink.pool); glow.addColorStop(1,ink.night);
  ctx.fillStyle = glow; ctx.fillRect(0,0,100,100);
  ctx.lineCap = 'round'; ctx.lineJoin = 'round';

  function line(path, color, width=1) {
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(new Path2D(path));
  }
  function fill(path, color) {
    ctx.fillStyle = color; ctx.fill(new Path2D(path));
  }
  function star(x,y,s) {
    ctx.save(); ctx.translate(x,y); ctx.scale(s,s);
    fill('M0 -5 Q.7 -.7 4 0 Q.7 .7 0 5 Q-.7 .7 -4 0 Q-.7 -.7 0 -5Z',ink.light);
    ctx.restore();
  }
  function blade(x,y,len,width,angle) {
    ctx.save(); ctx.translate(x,y); ctx.rotate(angle*Math.PI/180);
    ctx.scale(width/10,len/52);
    fill('M0 -26 7 16 0 25 -6 17Z',ink.facet);
    fill('M0 -26 1 13 0 25 -6 17Z',ink.ice);
    fill('M0 -26 1 13 7 16Z',ink.light);
    line('M-7 19 Q0 17 8 15',ink.light,1.8);
    line('M1 21 1.7 29',ink.edge,2.8);
    ctx.restore();
  }
  ctx.globalAlpha = .23;
  line('M8 91 H23 M9 88 H17 M78 9 H92 M84 12 H91',ink.edge,.8);
  for (const [x,y] of [[11,56],[29,13],[81,30],[69,85],[24,81],[92,70]]) {
    ctx.fillStyle = ink.light; ctx.fillRect(x,y,1.2,1.2);
  }
  ctx.globalAlpha = 1;
  if (id === 'pierce') {
    ctx.save(); ctx.translate(50,50); ctx.rotate(.67);
    line('M-9 42 V17 M-5 45 V2 M8 33 V-3',ink.edge,1);
    for (const y of [21,2,-16]) {
      ctx.beginPath(); ctx.ellipse(0,y,17,5,0,0,Math.PI*2);
      ctx.strokeStyle=ink.edge; ctx.lineWidth=1.2; ctx.stroke();
    }
    ctx.restore();
    blade(54,43,55,9,38); star(76,17,.85);
  } else if (id === 'fan') {
    line('M18 54 Q47 18 80 48 M22 57 Q51 26 76 49',ink.edge,.9);
    line('M50 79 25 53 M50 79 V33 M50 79 76 51',ink.edge,1);
    blade(29,48,41,7,-39); blade(50,38,46,8,0); blade(72,48,41,7,39);
    star(51,79,.9);
  } else if (id === 'return') {
    line('M29 76 C6 63 14 26 49 22 C80 18 91 43 76 63 C68 75 47 79 37 66',ink.edge,2.2);
    line('M23 72 C9 50 29 25 49 26 M79 45 C82 60 68 71 56 72',ink.ice,.8);
    fill('M37 60 36 70 46 67Z',ink.edge); blade(62,25,39,7,103);
    blade(32,57,25,5,-37); star(22,36,.7);
  } else if (id === 'linger') {
    for (const [radius,opacity] of [[37,.35],[26,.6],[14,.84]]) {
      ctx.globalAlpha=opacity; ctx.beginPath(); ctx.ellipse(49,66,radius,radius*.34,-.12,0,Math.PI*2);
      ctx.strokeStyle=ink.edge; ctx.lineWidth=1.5; ctx.stroke();
    }
    ctx.globalAlpha=1;
    line('M19 70 40 68 48 62 59 62 80 55 M28 56 45 62 61 77',ink.edge,1.1);
    blade(49,40,40,7,166); blade(29,61,15,4,-26); blade(64,55,23,5,24); star(51,61,.9);
  } else if (id === 'split') {
    line('M19 80 45 57 Q54 34 65 18 M45 57 Q65 52 86 41',ink.edge,1.7);
    blade(28,72,35,8,43); blade(58,32,31,6,30); blade(72,47,32,6,68);
    line('M34 51 29 47 M47 69 47 75 M52 62 58 65 M36 41 33 36',ink.ice,1);
    star(44,54,1.45);
  } else if (id === 'focus') {
    line('M19 47 Q19 22 48 17 M29 30 22 41 M69 78 Q87 68 88 48',ink.edge,1.5);
    for (const [x,y,r] of [[22,62,67],[48,79,17],[34,35,117]]) {
      ctx.save(); ctx.translate(x,y); ctx.rotate(r*Math.PI/180);
      line('M-3 5 0 0 3 5',ink.edge,1.5); ctx.restore();
    }
    blade(56,46,63,15,34); star(73,20,.9);
  }
}

export function createCardUI({onChoose}) {
  const cover=document.querySelector('#start-panel .sheet-head');
  if (cover) {
    const fan=element('div','card-cover-art');
    fan.setAttribute('aria-hidden','true');
    for (const id of ['return','fan','pierce']) {
      const leaf=element('canvas','card-cover-leaf'); paintCard(leaf,id); fan.append(leaf);
    }
    cover.append(fan);
  }
  const dialog = element('dialog','card-choice');
  dialog.id='card-choice'; dialog.hidden=true;
  dialog.setAttribute('aria-labelledby','card-choice-title');
  dialog.setAttribute('aria-describedby','card-choice-instruction');
  const sheet=element('div','card-folio');
  const head=element('header','card-folio-head');
  const top=element('div','card-folio-top');
  const weapon=element('span','card-folio-weapon','霜尖杖');
  const step=element('span','card-folio-step');
  top.append(weapon,step);
  const title=element('h2','card-folio-title');
  title.id='card-choice-title'; title.tabIndex=-1; title.autofocus=true;
  const instruction=element('p','card-folio-note','战斗已暂停。选一张，带回战场。');
  instruction.id='card-choice-instruction';
  head.append(top,title,instruction);
  const list=element('div','card-offers');
  sheet.append(head,list); dialog.append(sheet); document.body.append(dialog);

  const row=document.querySelector('.run-row'), build=element('span','card-loadout');
  build.id='card-loadout'; build.hidden=true;
  row?.prepend(build);
  const picked=element('div','card-picked');
  picked.id='card-picked'; picked.hidden=true; picked.setAttribute('role','status');
  document.body.append(picked);
  const pauseSummary=element('p','card-build-summary'), resultSummary=element('p','card-build-summary');
  pauseSummary.hidden=resultSummary.hidden=true;
  document.querySelector('#pause-route')?.after(pauseSummary);
  document.querySelector('#result-panel .sheet-head')?.after(resultSummary);
  let selectedKey='', offerKey='', feedbackTimer;
  function closeChoice() {
    if(dialog.open)dialog.close();
    dialog.hidden=true; offerKey='';
  }
  function openChoice(offers, picks) {
    const key=offers.join('/');
    if (key===offerKey) return;
    offerKey=key;
    const previous=CARD_RULES[picks[0]];
    title.textContent=previous?'给「'+previous.name+'」选修饰':'选择冰剑的形态';
    step.textContent=(previous?'2':'1')+' / 2 次选牌';
    const buttons=offers.map(id=>{
      const info=CARD_RULES[id];
      const button=element('button','card-offer');
      button.type='button'; button.dataset.cardId=id;
      const illustration=element('canvas','card-illustration');
      illustration.setAttribute('aria-hidden','true'); paintCard(illustration,id);
      const body=element('span','card-offer-body');
      body.append(element('strong','card-offer-name',info.name),
        element('span','card-offer-desc',info.description),element('span','card-offer-cost',info.tradeoff));
      button.append(illustration,body);
      button.addEventListener('click',()=>{
        if(offerKey===key && onChoose(id))closeChoice();
      });
      return button;
    });
    list.replaceChildren(...buttons);
    dialog.hidden=false;
    if(!dialog.open)dialog.showModal();
    title.focus({preventScroll:true});
  }
  function summary(picks) {
    const names=picks.map(id=>CARD_RULES[id].name);
    const label=names.join(' ＋ ');
    build.textContent=label?'冰剑 · '+label:'';
    build.hidden=!label;
    row?.classList.toggle('card-equipped', Boolean(label));
    for(const node of [pauseSummary,resultSummary]){
      node.hidden=!label; node.textContent=label?'本局冰剑　'+label:'';
    }
  }
  function hideFeedback() {clearTimeout(feedbackTimer);picked.hidden=true;}
  function update(s,{started=true,paused=false,composing=false}={}) {
    const data=s?.cards;
    if (!data || !started) {reset();return;}
    const {picks,offers}=data, key=picks.join('/');
    if(key!==selectedKey) {
      summary(picks);
      if(picks.length && s.phase==='play') {
        picked.textContent=CARD_RULES[picks[picks.length-1]].name+' 已生效';
        picked.hidden=false; clearTimeout(feedbackTimer);
        feedbackTimer=setTimeout(hideFeedback,2000);
      }
      selectedKey=key;
    }
    if(s.phase==='card-choice' && offers.length && !paused && !composing) {
      hideFeedback();openChoice(offers,picks);
    } else if(!dialog.hidden)closeChoice();
    if(paused||composing||!['play','card-choice'].includes(s.phase))hideFeedback();
  }
  function reset() {
    if(!dialog.hidden)closeChoice();
    if(selectedKey){summary([]);selectedKey='';}
    if(!picked.hidden)hideFeedback();
  }
  dialog.addEventListener('cancel',event=>event.preventDefault());
  dialog.addEventListener('keydown',event=>event.stopPropagation());
  dialog.addEventListener('keyup',event=>event.stopPropagation());
  return {update,reset};
}
