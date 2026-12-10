import * as THREE from 'three';
import {geometryBatch} from './chapter-art.js?v=w19';

const ink='#264c52', brass='#cfaa69', gold='#f1cf83', cloth='#32696b', edge='#193d45';
const cream='#fff0c9', red='#944858';

function jewel(batch,x,y,z,rx,ry,rz,color) {
  batch.put(new THREE.OctahedronGeometry(1),color,[x,y,z],[0,0,0],[rx,ry,rz]);
}

function lectern(material) {
  const b=geometryBatch();
  function slab(w,h,d,y,c) { b.put(new THREE.BoxGeometry(w,h,d),c,[0,y,0]); }
  slab(1.38,.12,.82,.085,'#455650');
  slab(1.25,.09,.71,.17,brass);
  slab(1.15,.32,.65,.365,cloth);
  for(const side of [-1,1]){
    for(const z of [-.28,.28])b.put(new THREE.BoxGeometry(.075,.42,.075),brass,[side*.535,.37,z]);
    b.panel([[side*.47,.53,.334],[side*.36,.43,.334],[side*.22,.53,.334]],'#c09c67');
    b.panel([[side*.47,.23,.334],[side*.36,.33,.334],[side*.22,.23,.334]],'#76a48f');
  }
  jewel(b,0,.39,.34,.16,.135,.045,gold);
  jewel(b,0,.39,.378,.085,.082,.021,'#398e8a');
  slab(1.39,.09,.79,.58,edge);
  slab(1.44,.047,.84,.644,brass);
  slab(1.32,.04,.72,.688,'#526d69');
  return b.finish('铜扣孔雀绒书匣',material);
}

// Book coordinates run across the spine and from the head of the page to the foot.
function manuscript(material) {
  const b=geometryBatch();
  for(const side of [-1,1]){
    const page=(u,v,lift=0)=>[
      side*(.016+u*.86),
      .99 + .155*Math.sin(Math.PI*u) + .034*u - .47*(v-.5) + lift,
      (v-.5)*1.03 + .044*Math.sin(u*Math.PI)
    ];
    const quad=(a,y0,z,y1,up,tint)=>b.panel([page(a,y0,up),page(z,y0,up),page(z,y1,up),page(a,y1,up)],tint);
    // The cut block, gilded fore-edge and cover follow the curve of the open folio.
    const leaf=[-.02,.22,.52,.78,1.02];
    for(let i=1;i<leaf.length;i++){
      const l=leaf[i-1],r=leaf[i];
      quad(l,-.07,r,1.10,-.09,edge);
      b.panel([page(l,1.075,-.076),page(r,1.075,-.076),page(r,1.01,-.012),page(l,1.01,-.012)],i===2?'#d0a666':'#c5a26d');
      b.panel([page(l,-.015,-.008),page(r,-.015,-.008),page(r,1.01,-.008),page(l,1.01,-.008)],i===1?'#f0d09d':cream);
    }
    b.panel([page(1.02,-.055,-.09),page(1.02,1.08,-.09),page(1.02,1.01,-.008),page(1.02,-.015,-.008)],'#e1bc82');
    // The fire and wind illumination doubles as a cue for what's inside.
    const coords=(list,up)=>list.map(([u,v])=>page(u,v,up));
    if(side<0){
      b.panel(coords([[.43,.69],[.24,.48],[.35,.37],[.44,.23]],.015),'#c25f40');
      b.panel(coords([[.43,.69],[.44,.23],[.63,.40],[.67,.55]],.016),'#cd6945');
      b.panel(coords([[.44,.61],[.38,.47],[.48,.37],[.56,.51]],.024),'#f5ae5d');
    }else{
      b.panel(coords([[.20,.61],[.40,.31],[.83,.20],[.59,.51]],.018),'#358378');
      b.panel(coords([[.24,.58],[.50,.43],[.70,.31],[.47,.54]],.027),'#86b69a');
    }
    quad(.27,.77,.75,.802,.023,'#aa8252');
    quad(.32,.86,.61,.88,.023,'#baa075');
  }
  b.rod([0,.753,.55],[0,1.201,-.49],.043,brass,6);
  b.panel([[.025,.76,.52],[.15,.78,.52],[.19,.42,.60],[.11,.46,.60]],red);
  b.panel([[.025,.76,.52],[.11,.46,.60],[.065,.386,.61]],red);
  return b.finish('焰与风 · 双页装帧',material);
}

const folios={
  trace:{ink:'#335b65',shadow:'#1f454e',cover:'#4b817a',light:'#b5d2ad',jewel:'#85b7a1'},
  split:{ink:'#554261',shadow:'#39324e',cover:'#815f83',light:'#d8b8cd',jewel:'#b88eb1'},
  pull:{ink:'#645138',shadow:'#444036',cover:'#927949',light:'#dcc78c',jewel:'#c4ad65'}
};

// A curled parchment leaf with a folded corner, coloured rule seal and split silk bookmark.
// Coordinates lie on a gently bent sheet. The decoration shares its bends and depth.
function loosePage(id,material) {
  const b=geometryBatch(),c=folios[id];
  const sheet=(x,y,raise=0)=>[x,y,.10*Math.cos(x*3.2)+.105*(y+.62)**2+raise];
  const face=(points,tint,raise=0)=>b.panel(points.map(([x,y])=>sheet(x,y,raise)),tint);
  const patch=(l,r,top,bottom,tint,raise)=>face([[l,bottom],[r,bottom],[r,top],[l,top]],tint,raise);
  // Dark bookcloth, a soft ivory margin, folded top corner and wax-red ribbon.
  patch(-.47,.47,.62,-.63,c.shadow,-.04);
  patch(-.41,.42,.615,-.57,'#d1ae77',-.006);
  patch(-.39,.39,.61,-.535,'#eed4a2',.007);
  patch(-.37,.37,.57,-.505,cream,.016);
  patch(-.31,.31,.46,-.24,c.ink,.034);
  patch(-.27,.27,.417,-.20,c.cover,.045);
  const cx=0,cy=.105;
  if(id==='trace'){
    for(let i=0;i<6;i++){
      const a=i*Math.PI/3;
      const pt=(r,t)=>[cx+Math.sin(a+t)*r,cy+Math.cos(a+t)*r];
      face([pt(.035,0),pt(.148,-.38),pt(.251,0),pt(.151,.38)],i%2?c.light:'#efc77d',.062);
    }
    face([[0,cy+.085],[.074,cy],[0,cy-.085],[-.074,cy]],'#fff0c2',.073);
  }else if(id==='split'){
    face([[-.185,.055],[-.053,.20],[-.02,.33],[.052,.166]],c.light,.065);
    face([[-.053,.20],[.158,.305],[.09,.19],[.035,.147]],'#f5d197',.065);
    face([[-.186,.055],[.037,.152],[.184,-.08],[.055,-.033]],c.light,.066);
    face([[-.138,.066],[-.055,.120],[.009,.066],[-.075,-.028]],cream,.076);
  }else {
    for(let i=0;i<3;i++){
      const a=i*2*Math.PI/3;
      const pt=(r,t)=>[cx+Math.sin(a+t)*r,cy+Math.cos(a+t)*r];
      face([pt(.250,-.76),pt(.181,-.89),pt(.064,.03),pt(.16,.48)],c.light,.063);
    }
    face([[0,.178],[.063,.104],[0,.029],[-.063,.104]],cream,.076);
  }
  patch(-.235,.225,-.31,-.342,'#a38665',.039);
  patch(-.14,.14,-.402,-.422,'#b39b72',.038);
  face([[.15,.60],[.395,.603],[.395,.35]],c.shadow,.050);
  face([[.154,.60],[.368,.584],[.374,.385]],'#e2be82',.061);
  const tail=[[-.34,-.53],[-.16,-.53],[-.17,-.79],[-.255,-.73]];
  face(tail,red,.025);
  face([tail[0],tail[3],[-.34,-.81]],red,.026);
  return b.finish('守界精英掉落 · '+id,material);
}

export function createGrimoireArt({scene,toWorld}) {
  const root=new THREE.Group(),origin=toWorld(0,0,0),axis=toWorld(1,0,0).sub(origin);
  root.position.copy(origin);root.rotation.y=Math.atan2(-axis.z,axis.x);
  root.name='温室书匣与技法残页';scene.add(root);
  const stone=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const printed=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const chest=new THREE.Group(),casework=lectern(stone),book=manuscript(printed);
  chest.rotation.y=-.13;chest.add(casework,book);root.add(chest);
  const views=new Map();
  const shade=new THREE.MeshBasicMaterial({color:'#355454',transparent:true,opacity:.24,depthWrite:false});
  const ellipse=new THREE.CircleGeometry(.42,16).rotateX(-Math.PI/2);
  for(const id of Object.keys(folios)){
    const anchor=new THREE.Group(),page=loosePage(id,printed),shadow=new THREE.Mesh(ellipse,shade);
    shadow.position.y=.025;shadow.scale.z=.65;anchor.add(shadow,page);root.add(anchor);
    views.set(id,{anchor,page});
  }
  const contact=new THREE.Mesh(ellipse,shade);
  contact.scale.set(2.02,1,1.34);contact.position.set(.04,.019,.08);chest.add(contact);
  let visiblePages=0;
  function reset() {
    chest.visible=false;visiblePages=0;
    for(const {anchor} of views.values())anchor.visible=false;
  }
  function update(s) {
    const data=s.grimoire;
    if(!data){reset();return;}
    const site=data.chest;
    chest.visible=Boolean(site && !site.skipped);
    if(chest.visible){
      chest.position.set(site.x,0,site.y);book.visible=!site.opened;
      book.position.y=.053*(1+Math.sin(s.time*2.2));
    }
    visiblePages=0;
    for(const {anchor} of views.values())anchor.visible=false;
    for(const item of data.loot){
      const view=views.get(item.ruleId);
      if(!view)continue;
      view.anchor.visible=true;visiblePages++;
      view.anchor.position.set(item.x,0,item.y);
      const t=s.time*2.5+item.x*.4+item.y*.7;
      view.page.position.y=1.00+.105*Math.sin(t);
      view.page.rotation.set(-.31,.23*Math.sin(.61*t),-.065+.087*Math.sin(.83*t));
    }
  }
  function dispose() {
    root.removeFromParent();
    casework.geometry.dispose();book.geometry.dispose();ellipse.dispose();
    for(const {page} of views.values())page.geometry.dispose();
    stone.dispose();printed.dispose();shade.dispose();
  }
  function snapshot(){return {chest:chest.visible,book:chest.visible&&book.visible,loosePages:visiblePages};}
  reset();return {update,reset,dispose,snapshot};
}
