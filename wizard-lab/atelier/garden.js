import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { WORLD_OBSTACLES, GARDEN_ZONES, gardenZoneAt } from './garden-layout.js?v=w05';

// Original W.05 connected garden: spatially batched real geometry, never a scene picture.
const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const P = Object.freeze({
  stone: '#e1d7c7', lightStone: '#eee4d4', warmStone: '#d5cbb6', side: '#b7bca9',
  frame: '#79618b', ivory: '#e3d5bd', mint: '#46a99c', blue: '#62aeca', rose: '#c77cb3',
  amber: '#d5ac56', coral: '#e97596', purple: '#aa78c1', yellow: '#e4b646',
  leaf: '#6b9d7c', leafLight: '#a2ba7e', leafDark: '#4b8065', soil: '#767860', brass: '#c39b59'
});

function roundedShape(w, h, r) {
  r = Math.min(r, w * .46, h * .46);
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); s.closePath(); return s;
}

// A gently irregular outline keeps the enlarged garden from reading as one
// giant rectangular display board. Its complete active bounds remain inside.
function gardenShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w * .32, -h * .5);
  s.bezierCurveTo(-w * .48, -h * .50, -w * .51, -h * .39, -w * .49, -h * .26);
  s.bezierCurveTo(-w * .47, -h * .08, -w * .52, h * .16, -w * .48, h * .34);
  s.bezierCurveTo(-w * .46, h * .49, -w * .33, h * .50, -w * .14, h * .50);
  s.bezierCurveTo(w * .10, h * .495, w * .36, h * .51, w * .47, h * .39);
  s.bezierCurveTo(w * .52, h * .26, w * .47, h * .05, w * .50, -h * .16);
  s.bezierCurveTo(w * .52, -h * .36, w * .47, -h * .49, w * .32, -h * .5);
  s.bezierCurveTo(w * .13, -h * .51, -w * .10, -h * .495, -w * .32, -h * .5);
  s.closePath(); return s;
}
function lowWallGeometry(points, width = .20, height = .31, divisions = 10) {
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)));
  const profile = [[-width / 2, 0], [width / 2, 0], [width / 2, height * .67], [width * .31, height], [-width * .31, height], [-width / 2, height * .67]];
  const p = [], index = [], n = profile.length;
  for (let i = 0; i <= divisions; i++) {
    const t = i / divisions, c = curve.getPoint(t), tangent = curve.getTangent(t), side = new THREE.Vector3(-tangent.z, 0, tangent.x).normalize();
    for (const [cross, up] of profile) p.push(c.x + side.x * cross, up, c.z + side.z * cross);
  }
  for (let i = 0; i < divisions; i++) for (let j = 0; j < n; j++) {
    const a = i * n + j, b = i * n + (j + 1) % n, c = a + n, d = b + n;
    index.push(a, c, b, b, c, d);
  }
  for (let i = 1; i < n - 1; i++) { index.push(0, i, i + 1); const end = divisions * n; index.push(end, end + i + 1, end + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(index); g.computeVertexNormals(); return g;
}

function softBox(w, h, d, bevel = .05) {
  const r = Math.min(bevel, w * .16, h * .23, d * .20);
  const g = new THREE.ExtrudeGeometry(roundedShape(w - 2 * r, h - 2 * r, r * .8), {
    depth: d - 2 * r, steps: 1, bevelEnabled: true, bevelSize: r, bevelThickness: r,
    bevelSegments: 1, curveSegments: 2
  });
  g.translate(0, 0, -(d - 2 * r) / 2); return g;
}
function tube(points, radius, segments = 9, radial = 5) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  return new THREE.TubeGeometry(curve, segments, radius, radial, false);
}
function leafGeometry(length = .75, width = .3, curl = .3) {
  const p = [], idx = [], rings = 5, sides = 4;
  for (let j = 0; j < rings; j++) {
    const t = j / (rings - 1), w = Math.max(.012, Math.sin(Math.PI * t) ** .8 * width / 2);
    for (let k = 0; k < sides; k++) {
      const a = k * TAU / sides;
      p.push(Math.cos(a) * w, t * length, t * t * curl + Math.sin(a) * w * .25);
    }
  }
  for (let j = 0; j < rings - 1; j++) for (let k = 0; k < sides; k++) {
    const a = j * sides + k, b = j * sides + (k + 1) % sides, c = a + sides, d = b + sides;
    idx.push(a, c, b, b, c, d);
  }
  idx.push(0, 1, 2, 0, 2, 3); const e = (rings - 1) * sides; idx.push(e, e + 2, e + 1, e, e + 3, e + 2);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function quadGeometry(points) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(points.flat(), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]); g.computeVertexNormals(); return g;
}

function pathDistance(x, y) {
  const center = .65 * Math.sin(y * .18), fork = 4.5 * Math.exp(-(((y + 6.5) / 4.25) ** 2));
  let distance = Math.min(Math.abs(x - center - fork), Math.abs(x - center + fork));
  for (const cross of [-11, 1.0, 12.4]) distance = Math.min(distance, Math.abs(y - cross - .55 * Math.sin(x * .24)));
  return distance;
}
function groundTexture(shadows, field) {
  const width = 512, height = 640, data = new Uint8Array(width * height * 4);
  const stone = [217, 211, 190], lawns = [[135,169,124],[150,163,130],[121,171,152],[165,173,117]];
  for (let iy = 0; iy < height; iy++) for (let ix = 0; ix < width; ix++) {
    const x = (ix / (width - 1) - .5) * field.width, y = (iy / (height - 1) - .5) * field.depth;
    // Region names remain discrete gameplay labels, but their lawn colours
    // are broad, continuously blended spatial fields. Warped centres prevent
    // the garden from becoming a rectangular biome checkerboard.
    const xx = x + 1.3 * Math.sin(y * .12), yy = y + 1.6 * Math.sin(x * .11);
    const weights = [
      .36 + .72 * Math.exp(-((xx / 14) ** 2 + ((yy + 3) / 19) ** 2)),
      1.7 * Math.exp(-(((xx + 11) / 10) ** 2 + ((yy + 9) / 15) ** 2)),
      1.7 * Math.exp(-(((xx - 11.5) / 11) ** 2 + ((yy + 3.8) / 16) ** 2)),
      1.65 * Math.exp(-(((xx - 2.5) / 15) ** 2 + ((yy - 15) / 12) ** 2))
    ];
    const totalWeight = weights[0] + weights[1] + weights[2] + weights[3];
    const paving = 1 - smooth(1.15, 1.94, pathDistance(x, y));
    let shade = 1;
    for (const s of shadows) {
      const dx = (x - s.x) / s.rx, dy = (y - s.y) / s.ry, q = dx * dx + dy * dy;
      if (q < 6) shade *= 1 - Math.exp(-q * 1.7) * s.alpha;
    }
    const macro = Math.sin(x * .65 + y * .14) * 1.8 + Math.cos(y * .75 - x * .17) * 1.5;
    const n = (iy * width + ix) * 4;
    for (let c = 0; c < 3; c++) {
      const lawn = (lawns[0][c] * weights[0] + lawns[1][c] * weights[1] + lawns[2][c] * weights[2] + lawns[3][c] * weights[3]) / totalWeight;
      data[n + c] = clamp(Math.round((lawn * (1 - paving) + stone[c] * paving + macro) * shade), 0, 255);
    }
    data[n + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, width, height, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  return tex;
}
function crystalGeometry(radius = .25, height = 1) {
  const positions = [], indices = [], sides = 5;
  for (let ring = 0; ring < 3; ring++) for (let i = 0; i < sides; i++) {
    const angle = i / sides * TAU, r = radius * [ .62, 1, .61 ][ring];
    positions.push(Math.cos(angle) * r, height * [0,.62,.84][ring], Math.sin(angle) * r);
  }
  positions.push(radius * .13, height, -radius * .12);
  for (let ring = 0; ring < 2; ring++) for (let i = 0; i < sides; i++) {
    const a = ring * sides + i, b = ring * sides + (i + 1) % sides;
    indices.push(a,b,a+sides,b,b+sides,a+sides);
  }
  for (let i = 0; i < sides; i++) indices.push(10+i,10+(i+1)%sides,15);
  for (let i = 1; i < sides-1; i++) indices.push(0,i+1,i);
  const g = new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.setIndex(indices);g.computeVertexNormals();return g;
}

export function createGarden({scene,softwareRendering=false,toWorld=(x,y,h=0)=>new THREE.Vector3(x,h,y),bounds={},obstacles=[],gardenArt=null}={}) {
  if (!scene?.add) throw Error('Garden requires a Three scene');
  const walk={minX:bounds.minX??-18,maxX:bounds.maxX??18,minY:bounds.minY??-24,maxY:bounds.maxY??24};
  const field={width:walk.maxX-walk.minX+8,depth:walk.maxY-walk.minY+10};
  const root=new THREE.Group();root.name='W05_connected_rainbow_gardens';scene.add(root);
  const origin=toWorld(0,0,0),right=toWorld(1,0,0).sub(origin).normalize(),down=toWorld(0,1,0).sub(origin).normalize();
  root.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,new THREE.Vector3(0,1,0),down));root.position.copy(origin);
  const paintedFloor=field.width===44 && field.depth===58 ? gardenArt?.floorTexture : null;
  const bins=new Map(),resources=[],shadows=[],meshes=[],matrix=new THREE.Object3D();let transform=null,disposed=false,lastTime=0,focus={x:0,y:2.3};
  const counts={greenhouses:0,activeObstaclePlanters:0,decorativePlanters:0,flowers:0,leafBlades:0,mushrooms:0,crystals:0,arches:0,pavingSlabs:0,lowWalls:0};
  function add(geometry,color,position=[0,0,0],rotation=[0,0,0],scale=[1,1,1],kind='solid') {
    const g=geometry.index?geometry.toNonIndexed():geometry;if(g!==geometry)geometry.dispose();
    for(const name of Object.keys(g.attributes))if(name!=='position'&&name!=='normal')g.deleteAttribute(name);
    if(!g.attributes.normal)g.computeVertexNormals();
    matrix.position.fromArray(position);matrix.rotation.set(...rotation);matrix.scale.set(...scale);matrix.updateMatrix();g.applyMatrix4(matrix.matrix);if(transform)g.applyMatrix4(transform);
    const tint=new THREE.Color(color),pos=g.attributes.position,norm=g.attributes.normal,data=new Float32Array(pos.count*3);
    for(let i=0;i<pos.count;i++){const ao=.91+clamp(pos.getY(i)/3.5)*.055+clamp(norm.getY(i),-1,1)*.035;data[i*3]=tint.r*ao;data[i*3+1]=tint.g*ao;data[i*3+2]=tint.b*ao;}
    g.setAttribute('color',new THREE.BufferAttribute(data,3));g.computeBoundingBox();const c=g.boundingBox.getCenter(new THREE.Vector3());
    const cx=clamp(Math.floor((c.x-walk.minX)/(walk.maxX-walk.minX)*3),0,2),cy=clamp(Math.floor((c.z-walk.minY)/(walk.maxY-walk.minY)*3),0,2),key=`${cx}:${cy}:${kind}`;
    if(!bins.has(key))bins.set(key,{kind,geometries:[]});bins.get(key).geometries.push(g);
  }
  function rod(a,b,radius,color=P.frame,kind='solid',radial=5){const v=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)),q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),v.clone().normalize());const g=new THREE.CylinderGeometry(radius,radius,v.length(),radial);g.applyQuaternion(q);g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);add(g,color,[0,0,0],[0,0,0],[1,1,1],kind);}
  function leaf(x,y,h,size=1,seed=0,colors=[P.leaf,P.leafLight,P.leafDark],count=3){for(let i=0;i<count;i++){add(leafGeometry(size*(.62+.10*Math.sin(i+seed)),size*.30,size*.40),colors[i%colors.length],[x,h,y],[.08,i*TAU/count+seed,(i%2?1:-1)*.22]);counts.leafBlades++;}}
  function shadow(x,y,r,alpha=.23){shadows.push({x:x+.15,y:y+.17,rx:r*1.35,ry:r*.9,alpha});}
  function pot(x,y,r=.45,h=.65,color=P.rose,active=false){const profile=[[r*.60,0],[r*.7,.06],[r*.88,h*.72],[r,h*.93],[r,h],[r*.77,h],[r*.75,h*.85]].map(p=>new THREE.Vector2(...p));add(new THREE.LatheGeometry(profile,8),color,[x,.012,y]);add(new THREE.CylinderGeometry(r*.77,r*.77,.02,8),P.soil,[x,h*.86,y]);add(new THREE.TorusGeometry(r*.9,r*.09,3,10),P.ivory,[x,h*.96,y],[Math.PI/2,0,0]);leaf(x,y,h*.89,r*1.9,x*.4+y);shadow(x,y,r);counts[active?'activeObstaclePlanters':'decorativePlanters']++;}
  function flower(x,y,h=.55,color=P.coral,seed=0){rod([x,.01,y],[x+.025*Math.sin(seed),h,y],.026,P.leafDark);const r=.16+h*.11;for(let i=0;i<5;i++){const a=i*TAU/5+seed;add(new THREE.IcosahedronGeometry(1,0),color,[x+Math.cos(a)*r*.62,h,y+Math.sin(a)*r*.62],[.1,0,a],[r*.65,.055,r*.95]);}add(new THREE.IcosahedronGeometry(r*.43,0),P.yellow,[x,h+.055,y],[0,0,0],[1,.6,1]);counts.flowers++;}
  function budFlower(x,y,h,color,seed=0){
    const r=.13+h*.08;
    rod([x,.07,y],[x,h,y],.021,P.leafDark,'solid',3);
    for(let i=0;i<5;i++){const a=i*TAU/5+seed;add(new THREE.OctahedronGeometry(1,0),color,[x+Math.cos(a)*r*.62,h,y+Math.sin(a)*r*.62],[.08,0,a],[r*.65,.044,r*.95]);}
    add(new THREE.OctahedronGeometry(r*.4,0),P.yellow,[x,h+.045,y],[0,0,0],[1,.6,1]);counts.flowers++;
  }
  function flowerBed(x,y,color=P.coral,size=1){
    add(new THREE.CylinderGeometry(size,size*.86,.11,12),P.soil,[x,.025,y],[0,0,.015],[1,1,.65]);
    add(new THREE.TorusGeometry(size*.98,.065,3,14),P.stone,[x,.065,y],[Math.PI/2,0,0],[1,.67,1]);
    for(let i=0;i<3;i++){const a=i*2.4+.6;flower(x+Math.cos(a)*size*.43,y+Math.sin(a)*size*.27,.43+i*.12,[color,P.purple,P.yellow][i],i);}
    for(let i=0;i<2;i++){const a=1.75+i*2.5;budFlower(x+Math.cos(a)*size*.37,y+Math.sin(a)*size*.22,.34+i*.07,i?color:P.rose,a);}
    leaf(x,y,.08,size*.78,.5,[P.leafDark,P.leaf,P.leafLight],3);
    leaf(x+size*.27,y-size*.16,.08,size*.57,1.6,[P.leafLight],1);
    shadow(x,y,size,.13);
  }
  function mushroom(x,y,h=.7,r=.45,color=P.yellow){add(new THREE.CylinderGeometry(.09*h,.13*h,h*.65,6),P.lightStone,[x,h*.34,y],[0,0,.08]);add(new THREE.SphereGeometry(r,9,4,0,TAU,0,Math.PI*.52),color,[x,h*.68,y],[0,0,.08],[1,.56,1]);add(new THREE.CylinderGeometry(r*.99,r*.78,.035,9),P.ivory,[x,h*.65,y]);for(let i=0;i<3;i++){const a=i*2.1+.4;add(new THREE.IcosahedronGeometry(r*.15,0),P.lightStone,[x+Math.cos(a)*r*.48,h*.91,y+Math.sin(a)*r*.4],[0,0,0],[1,.35,1]);}shadow(x,y,r,.13);counts.mushrooms++;}
  function crystals(x,y,size=1,color=P.blue,baseHeight=.03){for(let i=0;i<3;i++){const a=i*2.4;add(crystalGeometry(size*.20,size*(.72+i*.22)),[color,P.mint,'#b9d9e8'][i],[x+Math.cos(a)*size*.21,baseHeight,y+Math.sin(a)*size*.19],[.04*i,.3*i,(i-1)*.18]);counts.crystals++;}shadow(x,y,size*.5,.15);}
  function arch(x,y,width=4,color=P.rose){const pts=[[-width/2,.1,0],[-width/2,1.8,0],[-width*.27,2.7,0],[.12,2.95,0],[width*.38,2.4,0],[width/2,.1,0]].map(([a,b,c])=>[a+x,b,c+y]);add(tube(pts,.12,12,6),color);for(const side of[-1,1]){add(softBox(.46,.22,.48),P.stone,[x+side*width/2,.10,y]);leaf(x+side*width/2,y,.2,.85,.6,[P.leafDark,P.leaf,P.purple],3);}counts.arches++;}
  function house(cx,cy,scale=1,panes=[P.mint,P.rose,P.blue,P.amber]){
    const prior=transform;transform=new THREE.Matrix4().makeTranslation(cx,0,cy).multiply(new THREE.Matrix4().makeScale(scale,scale,scale));
    if(gardenArt?.drawHouse){
      gardenArt.drawHouse({add,rod,softBox},scale===1);
      transform=prior;
      shadows.push({x:cx+.2,y:cy+.3,rx:3.1*scale,ry:1.15*scale,alpha:.27});
      counts.greenhouses++;
      return;
    }
    const half=2.55,depth=1.75,eave=1.6,rise=1.38,front=depth/2+.035;
    add(softBox(5.48,.24,2.12),P.warmStone,[0,.10,0]);add(softBox(5.30,.10,2.02),P.lightStone,[0,.27,0]);
    for(const z of[-depth/2,0,depth/2]){const pts=[];for(let i=0;i<=10;i++){const a=Math.PI*i/10;pts.push([-half*Math.cos(a)+.15*Math.sin(a),eave+rise*Math.sin(a),z]);}add(tube(pts,.067,10,5),P.ivory);}
    for(const x of[-half,-1.28,0,1.28,half]){for(const z of[-depth/2,depth/2])rod([x,.3,z],[x,eave,z],.058,P.frame);rod([x,eave,-depth/2],[x,eave,depth/2],.035,P.ivory);}
    for(const z of[-depth/2,depth/2])for(const h of[.36,.95,eave])rod([-half,h,z],[half,h,z],.040,P.ivory);
    for(let i=0;i<10;i++){const a=Math.PI*i/10,b=Math.PI*(i+1)/10;const ax=-half*Math.cos(a)+.15*Math.sin(a),ay=eave+rise*Math.sin(a),bx=-half*Math.cos(b)+.15*Math.sin(b),by=eave+rise*Math.sin(b);add(quadGeometry([[ax,ay,-depth/2],[ax,ay,depth/2],[bx,by,depth/2],[bx,by,-depth/2]]),panes[i%panes.length],[0,0,0],[0,0,0],[1,1,1],'glass');if(i>0)rod([ax,ay,-depth/2],[ax,ay,depth/2],.03,P.frame);}
    for(const z of[-depth/2,depth/2]){const shape=new THREE.Shape();shape.moveTo(-half,.32);shape.lineTo(half,.32);shape.lineTo(half,eave);for(let i=10;i>=0;i--){const a=Math.PI*i/10;shape.lineTo(-half*Math.cos(a)+.15*Math.sin(a),eave+rise*Math.sin(a));}shape.closePath();add(new THREE.ShapeGeometry(shape,2),z>0?'#5b8a85':'#52857f',[0,0,z],[0,0,0],[1,1,1],'glass');}
    for(const x of[-1.9,-1.08,1.07,1.9])add(softBox(.68,1.03,.015,.025),panes[(Math.round((x+2)*2)+1)%panes.length],[x,1.02,front],[0,0,0],[1,1,1],'glass');
    for(const x of[-half,half])add(quadGeometry([[x,.33,-depth/2],[x,.33,depth/2],[x,eave,depth/2],[x,eave,-depth/2]]),panes[0],[0,0,0],[0,0,0],[1,1,1],'glass');
    const door=roundedShape(1.23,1.95,.17);door.holes.push(roundedShape(.93,1.69,.12));add(new THREE.ExtrudeGeometry(door,{depth:.16,steps:1,bevelEnabled:true,bevelSegments:1,bevelSize:.022,bevelThickness:.018,curveSegments:2}),P.frame,[.12,1.25,front+.02]);add(softBox(.93,1.69,.035,.06),'#3f6964',[.12,1.25,front+.035],[0,0,-.025],[1,1,1],'glass');
    const doorArch=[[-.52,.3,front+.08],[-.52,1.83,front+.08],[-.18,2.32,front+.08],[.2,2.42,front+.08],[.75,1.9,front+.08],[.75,.3,front+.08]];add(tube(doorArch,.072,10,5),P.ivory);rod([.12,.42,front+.07],[.12,2.05,front+.07],.025,P.ivory);rod([-.31,1.25,front+.07],[.56,1.25,front+.07],.025,P.ivory);
    add(new THREE.SphereGeometry(.06,6,3),P.brass,[.42,1.15,front+.1],[0,0,0],[1,1,.6]);add(softBox(1.65,.055,.38,.02),P.lightStone,[.12,.025,front+.27]);
    for(const x of[-1.7,1.7]){add(softBox(1.35,.08,.22,.02),P.frame,[x,.76,front+.08]);for(let i=0;i<3;i++){const radius=.1+(i%2)*.025,h=.31+i*.045;const prof=[[radius*.75,0],[radius,h*.2],[radius*.9,h*.65],[radius*.42,h*.8],[radius*.42,h]].map(p=>new THREE.Vector2(...p));add(new THREE.LatheGeometry(prof,7),panes[(i+1)%panes.length],[x+(i-1)*.38,.80,front+.10]);add(new THREE.CylinderGeometry(radius*.48,radius*.48,.04,6),P.brass,[x+(i-1)*.38,.80+h,front+.10]);}}
    add(tube([[1.35,2.65,-.33],[1.45,2.95,-.33],[1.29,3.19,-.35],[1.45,3.32,-.35]],.065,6,5),P.brass);add(new THREE.SphereGeometry(.10,6,3),P.brass,[1.45,3.32,-.35],[0,0,0],[1,.4,1]);
    transform=prior;shadows.push({x:cx+.2,y:cy+.3,rx:3.1*scale,ry:1.15*scale,alpha:.27});counts.greenhouses++;
  }

  // A true, continuous field. Only the world perimeter has a low retaining edge.
  const island=new THREE.ExtrudeGeometry(gardenShape(field.width,field.depth),{depth:.18,steps:1,bevelEnabled:true,bevelSegments:1,bevelSize:.12,bevelThickness:.07,curveSegments:3});island.rotateX(-Math.PI/2);add(island,P.side,[0,-.29,0]);
  if(!paintedFloor){
    for(let i=0;i<22;i++){const y=walk.minY+1+i*(walk.maxY-walk.minY-2)/21,center=.65*Math.sin(y*.18),fork=4.5*Math.exp(-(((y+6.5)/4.25)**2));for(const sign of(fork>.9?[-1,1]:[0])){const x=center+sign*fork+(i%2?.3:-.3);const g=new THREE.ExtrudeGeometry(roundedShape(1.85,1.25,.22),{depth:.012,steps:1,bevelEnabled:true,bevelSegments:1,bevelSize:.02,bevelThickness:.006,curveSegments:1});g.rotateX(-Math.PI/2);add(g,i%3?P.lightStone:P.stone,[x,-.024,y],[0,(i%2?1:-1)*.035,0]);counts.pavingSlabs++;}}
    for(const yy of[-11,1,12.4])for(let i=0;i<9;i++){const x=-15+i*3.75,y=yy+.55*Math.sin(x*.24);if(Math.abs(x)<2.2)continue;const g=new THREE.ExtrudeGeometry(roundedShape(1.55,1.1,.20),{depth:.009,steps:1,bevelEnabled:true,bevelSegments:1,bevelSize:.018,bevelThickness:.005,curveSegments:1});g.rotateX(-Math.PI/2);add(g,P.stone,[x,-.025,y],[0,.05*Math.sin(i),0]);counts.pavingSlabs++;}
  }
  const supplied=obstacles.length?obstacles:WORLD_OBSTACLES;
  for(const o of supplied.filter(o=>o.id==='west-planter'||o.id==='east-planter'))pot(o.x,o.y,o.r,.63,o.x<0?P.rose:P.mint,true);
  crystals(-2.4,-.8,.65,P.purple,.58); // Purple mineral blooms share the old planter collision.
  house(0,-6.5,1);house(12,-16,.60,[P.blue,P.amber,P.mint,P.rose]);house(-12,15,.60,[P.rose,P.purple,P.amber,P.blue]);

  // Color is visible at the spawn as well as in the three reachable outer gardens.
  for(const [x,y,c,s]of[[-5.0,-1.8,P.coral,.85],[4.9,-2.1,P.purple,.88],[-5.4,4.6,P.rose,.85],[5.6,4.8,P.yellow,.8],[-9.2,-7.7,P.coral,1.15],[-12.3,-12.5,P.purple,1.1],[-9.3,-15.0,P.coral,.95],[-14.2,-5.3,P.rose,1.12]])flowerBed(x,y,c,s);
  for(const [x,y,c]of[[-4.2,-10,P.coral],[4.5,-10.5,P.amber],[-14,12.1,P.rose],[14,-13.2,P.blue]])pot(x,y,.43,.66,c);
  arch(-10,-9.8,4.3,P.rose);arch(9.2,12.8,4.2,P.amber);
  for(const [x,y,h,r,c]of[[-4.1,3.3,.63,.38,P.yellow],[-4.65,3.7,.4,.29,P.coral],[5.0,3.6,.55,.34,P.purple],[3.7,10.3,.94,.55,P.yellow],[5.1,10.5,.63,.41,P.coral],[3.9,14.8,1.0,.6,P.amber],[6.3,16.2,.7,.45,P.yellow],[-3.8,14.8,.75,.47,P.yellow],[-7.2,18.6,.86,.52,P.coral],[9.6,18.7,.72,.46,P.purple],[13.0,8.4,.65,.42,P.yellow],[-13.7,-18.8,.69,.45,P.purple]])mushroom(x,y,h,r,c);
  // The opaque glazed basin shares a visible collision footprint with the simulation.
  const fx=11.5,fy=-3.8;
  add(new THREE.CylinderGeometry(1.49,1.36,.23,20),P.stone,[fx,.09,fy]);add(new THREE.CylinderGeometry(1.30,1.30,.025,20),'#57bfbf',[fx,.225,fy],[0,0,0],[1,1,1],'glass');add(new THREE.TorusGeometry(1.43,.10,4,20),P.ivory,[fx,.245,fy],[Math.PI/2,0,0]);
  for(const rr of[.61,1.03])add(new THREE.TorusGeometry(rr,.018,3,20),'#b5e0d7',[fx,.246,fy],[Math.PI/2,0,0]);crystals(fx,fy,1.05,'#5cb6d3');
  for(const [x,y,s]of[[10.6,-4.3,.55],[12.2,-3.1,.52],[11.9,-4.8,.50]])crystals(x,y,s,P.mint);
  for(const [x,y,s,c]of[[14.7,-.7,1.0,P.blue],[9.2,-7.4,.82,P.purple],[15.6,-8.1,.7,P.mint],[-15.1,3.7,.85,P.rose]]){crystals(x,y,s,c);}
  for(const [x,y,size,c]of[[-6.5,1.2,.9,P.purple],[6.3,3.8,.85,P.mint],[-13.9,-9,.95,P.coral],[14.1,-4.8,.9,P.blue],[-3.8,12,.8,P.yellow],[7.8,17,.8,P.coral],[-15,18.2,1.05,P.rose],[14.9,-20.2,.9,P.blue],[-9.4,-21,.9,P.purple]])leaf(x,y,.02,size,x*.7,[P.leafDark,P.leaf,c],3);
  const borderPaths=[[[walk.minX-.6,walk.minY+.2],[walk.minX-.8,0],[walk.minX-.6,walk.maxY-.2]],[[walk.maxX+.6,walk.minY+.2],[walk.maxX+.8,0],[walk.maxX+.6,walk.maxY-.2]],[[walk.minX-.4,walk.maxY+.7],[0,walk.maxY+1.3],[walk.maxX+.4,walk.maxY+.7]],[[walk.minX-.4,walk.minY-.7],[0,walk.minY-1.3],[walk.maxX+.4,walk.minY-.7]]];
  for(const path of borderPaths){add(lowWallGeometry(path,.23,.28,16),P.side);add(tube(path.map(([x,y])=>[x,.285,y]),.023,16,4),P.ivory);counts.lowWalls++;}

  const texture=paintedFloor || groundTexture(shadows,field),floorGeometry=new THREE.ShapeGeometry(gardenShape(field.width,field.depth),6);floorGeometry.rotateX(-Math.PI/2);
  const pos=floorGeometry.attributes.position,uv=floorGeometry.attributes.uv;for(let i=0;i<uv.count;i++){uv.setX(i,pos.getX(i)/field.width+.5);uv.setY(i,pos.getZ(i)/field.depth+.5);}
  const floorMaterial=softwareRendering?new THREE.MeshLambertMaterial({map:texture}):new THREE.MeshStandardMaterial({map:texture,roughness:.97});
  floorGeometry.computeBoundingBox();floorGeometry.computeBoundingSphere();
  const floor=new THREE.Mesh(floorGeometry,floorMaterial);floor.name='continuous_low_contrast_garden_floor';floor.position.y=-.018;floor.receiveShadow=!softwareRendering;root.add(floor);resources.push(floorGeometry,floorMaterial,texture);meshes.push(floor);
  const materials={solid:softwareRendering?new THREE.MeshLambertMaterial({vertexColors:true}):new THREE.MeshStandardMaterial({vertexColors:true,roughness:.84}),glass:softwareRendering?new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}):new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,roughness:.35,metalness:.10})};
  let totalTriangles=(floorGeometry.index?.count||pos.count)/3;
  for(const [key,bin]of bins){const geometry=mergeGeometries(bin.geometries,false);for(const g of bin.geometries)g.dispose();if(!geometry)throw Error('Garden merge failed '+key);geometry.computeBoundingBox();geometry.computeBoundingSphere();const mesh=new THREE.Mesh(geometry,materials[bin.kind]);mesh.name='garden_cell_'+key;mesh.castShadow=!softwareRendering;mesh.receiveShadow=!softwareRendering;mesh.frustumCulled=true;root.add(mesh);resources.push(geometry);meshes.push(mesh);totalTriangles+=(geometry.index?.count||geometry.attributes.position.count)/3;}
  resources.push(materials.solid,materials.glass);
  const stats={version:gardenArt?'G.1':'W.05',original:true,triangles:totalTriangles,staticDrawCalls:meshes.length,partitionedBatches:true,cellGrid:[3,3],frustumCulling:true,softwareRendering:!!softwareRendering,
    texture:paintedFloor?'G.1 hand-tiled botanical court with contact shadows':'original low-frequency 512x640 color and baked contactAO DataTexture',staticLighting:softwareRendering?'Lambert vertex colors / baked contactAO':'Standard vertex colors / shadow receiver',
    bounds:{...walk},floor:{width:field.width,depth:field.depth,continuousWorld:true,organicOutline:true},objects:{...counts},worldBasis:{right:right.toArray(),down:down.toArray(),origin:origin.toArray()},
    activeObstacleFootprints:supplied.map(o=>({...o})),recommendedWorldObstacles:WORLD_OBSTACLES.map(o=>({...o})),zones:GARDEN_ZONES.map(z=>({...z})),extraActiveCollisionObstacles:Math.max(0,supplied.length-2),
    greenhouses:[{x:0,y:-6.5,scale:1,enterable:false},{x:12,y:-16,scale:.6,enterable:false},{x:-12,y:15,scale:.6,enterable:false}],
    decorativeFootprintCandidates:[{id:'eastern-crystal-bed',x:14.7,y:-.7,r:.55},{id:'north-crystal-bed',x:9.2,y:-7.4,r:.45},{id:'rose-crystal-bed',x:-15.1,y:3.7,r:.5}]};
  return {
    update(time=0,player=null,viewInfo=null){
      if(disposed)return;if(Number.isFinite(time))lastTime=time;
      if(player&&Number.isFinite(player.x)&&Number.isFinite(player.y))focus={x:player.x,y:player.y};
      // Local X is exactly the fixed camera's screen-right axis. Only reject
      // geometry fully outside that horizontal interval; preserve 1.75m for
      // offscreen casters' directional shadows. Three still handles its 3D frustum.
      const valid=viewInfo&&Number.isFinite(viewInfo.cameraX)&&Number.isFinite(viewInfo.halfWidth)&&viewInfo.halfWidth>0;
      const cx=valid?viewInfo.cameraX-origin.dot(right):0,half=valid?viewInfo.halfWidth+1.75:Infinity;
      for(const mesh of meshes){const b=mesh.geometry.boundingBox;mesh.visible=!valid||(b.max.x>=cx-half&&b.min.x<=cx+half);}
    },
    zoneAt(x,y){return {...gardenZoneAt(x,y)};},
    snapshot(){return {...stats,bounds:{...stats.bounds},floor:{...stats.floor},objects:{...stats.objects},activeObstacleFootprints:stats.activeObstacleFootprints.map(o=>({...o})),recommendedWorldObstacles:stats.recommendedWorldObstacles.map(o=>({...o})),zones:stats.zones.map(z=>({...z})),greenhouses:stats.greenhouses.map(h=>({...h})),decorativeFootprintCandidates:stats.decorativeFootprintCandidates.map(o=>({...o})),manuallyVisibleStaticMeshes:meshes.filter(m=>m.visible).length,visibilityScope:'horizontal geometry bounds plus1.75m shadow margin; actual draw calls depend on Three frustum',zone:{...gardenZoneAt(focus.x,focus.y)},focus:{...focus},lastTime,disposed};},
    dispose(){if(disposed)return;disposed=true;root.removeFromParent();for(const resource of resources)resource.dispose();root.clear();}
  };
}
