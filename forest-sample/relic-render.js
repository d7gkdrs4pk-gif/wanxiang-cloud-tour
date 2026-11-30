// Original F.2.8 body shield and small relic feedback. Simulation alone owns damage and timers.
const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const TYPES=new Set(['relic-wind','relic-frost','relic-shield','relic-break']);
export function createRelicRenderer(){
 let stamp=null,shellRear=null,shellFront=null;const seen=new Set(),order=[];
 const stats={version:'F.2.8',cachedCanvases:0,draws:0,shieldFrames:0,shieldBodyFrontFrames:0,shieldBodyRearFrames:0,lastShieldBody:null,suppressedShieldGainFrames:0,lastGainSuppressed:null,events:{wind:0,frost:0,shield:0,break:0},lastEvent:null};
 function prepare(){
  if(stamp||typeof document==='undefined')return;
  stamp=document.createElement('canvas');stamp.width=stamp.height=32;
  const g=stamp.getContext('2d'),r=g.createRadialGradient(16,16,0,16,16,16);
  r.addColorStop(0,'rgba(224,244,194,.65)');r.addColorStop(.35,'rgba(172,218,167,.18)');r.addColorStop(1,'rgba(133,198,159,0)');g.fillStyle=r;g.fillRect(0,0,32,32);stats.cachedCanvases=1;
  const makeShell=front=>{
   const c=document.createElement('canvas');c.width=128;c.height=168;const x=c.getContext('2d');
   x.translate(64,84);x.scale(2,2);
   if(!front){
    const fill=x.createLinearGradient(-25,-38,25,38);fill.addColorStop(0,'rgba(209,245,187,.18)');fill.addColorStop(.4,'rgba(108,197,155,.07)');fill.addColorStop(1,'rgba(54,124,104,.03)');
    x.fillStyle=fill;x.beginPath();x.ellipse(0,0,28,38,0,0,Math.PI*2);x.fill();
    x.strokeStyle='rgba(128,224,179,.10)';x.lineWidth=5;x.stroke();
    x.strokeStyle='rgba(166,232,184,.55)';x.lineWidth=1.3;x.beginPath();x.ellipse(0,0,28,38,0,Math.PI,Math.PI*2);x.stroke();
    x.strokeStyle='rgba(202,237,183,.13)';x.lineWidth=.65;
    for(const dir of [-1,1]){x.beginPath();x.moveTo(dir*8,-35);x.quadraticCurveTo(dir*30,-12,dir*18,26);x.stroke();}
   }else{
    x.strokeStyle='rgba(116,213,166,.15)';x.lineWidth=4;x.beginPath();x.ellipse(0,0,28,38,0,0,Math.PI*2);x.stroke();
    x.strokeStyle='rgba(190,237,179,.76)';x.lineWidth=1.25;x.beginPath();x.ellipse(0,0,28,38,0,.06,Math.PI-.06);x.stroke();
    x.strokeStyle='rgba(233,248,205,.84)';x.lineWidth=1.4;x.beginPath();x.ellipse(0,0,28,38,0,Math.PI*1.05,Math.PI*1.52);x.stroke();
    x.strokeStyle='rgba(188,231,175,.22)';x.lineWidth=.7;
    for(const dir of [-1,1]){x.beginPath();x.moveTo(dir*24,-17);x.quadraticCurveTo(dir*13,1,dir*21,19);x.stroke();}
    x.strokeStyle='rgba(224,243,185,.5)';x.lineWidth=.7;
    x.beginPath();x.moveTo(-22,-5);x.quadraticCurveTo(-29,-11,-24,-17);x.quadraticCurveTo(-18,-12,-22,-5);x.moveTo(23,15);x.quadraticCurveTo(28,9,23,4);x.stroke();
   }
   return c;
  };
  shellRear=makeShell(false);shellFront=makeShell(true);stats.cachedCanvases=3;
 }
 function remember(e){const key=e.id;if(seen.has(key))return;seen.add(key);order.push(key);if(order.length>256)seen.delete(order.shift());const type=e.type.slice(6);stats.events[type]++;stats.lastEvent={id:e.id,type:e.type,attackId:e.attackId??null,amount:e.amount??null,bonus:e.bonus??null,gain:e.gain??null,absorbed:e.absorbed??null,remaining:e.remaining??null,footX:e.x,footY:e.y};}
 function drawEffect(g,e,{front=false,player=null,shieldCurrent=null}={}){
  if(!TYPES.has(e.type))return false;
  if(!front)return true;
  if(e.type==='relic-shield'&&shieldCurrent!==null&&shieldCurrent<=0){stats.suppressedShieldGainFrames++;stats.lastGainSuppressed={eventId:e.id,shield:shieldCurrent,eventAge:e.t};return true;}
  remember(e);stats.draws++;
  const k=clamp((e.t||0)/(e.duration||.4)),a=Math.sin(Math.PI*k)*.9;
  const owner=(e.type==='relic-shield'||e.type==='relic-break')&&player?player:e;
  g.save();g.translate(owner.x,owner.y);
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
   const open=1-Math.pow(1-k,3),scale=.55+.5*open;
   g.translate(0,-31);g.scale(scale,scale);
   g.fillStyle=`rgba(165,227,180,${(1-k)*.08})`;g.strokeStyle=`rgba(213,249,190,${(1-k)*.8})`;g.lineWidth=1.8;
   g.beginPath();g.ellipse(0,0,28,38,0,0,Math.PI*2);g.fill();g.stroke();
   g.strokeStyle=`rgba(155,225,186,${(1-k)*.35})`;g.lineWidth=.8;g.beginPath();g.ellipse(0,0,31,41,0,0,Math.PI*2);g.stroke();
  }else{
   g.translate(0,-31);
   // The damage event also represents partial absorption. Only a zero shield
   // shatters; a surviving shell receives a travelling impact ripple.
   const broken=!(e.remaining>0),fade=1-k;
   if(!broken){g.strokeStyle=`rgba(231,250,199,${fade*.9})`;g.lineWidth=2*fade+.3;g.beginPath();g.ellipse(0,0,26+6*k,35+7*k,0,0,Math.PI*2);g.stroke();}
   else{
    for(let i=0;i<8;i++){
     const ang=i*Math.PI/4+(e.id%7)*.19,x=Math.cos(ang)*(25+19*k),y=Math.sin(ang)*(34+20*k)+9*k;
     g.save();g.translate(x,y);g.rotate(ang+k*.8);g.fillStyle=`rgba(180,230,168,${fade*.46})`;g.strokeStyle=`rgba(225,247,186,${fade*.9})`;g.lineWidth=.8;
     g.beginPath();g.moveTo(-5,-3);g.lineTo(3,-5);g.lineTo(6,2);g.lineTo(-2,4);g.closePath();g.fill();g.stroke();g.restore();
    }
   }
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
 function drawPlayerShield(g,p,build,time=0,{front=false}={}){
  const shield=build?.shield?.current||0,active=build?.activeRelic?.id==='wood'&&shield>0;
  const rx=28,ry=38,cy=p.y-31;
  stats.lastShieldBody={active,shield,footX:p.x,footY:p.y,centerX:p.x,centerY:cy,rx,ry,front};
  if(!active)return;
  if(!shellRear||!shellFront)prepare();
  if(!shellRear||!shellFront)return;
  if(front)stats.shieldBodyFrontFrames++;else stats.shieldBodyRearFrames++;
  const breath=1+.012*Math.sin(time*2.7),strength=.70+.30*Math.sqrt(clamp(shield/(build.shield.max||12)));
  g.save();g.globalAlpha=strength;g.translate(p.x,cy);g.scale(breath,breath);
  g.drawImage(front?shellFront:shellRear,-32,-42,64,84);
  if(front){
   for(let i=0;i<2;i++){
    const angle=time*.8+i*Math.PI+1.1,x=Math.cos(angle)*27,y=Math.sin(angle)*37;
    g.fillStyle='rgba(226,248,191,.82)';g.beginPath();g.arc(x,y,i?1:1.4,0,Math.PI*2);g.fill();
   }
  }
  g.restore();
 }
 return{prepare,drawEffect,drawPlayerFloor,drawPlayerShield,snapshot:()=>({...stats,events:{...stats.events},lastGainSuppressed:stats.lastGainSuppressed?{...stats.lastGainSuppressed}:null,lastShieldBody:stats.lastShieldBody?{...stats.lastShieldBody}:null,lastEvent:stats.lastEvent?{...stats.lastEvent}:null}),reset:()=>{seen.clear();order.length=0;stats.draws=stats.shieldFrames=stats.shieldBodyFrontFrames=stats.shieldBodyRearFrames=0;stats.lastShieldBody=stats.lastGainSuppressed=null;stats.suppressedShieldGainFrames=0;for(const k of Object.keys(stats.events))stats.events[k]=0;stats.lastEvent=null;}};
}
