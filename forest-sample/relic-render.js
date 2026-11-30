// Original F.2.7 small relic feedback. Simulation alone owns damage and timers.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const TYPES=new Set(['relic-wind','relic-frost','relic-shield','relic-break']);
export function createRelicRenderer(){
 let stamp=null;const seen=new Set(),order=[];
 const stats={version:'F.2.7',cachedCanvases:0,draws:0,shieldFrames:0,events:{wind:0,frost:0,shield:0,break:0},lastEvent:null};
 function prepare(){
  if(stamp||typeof document==='undefined')return;
  stamp=document.createElement('canvas');stamp.width=stamp.height=32;
  const g=stamp.getContext('2d'),r=g.createRadialGradient(16,16,0,16,16,16);
  r.addColorStop(0,'rgba(224,244,194,.65)');r.addColorStop(.35,'rgba(172,218,167,.18)');r.addColorStop(1,'rgba(133,198,159,0)');g.fillStyle=r;g.fillRect(0,0,32,32);stats.cachedCanvases=1;
 }
 function remember(e){const key=e.id;if(seen.has(key))return;seen.add(key);order.push(key);if(order.length>256)seen.delete(order.shift());const type=e.type.slice(6);stats.events[type]++;stats.lastEvent={id:e.id,type:e.type,attackId:e.attackId??null,amount:e.amount??null,bonus:e.bonus??null,gain:e.gain??null,absorbed:e.absorbed??null,remaining:e.remaining??null,footX:e.x,footY:e.y};}
 function drawEffect(g,e,{front=false}={}){
  if(!TYPES.has(e.type))return false;
  if(!front)return true;
  remember(e);stats.draws++;
  const k=clamp((e.t||0)/(e.duration||.4)),a=Math.sin(Math.PI*k)*.9;
  g.save();g.translate(e.x,e.y);
  if(e.type==='relic-wind'){
   g.translate(0,-27);g.rotate(Math.atan2(e.dirY||0,e.dirX||0));
   const head=-.82+1.64*clamp(k/.78),r=54+23*k;
   g.lineCap='round';g.strokeStyle=`rgba(237,222,165,${a})`;g.lineWidth=2.4*(1-k)+.4;
   g.beginPath();g.arc(0,0,r,head-.48,head);g.stroke();
   g.strokeStyle=`rgba(148,197,165,${a*.7})`;g.lineWidth=.9;g.beginPath();g.arc(0,0,r-5,head-.6,head-.04);g.stroke();
   g.fillStyle=`rgba(255,247,207,${a})`;g.beginPath();g.arc(Math.cos(head)*r,Math.sin(head)*r,1.8*(1-k)+.5,0,Math.PI*2);g.fill();
  }else if(e.type==='relic-frost'){
   g.strokeStyle=`rgba(166,223,221,${a*.8})`;g.lineWidth=.9;g.beginPath();g.ellipse(0,-1,13+9*k,4+2*k,0,0,Math.PI*2);g.stroke();
   for(let i=0;i<3;i++){const x=Math.cos(i*2.1+e.attackId)*17,y=-7-11*k+Math.sin(i*2)*3;g.fillStyle=`rgba(204,244,238,${a*(1-i*.15)})`;g.beginPath();g.moveTo(x,y-3);g.lineTo(x+1.7,y);g.lineTo(x,y+3);g.lineTo(x-1.7,y);g.closePath();g.fill();}
  }else if(e.type==='relic-shield'){
   if(stamp){g.globalAlpha=a*.65;g.drawImage(stamp,-30,-19,60,32);g.globalAlpha=1;}
   g.strokeStyle=`rgba(190,215,157,${a*.85})`;g.lineWidth=1.1;g.beginPath();g.ellipse(0,-17,23+3*k,25,0,.1,Math.PI*.88);g.stroke();g.beginPath();g.ellipse(0,-17,23+3*k,25,0,Math.PI*1.1,Math.PI*1.88);g.stroke();
  }else{
   for(let i=0;i<6;i++){const ang=i*Math.PI/3+(e.id%7)*.2,d=9+21*k,x=Math.cos(ang)*d,y=Math.sin(ang)*d*.45-11-5*k;g.save();g.translate(x,y);g.rotate(ang+.5*k);g.fillStyle=`rgba(191,212,143,${(1-k)*.8})`;g.beginPath();g.moveTo(-3,0);g.quadraticCurveTo(0,-3,4,0);g.quadraticCurveTo(0,2,-3,0);g.fill();g.restore();}
  }
  g.restore();return true;
 }
 function drawPlayerFloor(g,p,build,time=0){
  if(build?.activeRelic?.id!=='wood'||!(build.shield?.current>0))return;
  stats.shieldFrames++;const alpha=.15+.2*clamp(build.shield.current/12);
  g.save();g.translate(p.x,p.y+1);g.strokeStyle=`rgba(193,214,154,${alpha})`;g.lineWidth=1;
  for(let i=0;i<2;i++){g.beginPath();g.ellipse(0,0,20,6.5,0,i*Math.PI+.2,i*Math.PI+2.75);g.stroke();}
  g.restore();
 }
 return{prepare,drawEffect,drawPlayerFloor,snapshot:()=>({...stats,events:{...stats.events},lastEvent:stats.lastEvent?{...stats.lastEvent}:null}),reset:()=>{seen.clear();order.length=0;stats.draws=stats.shieldFrames=0;for(const k of Object.keys(stats.events))stats.events[k]=0;stats.lastEvent=null;}};
}
