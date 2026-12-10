import * as THREE from 'three';
import {lightBatch} from './stormglass-art.js?v=g1';

const TAU = Math.PI * 2;
const clamp = n => Math.min(1, Math.max(0, n));
const inks = {
  ice:  {shadow:'#304e82', glass:'#6ecde8', edge:'#d4fcff'},
  fire: {shadow:'#825136', glass:'#f4a44f', edge:'#fff1ab'},
  wind: {shadow:'#285e63', glass:'#66cfab', edge:'#e1ffba'},
};
const pearl = '#fff7db', lead = '#3b4268';
const duration = {gardenTracePulse:.38, gardenRefract:.48, gardenGather:.60};
const maxTrails = 6;

// Each field reads as an open rose window on the ground. The six dark accents
// are separated so a player safely standing here cannot mistake it for a warning.
function traceWindow(fx, field) {
  const {x, y, r, age, life} = field;
  const main = inks[field.carrier], tail = inks[field.tail];
  const arrive = 1 - (1 - clamp(age / .16)) ** 2;
  const opacity = clamp((life - age) / .31) * arrive;
  const size = r * (.77 + .23 * arrive);
  const spin = .08 * Math.sin(age * 2.7) + (field.id % 8) * Math.PI / 24;
  function point(angle, radius, height = .065) {
    return [x + Math.cos(angle) * size * radius, height, y + Math.sin(angle) * size * radius];
  }
  for (let i = 0; i < 6; i++) {
    const a = spin + i * TAU / 6;
    const foot = point(a, .17), outer = point(a, .97);
    const fold = point(a + .025, .69), left = point(a - .36, .69), right = point(a + .36, .69);
    fx.tri(foot, left, fold, main.shadow, opacity * .91);
    fx.tri(fold, left, outer, main.glass, opacity * .83);
    fx.tri(foot, fold, right, tail.glass, opacity * .54);
    fx.tri(right, fold, outer, tail.edge, opacity * .86);
    fx.strip(foot, left, .022, .038, main.shadow, opacity * .83);
    fx.strip(left, outer, .043, .017, lead, opacity * .93);
    fx.strip(outer, right, .018, .032, pearl, opacity);
    const socket = point(a + Math.PI / 6, .81);
    fx.strip(right, socket, .025, .017, main.shadow, opacity * .75);
    fx.strip(socket, point(a + TAU / 6 - .36, .69), .017, .025, main.shadow, opacity * .75);
  }
}

// A cut glass spindle faces the fixed camera. Its dark bevel remains visible on
// the light paving; the long axis uses the same up direction as damage labels.
function jewel(fx, x, h, y, width, height, ink, opacity) {
  const top=[x,h+height*.78,y-height*.625], bottom=[x,h-height*.78,y+height*.625];
  const left=[x-width,h,y], right=[x+width,h,y], fold=[x-width*.17,h+.02,y+.014];
  fx.tri(left,top,fold,ink.shadow,opacity);
  fx.tri(top,right,fold,ink.edge,opacity);
  fx.tri(fold,right,bottom,ink.glass,opacity);
  fx.tri(fold,bottom,left,ink.shadow,opacity);
}

function drawPulse(fx, event, t, main, tail) {
  const fade = 1 - t, radius = event.r * (.30 + .69 * Math.sqrt(t));
  for (let i = 0; i < 6; i++) {
    const a=i*TAU/6 + .13;
    const start=[event.x+radius*Math.cos(a-.31),.077,event.y+radius*Math.sin(a-.31)];
    const mid=[event.x+radius*Math.cos(a),.089,event.y+radius*Math.sin(a)];
    const end=[event.x+radius*Math.cos(a+.31),.077,event.y+radius*Math.sin(a+.31)];
    fx.strip(start,mid,.016*fade,.055*fade,main.edge,fade);
    fx.strip(mid,end,.055*fade,.016*fade,tail.edge,fade);
  }
  for (const target of event.targets) jewel(fx,target.x,.42+.25*t,target.y,.10*fade,.21*fade,tail,fade);
}

function drawRefract(fx, event, t, main, tail) {
  const fade = 1 - t;
  jewel(fx,event.x,.64,event.y,.30*fade,.51*fade,main,fade);
  for (const target of event.targets) {
    const dx=target.x-event.x, dy=target.y-event.y, length=Math.hypot(dx,dy) || 1;
    const from=[event.x,.60,event.y], hit=[target.x,.50,target.y];
    const bend=[event.x+.4*dx,.67+.18*fade,event.y+.4*dy];
    const split=[bend[0]-.16*dy/length,.70,bend[2]+.16*dx/length];
    // A single light beam fans into a spectral wedge, and converges exactly on
    // the enemy which received the side hit. The impact spark begins at t=0.
    fx.tri(from,bend,split,main.glass,.48*fade);
    fx.tri(split,bend,hit,tail.glass,.48*fade);
    fx.strip(from,bend,.08*fade,.066*fade,main.shadow,.86*fade);
    fx.strip(from,bend,.041*fade,.032*fade,main.edge,fade);
    fx.strip(bend,hit,.076*fade,.03*fade,tail.shadow,.91*fade);
    fx.strip(bend,hit,.04*fade,.016*fade,tail.edge,fade);
    fx.strip(split,hit,.025*fade,.009*fade,tail.glass,fade);
    jewel(fx,target.x,.50+.21*t,target.y,.15*fade,.31*fade,tail,fade);
  }
}

function drawGather(fx, event, t, main, tail) {
  const fade = 1 - t;
  for (const target of event.targets) {
    const dx=target.x-target.fromX, dy=target.y-target.fromY;
    const length=Math.hypot(dx,dy);
    if (length < .001) continue;
    const bend=Math.min(length*.30,.24);
    let last=[target.fromX,.18,target.fromY];
    for (let j=1;j<=6;j++) {
      const k=j/6, curve=Math.sin(k*Math.PI), width=.034+.065*curve;
      const point=[target.fromX+dx*k-dy/length*bend*curve,.18+.22*curve,
        target.fromY+dy*k+dx/length*bend*curve];
      fx.strip(last,point,width*fade,width*fade*.85,main.shadow,.85*fade);
      fx.strip(last,point,width*fade*.57,width*fade*.41,tail.edge,fade);
      last=point;
    }
    const k=1-fade**3, curve=Math.sin(k*Math.PI);
    jewel(fx,target.fromX+dx*k-dy/length*bend*curve,.18+.22*curve,
      target.fromY+dy*k+dx/length*bend*curve,.13*fade,.23*fade,tail,fade);
  }
  // Three curled vanes close into the central bud. Only the streamers above
  // depict an actor's displacement, and each ends at its resolved position.
  const radius=Math.min(event.r*.50,1.02) * (.37+.63*fade);
  for (let i=0;i<3;i++) {
    let last;
    for (let j=0;j<=5;j++) {
      const k=j/5, turn=i*TAU/3 + k*1.32 + t*.78, r=radius*(1-k*.63);
      const next=[event.x+Math.cos(turn)*r,.12+.43*k,event.y+Math.sin(turn)*r];
      if(last){
        const width=radius*(.18*(1-k)+.045);
        fx.strip(last,next,width,width*.87,main.shadow,fade);
        fx.strip(last,next,width*.55,width*.39,i===0?tail.edge:main.glass,fade);
      }
      last=next;
    }
  }
  jewel(fx,event.x,.51,event.y,.17*fade,.34*fade,tail,fade);
}

export function createGlassRuleArt({scene,toWorld}) {
  const group=new THREE.Group();
  group.name='万色温室 · 技法刻纹';
  const origin=toWorld(0,0,0), axis=toWorld(1,0,0).sub(origin);
  group.position.copy(origin);group.rotation.y=Math.atan2(-axis.z,axis.x);scene.add(group);
  const fx=lightBatch(group,{capacity:4096,name:'场上技法与真实命中轨迹'});
  const active=[];
  let fields=0, peak=0, time=-1, lastEvent=0;

  function reset() {
    active.length=0;fields=peak=lastEvent=0;time=-1;
    fx.begin();fx.finish();
  }
  function update(s,events=[]) {
    if (s.time < time || !s.gardenTrial || ['lost','won','retired'].includes(s.phase)) {reset();return;}
    if (time===s.time && !events.length) return;
    time=s.time;
    for (const e of events) {
      if(e.id<=lastEvent)continue;
      lastEvent=e.id;
      if(!duration[e.type] || time-e.time>=duration[e.type])continue;
      if(active.length===maxTrails)active.shift();
      active.push(e);
    }
    fx.begin();
    const zones=s.gardenTrial.fields;
    fields=zones?.length ?? 0;
    if(fields)for(const field of zones)traceWindow(fx,field);
    for(let i=active.length-1;i>=0;i--){
      const e=active[i], t=clamp((time-e.time)/duration[e.type]);
      if(t>=1){active.splice(i,1);continue;}
      const main=inks[e.carrier], tail=inks[e.tail];
      if(e.type==='gardenTracePulse')drawPulse(fx,e,t,main,tail);
      if(e.type==='gardenRefract')drawRefract(fx,e,t,main,tail);
      if(e.type==='gardenGather')drawGather(fx,e,t,main,tail);
    }
    fx.finish();
    peak=Math.max(peak,fx.usage().used);
  }
  function dispose(){reset();fx.dispose();group.removeFromParent();}
  function snapshot(){
    const {used,skipped}=fx.usage();
    return {fields,active:active.length,triangles:used/3,drawCalls:Number(used>0),peakVertices:peak,dropped:skipped};
  }
  return {update,reset,dispose,snapshot};
}
