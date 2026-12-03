// All of the silhouettes face the chapter's fixed camera. Coordinates are local to the prop.
import * as THREE from 'three';

const brass='#e9af48', bright='#ffeb99', shade='#603428', iron='#30243c';
const chestColors={prism:'#257c72',wheel:'#476b53',bell:'#3a637b'};
const ring=(radius,sides,height,angle=Math.PI/4)=>Array.from({length:sides},(_,i)=>{
  const theta=angle+2*Math.PI*i/sides;
  return [Math.sin(theta)*radius,height,Math.cos(theta)*radius];
});
function join(b,lower,upper,colors){
  for(let i=0;i<lower.length;i++){
    const j=(i+1)%lower.length;
    b.panel([lower[i],lower[j],upper[j],upper[i]],colors[i%colors.length]);
  }
}
function box(b,x,y,z,w,h,d,color,rotation=[0,0,0]){
  b.put(new THREE.BoxGeometry(w,h,d),color,[x,y,z],rotation);
}
function disc(b,x,y,z,r1,r2,h,color,n=8){
  b.put(new THREE.CylinderGeometry(r1,r2,h,n),color,[x,y,z]);
}
function prism(b,x,z,size,height,lean,colors,y=.26){
  const lower=ring(size*.64,6,y),middle=ring(size,6,y+height*.29),upper=ring(size*.74,6,y+height*.68);
  function shift(p){return [p[0]+x+lean*(p[1]-y)/height,p[1],p[2]+z];}
  const a=lower.map(shift),c=middle.map(shift),d=upper.map(shift),tip=[x+lean*1.35,y+height,z-.06];
  join(b,a,c,colors); join(b,c,d,colors);
  for(let i=0;i<d.length;i++)b.panel([d[i],d[(i+1)%d.length],tip],colors[(i+1)%colors.length]);
}

// Trapezoidal casket, flared gold rim, upholstered raised lid, hinges and lock.
export function treasureChest(b,id){
  const ground='#304e51',enamel=chestColors[id];
  disc(b,0,.11,0,1.01,1.11,.17,ground,10);
  disc(b,0,.205,0,.94,.99,.05,brass,10);
  disc(b,0,.247,0,.88,.94,.05,'#42625d',10);
  const rect=(w,d,y)=>[[-w,y,-d],[w,y,-d],[w,y,d],[-w,y,d]];
  join(b,rect(.63,.37,.30),rect(.74,.45,.84),[enamel,'#304846',enamel,'#304846']);
  box(b,0,.34,0,1.36,.11,.85,shade);
  box(b,0,.42,.38,1.36,.066,.080,brass);
  for(const side of[-1,1]){
    box(b,side*.52,.60,.426,.13,.51,.072,brass,[-.12,0,0]);
    box(b,side*.52,.82,0,.13,.13,.95,bright);
    box(b,side*.63,.30,.34,.18,.16,.18,brass);
  }
  box(b,0,.84,0,1.56,.12,1.00,bright);
  box(b,0,.905,0,1.35,.06,.81,shade);
  // Lid leans away from the player so its bright lining is visible from above.
  const lid=(x,y,z,w,h,d,color)=>box(b,x,.89+y*.95+z*.31,-.44-y*.31+z*.95,w,h,d,color,[-.32,0,0]);
  lid(0,.34,0,1.53,.71,.16,brass);
  lid(0,.35,.10,1.36,.55,.10,enamel);
  lid(0,.36,.16,1.12,.39,.04,'#79503b');
  lid(0,.39,.187,.90,.19,.05,'#c89654');
  box(b,0,.66,.493,.27,.27,.10,shade);
  box(b,0,.68,.55,.19,.21,.045,bright);
  box(b,0,.68,.58,.046,.081,.018,'#68482c');
  for(const side of [-1,1])disc(b,side*.48,.935,.16,.15,.15,.045,'#f3ca6d');
}

// Each pickup can be identified by its shape before the player reads the map.
export function treasureIcon(b,id){
  if(id==='prism'){
    const reds=['#b52856','#ed4264','#ff896f','#ffc980','#db3461','#a2295a'];
    const levels=[[-.36,.15],[-.25,.37],[.10,.46],[.34,.26],[.48,.14]];
    for(let j=1;j<levels.length;j++){
      const [ay,ar]=levels[j-1],[by,br]=levels[j];
      join(b,ring(ar,8,ay),ring(br,8,by),reds);
    }
    disc(b,0,.46,0,.19,.17,.09,'#ffe293');
    disc(b,0,.56,0,.14,.12,.15,'#724326');
    b.ring(.24,.49,0,.15,.036,'#ffc765',[0,0,0]);
    box(b,0,-.010,.414,.29,.086,.07,'#fff4ca');
    box(b,0,-.010,.414,.085,.28,.07,'#fff4ca');
  }else if(id==='wheel'){
    const ovoid=(x,y,z,w,h,d,c)=>b.put(new THREE.SphereGeometry(1,12,7),c,[x,y,z],[0,0,0],[w,h,d]);
    ovoid(0,-.01,0,.48,.31,.34,'#40b7a0');
    ovoid(0,-.08,.24,.35,.18,.15,'#fce7a0');
    for(const side of[-1,1]){
      ovoid(side*.27,.21,.11,.17,.20,.15,'#78d2a7');
      ovoid(side*.27,.25,.22,.11,.13,.085,'#fff8d3');
      ovoid(side*.27,.25,.29,.059,.076,.03,'#243648');
      ovoid(side*.43,-.22,.12,.22,.084,.24,'#efbd67');
    }
    b.rod([0,.14,-.1],[0,.51,-.1],.058,brass);
    for(const side of[-1,1])b.ring(side*.104,.50,-.10,.105,.034,'#ffdb73',[0,0,0]);
  }else{
    const face=(r,d,z,c)=>b.put(new THREE.CylinderGeometry(r,r,d,16),c,[0,0,z],[Math.PI/2,0,0]);
    for(let i=0;i<8;i++){
      const a=i*Math.PI/4;
      box(b,.45*Math.sin(a),.45*Math.cos(a),0,.18,.19,.19,brass,[0,0,-a]);
    }
    face(.46,.19,0,brass);face(.393,.025,.105,'#2c666c');face(.33,.025,.123,'#8ce4d3');
    b.rod([0,0,.16],[-.16,.16,.16],.037,iron);
    b.rod([0,0,.16],[.15,.24,.16],.029,iron);
    disc(b,0,.52,0,.09,.09,.10,bright);
  }
}

const stoneFacets=['#3c2949','#65405a','#382a44','#713746','#332b42','#543248'];
const rubyFacets=['#9b2d55','#e65d68','#7d3159','#ff906f','#b74266','#64294e'];
export function sealBase(b){
  disc(b,0,.11,0,1.02,1.14,.17,'#402e43',6);
  disc(b,0,.242,0,.87,.99,.11,'#995752',6);
  disc(b,0,.31,0,.76,.86,.06,'#443647',6);
  for(const side of[-1,1]){
    prism(b,side*.67,-.085,.19,.82,side*.15,stoneFacets,.24);
    b.rod([side*.72,.60,.055],[side*.48,1.02,.22],.054,'#af7774',5);
  }
}
export function boundSeal(b){
  prism(b,0,-.06,.54,2.1,-.16,stoneFacets,.31);
  prism(b,-.39,-.20,.26,1.30,-.27,rubyFacets,.29);
  prism(b,.37,-.17,.23,1.49,.28,rubyFacets,.29);
  // Two steel straps visually hold the captive core under tension.
  for(const y of[.66,1.61]){
    b.put(new THREE.CylinderGeometry(y<1?.50:.37,y<1?.48:.40,.10,6), '#b18a8a',[-.055,y,-.06]);
  }
  b.panel([[-.46,1.18,.33],[-.08,1.49,.43],[.36,1.24,.34],[-.08,1.02,.45]],'#ff896e');
  b.panel([[-.32,1.21,.39],[-.08,1.40,.46],[.24,1.23,.38],[-.075,1.10,.468]],'#ffebba');
  b.panel([[-.14,1.26,.47],[-.075,1.40,.471],[-.037,1.24,.47],[-.10,1.11,.47]],'#612741');
}
export function sealCracks(b){
  const c='#ffdca0';
  b.rod([-.08,1.04,.464],[-.18,.93,.482],.026,c,5);
  b.rod([-.18,.93,.482],[.029,.80,.49],.022,c,5);
  b.rod([.029,.80,.49],[-.07,.63,.435],.017,c,5);
  b.rod([-.085,1.48,.395],[.04,1.62,.33],.023,c,5);
  b.rod([.04,1.62,.33],[-.08,1.83,.29],.018,c,5);
}
export function sealRubble(b){
  for(const [x,z,h,w,lean]of[[.08,.07,.41,.30,.12],[-.36,-.18,.54,.23,-.17],[.44,-.16,.36,.23,.19],[-.55,.26,.17,.20,-.16],[.62,.23,.18,.19,.19],[.02,.47,.13,.16,-.13]]){
    prism(b,x,z,w,h,lean,['#655465','#886273','#513e55','#987c85','#684e69','#493c52'],.28);
  }
}
