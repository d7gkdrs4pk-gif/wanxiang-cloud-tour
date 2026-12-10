import * as THREE from 'three';

const brass = '#ae8756', lightBrass = '#d8ae70', iron = '#254e53', shadow = '#213e44';
const leafGreen = '#519579';
const prism = ['#428d92','#53a59d','#76b8a0','#418d94','#4b9396','#388390','#377b8b','#519999'];
const tau = Math.PI * 2;
const unit = [1,1,1], zero = [0,0,0];

function drawHouse({add,rod,softBox}, main) {
  const geometry = (g,col,p=zero,rot=zero,size=unit,kind='solid') => add(g,col,p,rot,size,kind);
  const box = (w,h,d,x,y,z,col) => geometry(new THREE.BoxGeometry(w,h,d),col,[x,y,z]);
  const gem = (p,scale,col,tilt=0) => geometry(new THREE.OctahedronGeometry(1),col,p,[0,0,tilt],scale);
  const post = (p,q,r,col) => rod(p,q,r,col,'solid',6);
  function face(points,col) {
    const pos=[];
    for(let i=1;i+1<points.length;i++)pos.push(...points[0],...points[i],...points[i+1]);
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();
    geometry(g,col,zero,zero,unit,'glass');
  }
  function ridge(points,r,col) {
    for(let i=1;i<points.length;i++)post(points[i-1],points[i],r,col);
  }
  const socle = (w,h,d,y,col) => geometry(softBox(w,h,d,.06),col,[0,y,0]);
  socle(5.35,.2,2.02,.105,'#566669');
  socle(5.24,.13,1.98,.252,'#b9a185');
  socle(5.13,.12,1.89,.335,shadow);

  // The side aisles step down from the tall lantern. Glazing is recessed
  // behind copper mullions; opaque panes keep the actor and tells legible.
  for(const side of [-1,1]){
    const front=.86, end=2.54, inner=.81;
    for(let b=0;b<3;b++){
      const x1=inner+b*(end-inner)/3,x2=inner+(b+1)*(end-inner)/3;
      const h1=1.82-(x1-inner)*.23,h2=1.82-(x2-inner)*.23;
      for(const [z1,z2,lift,tint] of [[-.81,0,.68,'#548891'],[0,front,0,'#68a9a1']]){
        const v=z1===0?.68:0;
        face([[side*x1,h1+v,z1],[side*x2,h2+v,z1],[side*x2,h2+lift,z2],[side*x1,h1+lift,z2]],b===1?'#68aca8':tint);
        post([side*x2,h2+v,z1],[side*x2,h2+lift,z2],.034,iron);
      }
      // Each roof window has a leaf-shaped stained-glass insert that tracks
      // its real slope. They read together as a fan, even at phone resolution.
      const roof=(u,v,lift=.015)=>{
        const x=x1+(x2-x1)*u;
        return [side*x,1.82-(x-inner)*.23+.68*(1-v)+lift,front*v];
      };
      const silhouette=[roof(.12,.83),roof(.32,.44),roof(.80,.13),roof(.93,.40),roof(.73,.73),roof(.35,.89)];
      face(silhouette,'#3b6975');
      face([roof(.22,.78,.027),roof(.36,.45,.027),roof(.78,.23,.027),roof(.69,.56,.027)],['#a68d9c','#72ad9f','#a6b690'][b]);
      face([roof(.22,.78,.028),roof(.69,.56,.028),roof(.84,.37,.028),roof(.68,.70,.028),roof(.34,.83,.028)],['#cf9b85','#a1c4ab','#d6b17f'][b]);
      const edge=(xx,yy,z=front+.012)=>[side*xx,yy,z];
      const center=(x1+x2)*.5;
      face([edge(x1,.39,front),edge(x2,.39,front),edge(x2,h2,front),edge(x1,h1,front)],b===1?'#446677':'#326b72');
      face([edge(x1+.025,1),edge(center,1.28),edge(x2-.025,1.05),edge(center,.66)],b===1?'#b57c71':'#75a494');
      face([edge(x1+.025,h1-.05),edge(x2-.025,h2-.05),edge(center,1.25)],b===1?'#ab8790':'#6d9e9d');
      post(edge(x1,.37,.89),edge(x1,h1,.89),.043,iron);
      post(edge(x1,h1,.89),edge(x2,h2,.89),.041,lightBrass);
      if(main){
        post(edge(x1+.02,1.00,.88),edge(center,1.26,.88),.020,brass);
        post(edge(center,1.26,.88),edge(x2-.02,1.05,.88),.020,brass);
      }
    }
    post([side*end,.38,front],[side*end,1.43,front],.071,iron);
    post([side*end,1.43,-.81],[side*end,2.10,0],.054,brass);
    post([side*end,2.10,0],[side*end,1.43,front],.054,brass);
    face([[side*end,.38,-.81],[side*end,1.43,-.81],[side*end,2.10,0],[side*end,1.43,front],[side*end,.38,front]],'#375e69');
    box(1.67,.10,.14,side*1.67,.58,front,brass);
    if(main){
      post([side*2.52,1.98,0],[side*2.52,2.32,0],.045,iron);
      gem([side*2.52,2.33,0],[.084,.19,.084],lightBrass);
    }
  }

  // An eight-sided lantern with a bowed glass crown. Ribs run all the way
  // to the finial; the lighter band across the shoulder catches skylight.
  const ring=(i,r,h)=>[Math.sin((i+.5)*tau/8)*r,h,Math.cos((i+.5)*tau/8)*r*.86-.04];
  const profile=[[1.01,1.62],[1.13,2.02],[1.03,2.44],[.62,2.99],[.14,3.19]];
  for(let i=0;i<8;i++){
    const outline=profile.map(([r,h])=>ring(i,r,h));
    for(let k=1;k<profile.length;k++){
      const [ra,ha]=profile[k-1],[rb,hb]=profile[k];
      const a=ring(i,ra,ha),b=ring(i+1,ra,ha),c=ring(i+1,rb,hb),d=ring(i,rb,hb);
      face([a,b,c,d],k===1?'#345a6a':k===3?prism[i]:k===4?'#80b9a0':prism[(i+4)%8]);
      if(k===1||k===3)post(d,c,k===1?.055:.026,k===1?lightBrass:brass);
    }
    if(main){
      const a0=(i+.5)*tau/8,a1=(i+1.5)*tau/8;
      const petal=(s,r,h)=>{
        const a=a0*(1-s)+a1*s;
        // The raised tracery follows the sides of the octagonal crown.
        const f=Math.cos(Math.PI/8)/Math.cos(a-(a0+a1)*.5);
        return [Math.sin(a)*(r*f+.012),h,Math.cos(a)*(r*f+.012)*.86-.04];
      };
      const root=petal(.5,1.105,2.13),l=petal(.18,1.058,2.34),r=petal(.82,1.058,2.34);
      const tip=petal(.5,.87,2.67),crease=petal(.50,1.03,2.44);
      face([root,l,tip,crease],i%3===0?'#9aa687':'#6ba997');
      face([root,crease,tip,r],i%3===0?'#c5aa80':'#8abfa3');
    }
    ridge(outline,.049,iron);
    const p=ring(i,.18,3.16),q=ring(i+1,.18,3.16);
    face([p,q,[0,3.3,-.04]],brass);
  }
  post([0,3.12,-.04],[0,3.63,-.04],.061,brass);
  gem([0,3.57,-.04],[.155,.33,.155],'#e2ad64');
  for(const side of [-1,1])gem([side*.115,3.44,-.04],[.085,.23,.068],'#78a98b',-side*.54);

  // Fanlight, blossom inlays and warm inside face remain visible below the dome.
  const doorZ=1.035, arch=[];
  for(let i=0;i<=12;i++){
    const a=Math.PI*i/12;arch.push([.80*Math.cos(a),1.43+.83*Math.sin(a),doorZ]);
  }
  face([[-.80,.34,doorZ],[.80,.34,doorZ],...arch],shadow);
  const center=[0,1.42,doorZ+.017];
  for(let i=0;i<12;i++){
    const a=arch[i],b=arch[i+1];face([center,[a[0],a[1],center[2]],[b[0],b[1],center[2]]],
      ['#cf9d62','#c87b69','#985f78','#648188','#6badaa','#adc1a8','#adc1a8','#6badaa','#648188','#985f78','#c87b69','#cf9d62'][i]);
    if(i%2===0)post(center,[a[0],a[1],center[2]],.025,brass);
  }
  ridge([[-.8,.34,doorZ],...arch.slice().reverse(),[.8,.34,doorZ]],.067,lightBrass);
  post([-.80,1.43,doorZ+.02],[.80,1.43,doorZ+.02],.050,iron);
  box(.056,1.05,.07,0,.89,doorZ+.03,brass);
  for(const s of [-1,1]){
    box(.55,.81,.03,s*.40,.91,doorZ+.024,'#285c64');
    gem([s*.38,.96,doorZ+.06],[.144,.30,.025],'#87b29c',s*.22);
    box(.16,.053,.13,s*.14,.76,doorZ+.085,lightBrass);
    box(.19,.25,.23,s*.91,.45,.86,iron);
    post([s*.9,.42,.86],[s*.9,1.89,.84],.075,brass);
    if(main){
      post([s*.90,1.43,.87],[s*1.06,1.39,1.00],.032,iron);
      gem([s*1.07,1.28,1.01],[.095,.15,.089],'#ffc57b');
    }
  }
  geometry(softBox(1.87,.09,.41,.035),'#adad96',[0,.19,1.09]);
  geometry(softBox(2.00,.08,.43,.035),'#d1c5a8',[0,.085,1.24]);

  // Trained climbing roses grow up one corner of the principal conservatory.
  if(main){
    const vine=[[-2.27,.39,1.00],[-2.38,.81,.99],[-2.10,1.34,.96],[-2.32,1.64,.72],[-1.93,1.97,.40],[-1.70,2.10,.38]];
    ridge(vine,.035,'#426047');
    vine.slice(1).forEach(([x,h,z],i)=>{
      for(const side of [-1,1])gem([x+.115*side,h+.073,z+.03],[.090,.190,.075],i%2?leafGreen:'#729878',-side*.86);
      if(i!==2){
        gem([x-.05,h+.125,z+.09],[.110,.088,.088],i%2?'#da896e':'#b86478');
        gem([x+.014,h+.155,z+.11],[.066,.054,.060],'#e4ab7d');
      }
    });
  }
}

// This is an authored field map for the legal 36 × 48 metre first-chapter
// arena. Retain the stock procedural floor in a level with other dimensions.
export async function loadGlassGardenArt({quietPaths=false}={}) {
  let floorTexture = null;
  try {
    const file=quietPaths?'./garden-assets/iris-court-quiet.webp?v=g24':'./garden-assets/iris-court.webp';
    floorTexture=await new THREE.TextureLoader().loadAsync(new URL(file,import.meta.url).href);
    floorTexture.flipY=false;floorTexture.colorSpace=THREE.SRGBColorSpace;
    floorTexture.generateMipmaps=false;
    floorTexture.minFilter=floorTexture.magFilter=THREE.LinearFilter;
    floorTexture.needsUpdate=true;
  } catch { /* Geometry and stock procedural floor remain usable offline. */ }
  return {drawHouse,floorTexture};
}
