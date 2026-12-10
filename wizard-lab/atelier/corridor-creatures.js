import * as THREE from 'three';
import { thornWarden, gardenRegent, clockSentry, clockMite, clockRegent, malletGuard } from './ward-bestiary.js?v=w15';
import { rangedCreature } from './ranged-bestiary.js?v=w17';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const ink = '#243148', iron = '#354a60', brass = '#b56c36', gold = '#efb950';
const pearl = '#fff1cb', ivory = '#e6e7c7', aqua = '#52ddce', petrol = '#135763';
const blue = '#3155a5', violet = '#7c62b0', rose = '#e87588';
const TAU = Math.PI * 2;
const clamp = x => Math.max(0, Math.min(1, x));

// Each painted facet and its dark leading are baked into one mesh per species.
// A signed joint on each vertex lets a whole swarm share one wing/leg draw.
function sculpt() {
  const pieces = [], matrix = new THREE.Matrix4(), quat = new THREE.Quaternion();
  const pos = new THREE.Vector3(), size = new THREE.Vector3();
  let joint = [0, 0, 0, 0];
  function add(source, color, xyz = [0, 0, 0], scale = [1, 1, 1], rotation = [0, 0, 0]) {
    const g = source.index ? source.toNonIndexed() : source;
    if (g !== source) source.dispose();
    for (const name of Object.keys(g.attributes)) if (name !== 'position') g.deleteAttribute(name);
    quat.setFromEuler(new THREE.Euler(...rotation));
    g.applyMatrix4(matrix.compose(pos.fromArray(xyz), quat, size.fromArray(scale)));
    g.computeVertexNormals();
    const n = g.attributes.position.count, colors = new Float32Array(n * 3), joints = new Float32Array(n * 4);
    const tint = new THREE.Color(color);
    for (let i = 0; i < n; i++) {
      tint.toArray(colors, i * 3);
      joints.set(joint, i * 4);
    }
    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('corridorJoint', new THREE.BufferAttribute(joints, 4));
    pieces.push(g);
  }
  function gem(c, p, scale, rotation = [0, 0, 0]) {
    add(new THREE.OctahedronGeometry(1), c, p, scale, rotation);
  }
  function shell(c, p, scale, rotation = [0, 0, 0]) {
    add(new THREE.SphereGeometry(1, 10, 6), c, p, scale, rotation);
  }
  function lathe(profile, color, p = [0, 0, 0]) {
    add(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 12), color, p);
  }
  function rod(a, b, r1, r2, color, n = 6) {
    const delta = new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));
    const g = new THREE.CylinderGeometry(r2, r1, delta.length(), n);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.normalize()));
    g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    add(g, color);
  }
  function facet(points, color) {
    const g = new THREE.BufferGeometry();
    const triangles = [];
    for (let i = 1; i + 1 < points.length; i++) triangles.push(...points[0], ...points[i], ...points[i + 1]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(triangles, 3));
    add(g, color);
  }
  function hinge(p, id) { joint = [...p, id]; }
  function fixed() { joint = [0, 0, 0, 0]; }
  function finish() {
    const geo = mergeGeometries(pieces);
    for (const g of pieces) g.dispose();
    return geo;
  }
  return {gem, shell, lathe, rod, facet, hinge, fixed, finish};
}

// The vertex positions are in the local image plane of the wing. Its oblique
// leading edge catches sunlight; a deep blue border separates it from the floor.
function wingPane(b, map, shape, hub, palette, border) {
  const center = map(...hub, .025), outer = shape.map(p => map(...p, 0));
  const inner = shape.map(([x,y]) => map(x + (hub[0] - x) * border, y + (hub[1] - y) * border, .014));
  for (let k = 0; k < outer.length; k++) {
    const next = (k + 1) % outer.length;
    b.facet([outer[k], outer[next], inner[next], inner[k]], ink);
    b.facet([inner[k], inner[next], center], palette[k % palette.length]);
  }
}

function moth(queen = false, paintedWings = false) {
  const b = sculpt();
  const y = queen ? .94 : .49;
  const core = (c, h, z, size) => b.gem(c, [0, h, z], size);
  for (const side of paintedWings ? [] : [-1, 1]) {
    const map = (x, h, emboss = 0) => [side * x, y + h, -.05 - .13 * x - .23 * h + emboss];
    b.hinge([side * .13, y, -.04], side);
    if (queen) {
      // Long swallowtails and a rose-window ocellus belong to this silhouette.
      wingPane(b, map, [[.12,.04],[.75,-.02],[1.14,-.02],[1.04,-.43],[.85,-.39],[.73,-.76],[.62,-.47],[.38,-.49]], [.65,-.24],
        [blue, violet, rose, '#ca958b', violet, blue], .14);
      wingPane(b, map, [[.13,.06],[.47,.74],[.81,1.03],[1.43,1.33],[1.26,.74],[1.42,.71],[1.18,.29],[1.25,.26],[.95,.02],[.61,-.10]], [.78,.39],
        [petrol, '#237e96', '#87eada', '#6dcecf', aqua, '#257989', blue, '#536eaa'], .095);
      // Letter-shaped divisions and a large eye on each wing read at phone scale.
      const gx = .83, gy = .43, pane = [[gx-.28,gy-.12],[gx-.06,gy+.23],[gx+.29,gy+.22],[gx+.14,gy-.09],[gx-.06,gy-.18]];
      b.facet(pane.map(p => map(...p,.052)), brass);
      const inset = (p,k) => [gx+(p[0]-gx)*k, gy+(p[1]-gy)*k];
      b.facet(pane.map(p => map(...inset(p,.78),.064)), pearl);
      b.facet([[gx-.13,gy],[gx+.025,gy+.16],[gx+.13,gy+.065],[gx-.03,gy-.10]].map(p => map(...p,.078)), '#422f6b');
      b.facet([[gx,gy+.06],[gx+.06,gy+.13],[gx+.065,gy+.04]].map(p => map(...p,.087)), '#fff4df');
      for (const tip of [[.81,1.00],[1.23,.7],[.97,.04]]) {
        const start = tip[1]>.5 ? [.55,.28] : [.50,.19];
        b.rod(map(...start,.036), map(...tip,.036), .018, .012, gold);
      }
    } else {
      wingPane(b, map, [[.05,.035],[.26,.38],[.66,.51],[.53,.20],[.59,.15],[.33,-.01]], [.30,.18],
        [petrol,'#67e1d2','#b9f1ca',aqua,'#529aba',blue], .14);
      wingPane(b, map, [[.075,.01],[.32,.03],[.46,-.13],[.33,-.24],[.27,-.34],[.11,-.14]], [.25,-.10],
        [rose,'#cf9564',gold,blue], .17);
      b.facet([[.36,.26],[.48,.30],[.43,.19],[.34,.17]].map(p=>map(...p,.046)), pearl);
    }
    b.fixed();
  }
  if (queen) {
    core(ink,.79,-.02,[.29,.72,.30]);
    core(blue,.58,.13,[.24,.51,.20]);
    core(brass,.88,.22,[.21,.23,.17]);
    core(aqua,.90,.30,[.13,.17,.13]);
    for (const side of [-1,1]) {
      b.rod([side*.22,1.09,.015],[side*.36,1.32,-.09],.094,.031,gold);
      b.rod([side*.11,1.54,-.07],[side*.29,1.80,-.04],.046,.024,ink);
      b.rod([side*.29,1.80,-.04],[side*.44,1.89,.02],.039,.005,gold);
      b.gem(gold, [side*.21,1.50,.005],[.10,.22,.08],[0,0,-side*.37]);
    }
    // Raised porcelain mask: ink eye sockets remain legible under its crown.
    b.shell(ink,[0,1.29,.07],[.30,.33,.25]);
    b.gem(pearl,[0,1.34,.19],[.28,.34,.21]);
    for (const side of [-1,1]) {
      b.shell(ink,[side*.13,1.37,.323],[.094,.070,.050],[0,0,side*.32]);
      b.shell(rose,[side*.136,1.375,.36],[.047,.048,.025]);
      b.gem(ivory,[side*.11,1.18,.28],[.082,.17,.08],[0,0,side*.24]);
    }
    core(gold,1.57,.16,[.112,.20,.09]); core(rose,1.59,.22,[.063,.095,.049]);
  } else {
    core(ink,y+.02,.04,[.15,.29,.16]);
    core(gold,y-.13,.09,[.085,.16,.08]);
    b.shell(petrol,[0,y+.13,.085],[.16,.14,.13]);
    for(const side of [-1,1]) {
      b.shell(pearl,[side*.081,y+.15,.19],[.055,.062,.04]);
      b.rod([side*.072,y+.24,.04],[side*.18,y+.39,0],.021,.013,ink);
      b.gem(gold,[side*.185,y+.395,0],[.024,.035,.023]);
    }
  }
  const body = b.finish();
  return paintedWings ? mountPaintedWings(body, y) : body;
}

// The right-wing cutout has its root at (5%, 63%) in image coordinates.
// Mirror the geometry, including the hinge, while keeping the painted UVs.
function mountPaintedWings(body, height) {
  const blankUVs = new Float32Array(body.attributes.position.count * 2).fill(-1);
  body.setAttribute('uv', new THREE.BufferAttribute(blankUVs, 2));
  const pieces = [body];
  for (const side of [-1, 1]) {
    const surface = new THREE.PlaneGeometry(1, 1, 4, 5);
    const {position, uv} = surface.attributes;
    const colors = new Float32Array(position.count * 3).fill(1);
    const joints = new Float32Array(position.count * 4);
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      const x = .06 + 1.42*u, h = -.80 + 2.19*v;
      const camber = .11 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
      position.setXYZ(i, side*x, height+h, -.05-.13*x-.23*h+camber);
      joints.set([side*.13, height, -.04, side], i*4);
    }
    surface.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    surface.setAttribute('corridorJoint', new THREE.BufferAttribute(joints, 4));
    surface.computeVertexNormals();
    pieces.push(surface.toNonIndexed());
    surface.dispose();
  }
  const merged = mergeGeometries(pieces);
  for (const piece of pieces) piece.dispose();
  return merged;
}

function crab() {
  const b = sculpt();
  for (const side of [-1,1]) {
    for(let i=0;i<3;i++) {
      const z=.11-i*.14, root=[side*.24,.25,z], knee=[side*(.44+i*.026),.22,z-.05], foot=[side*(.52+i*.02),.025,z+.09];
      b.hinge(root,side*(i%2?2:-2));
      b.rod(root,knee,.061,.043,brass); b.rod(knee,foot,.047,.012,ink);
    }
    b.fixed();
    const p = [side*.29,.235,.14];
    b.hinge(p,side*2);
    b.rod(p,[side*.46,.31,.27],.07,.055,ink);
    b.shell(brass,[side*.48,.35,.31],[.12,.12,.12]);
    b.rod([side*.55,.39,.29],[side*.57,.51,.39],.087,.015,gold);
    b.rod([side*.45,.39,.32],[side*.49,.49,.39],.055,.01,pearl);
    b.fixed();
  }
  b.shell(ink,[0,.29,-.035],[.36,.25,.37]);
  b.gem(brass,[0,.37,-.04],[.39,.24,.39]);
  b.gem(gold,[0,.435,-.09],[.31,.20,.33]);
  b.gem('#ef8d46',[0,.52,-.15],[.20,.124,.21]);
  b.rod([0,.60,-.15],[0,.49,.17],.024,.037,brass);
  b.shell(iron,[0,.30,.25],[.23,.135,.15]);
  for(const side of [-1,1]) {
    b.shell(aqua,[side*.113,.355,.372],[.063,.070,.037]);
    b.shell(ink,[side*.113,.354,.398],[.022,.039,.015]);
  }
  return b.finish();
}

function summoner() {
  const b = sculpt();
  b.lathe([[.21,.55],[.51,.55],[.56,.66],[.40,.77],[.32,1.06],[.19,1.26],[.10,1.26]],brass);
  b.lathe([[.54,.56],[.57,.60],[.55,.66],[.52,.68]],gold);
  b.lathe([[.435,.724],[.407,.76],[.40,.78]],petrol);
  b.lathe([[.365,.88],[.347,.94]],gold);
  b.shell(ink,[0,.55,0],[.49,.085,.49]);
  b.hinge([0,.54,0],3);
  b.rod([0,.55,0],[0,.32,.10],.055,.045,brass);
  b.gem(aqua,[0,.26,.12],[.14,.17,.14]);
  b.fixed();
  for(const side of [-1,1]){
    const p=[side*.34,.9,0]; b.hinge(p,side);
    b.rod(p,[side*.64,.82,.05],.049,.031,gold);
    b.rod([side*.64,.82,.05],[side*.72,.6,.10],.033,.012,iron);
    b.gem(aqua,[side*.72,.60,.12],[.09,.18,.09]);
    b.fixed();
    b.rod([side*.10,1.22,0],[side*.19,1.43,0],.06,.040,ink);
    b.rod([side*.19,1.43,0],[0,1.58,.02],.04,.025,gold);
  }
  b.gem(petrol,[0,.93,.35],[.28,.225,.105]);
  b.gem(pearl,[0,.951,.424],[.17,.09,.06]);
  b.gem(ink,[0,.95,.48],[.055,.078,.027]);
  b.gem(aqua,[0,1.38,0],[.12,.17,.10]);
  return b.finish();
}

function ram() {
  const b=sculpt();
  for(const side of [-1,1]){
    for(const forward of [-1,1]){
      const z=forward*.29,p=[side*.205,.48,z]; b.hinge(p,side*forward*2);
      const knee=[side*.27,.26,z-forward*.06];
      b.rod(p,knee,.10,.088,iron);b.rod(knee,[side*.29,.092,z+forward*.027],.073,.05,gold);
      b.gem(ink,[side*.29,.075,z+forward*.065],[.10,.085,.126]); b.fixed();
    }
  }
  b.shell(petrol,[0,.61,-.07],[.34,.32,.52]);
  b.gem(aqua,[0,.69,-.09],[.35,.33,.49]);
  b.gem(blue,[0,.82,-.25],[.21,.22,.29]);
  b.gem(gold,[0,.90,.06],[.24,.105,.26]);
  b.gem(iron,[0,.75,.36],[.257,.30,.285]);
  b.gem(pearl,[0,.80,.50],[.15,.24,.17]); b.gem(ink,[0,.64,.61],[.13,.10,.11]);
  for(const side of [-1,1]) {
    const root=[side*.13,.91,.33], top=[side*.38,1.16,.245], back=[side*.56,1.035,.16], tip=[side*.48,.87,.30];
    b.rod(root,top,.113,.099,gold); b.rod(top,back,.101,.081,'#e6ce8f');
    b.rod(back,tip,.081,.041,brass); b.rod(tip,[side*.38,.93,.42],.043,.007,pearl);
    b.gem(rose,[side*.163,.824,.51],[.067,.072,.042]);
  }
  return b.finish();
}

function jointMaterial(wingTexture = null) {
  const material = new THREE.MeshPhongMaterial({vertexColors:true, side:THREE.DoubleSide, shininess:27,
    specular:'#454c61', map:wingTexture, alphaTest:wingTexture ? .35 : 0, alphaToCoverage:!!wingTexture});
  material.onBeforeCompile = shader => {
    shader.vertexShader = `
      attribute vec4 corridorJoint;
      attribute vec4 corridorPose;
      varying vec2 corridorTint;
      vec3 animateCorridorJoint(vec3 v) {
        float kind = abs(corridorJoint.w);
        if (kind < .5) return v;
        float side = sign(corridorJoint.w);
        if (kind > 3.5) {
          float selected=step(.001,side*corridorPose.y);
          float phase=abs(corridorPose.y);
          float lift=phase<=1. ? smoothstep(0.,1.,phase) : 1.-smoothstep(1.,1.65,phase);
          float swing=phase<=1. ? -.18*lift : sin((phase-1.)*3.14159)*.91;
          float a=side*(.042*corridorPose.x+lift*.78*selected);
          v.xy=vec2(cos(a)*v.x-sin(a)*v.y,sin(a)*v.x+cos(a)*v.y);
          a=side*swing*selected;
          v.xz=vec2(cos(a)*v.x-sin(a)*v.z,sin(a)*v.x+cos(a)*v.z);
        } else if (kind < 1.5) {
          float flap = side * (corridorPose.x * .22 + corridorPose.y * .34);
          float fold = side * (.10 + corridorPose.x * .36 - corridorPose.y * .22);
          float a = cos(flap), b = sin(flap);
          v.xy = vec2(a*v.x-b*v.y,b*v.x+a*v.y);
          a=cos(fold); b=sin(fold);
          v.xz = vec2(a*v.x+b*v.z,-b*v.x+a*v.z);
        } else {
          float angle = corridorPose.x * side * (kind > 2.5 ? .72 : .43);
          float a = cos(angle), b = sin(angle);
          v.yz = vec2(a*v.y-b*v.z,b*v.y+a*v.z);
        }
        return v;
      }
    ` + shader.vertexShader;
    shader.vertexShader = shader.vertexShader
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=animateCorridorJoint(objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed=corridorJoint.xyz+animateCorridorJoint(transformed-corridorJoint.xyz); corridorTint=corridorPose.zw;');
    if (wingTexture) {
      // Solid sculpted body parts have sentinel UVs. Both wings and the body
      // stay in the existing single instanced draw, including reflections.
      shader.fragmentShader = shader.fragmentShader.replace('#include <map_fragment>',
        'if (vMapUv.x >= 0.) {\n#include <map_fragment>\n}');
    }
    shader.fragmentShader = 'varying vec2 corridorTint;\n' + shader.fragmentShader;
    shader.fragmentShader = shader.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.36,.74,.88),corridorTint.y*.63);
      diffuseColor.rgb = mix(diffuseColor.rgb,vec3(1.,.89,.64),corridorTint.x);
    `);
  };
  material.customProgramCacheKey = () => wingTexture ? 'a1-painted-queen-joints' : 'w15-ward-limb-joints';
  return material;
}

const speciesNames = {sporer:'绒灯孢手',arbalest:'棱镜弩蛾',needle:'发条针手',moth:'碎镜飞蛾',crab:'铜螯爬虫',summoner:'唤潮铜铃',charger:'棱角晶羊',warden:'镜翅蛾后',
  thorn:'角冠菇卫',bloom:'绽瓣菇卫',regent:'花园守卫',lancer:'执针卫',cantor:'双铃铸卫',mite:'走针甲虫',tick:'摆翼机蛾',king:'失拍钟王',mallet:'巡桥槌卫',maul:'铜槌重卫'};
const builders={sporer:()=>rangedCreature(sculpt,1),arbalest:()=>rangedCreature(sculpt,2),needle:()=>rangedCreature(sculpt,3),moth,crab,summoner,charger:ram,warden:()=>moth(true),
  thorn:()=>thornWarden(sculpt),bloom:()=>thornWarden(sculpt,true),regent:()=>gardenRegent(sculpt),
  lancer:()=>clockSentry(sculpt),cantor:()=>clockSentry(sculpt,true),mite:()=>clockMite(sculpt),tick:()=>clockMite(sculpt,true),king:()=>clockRegent(sculpt),mallet:()=>malletGuard(sculpt),maul:()=>malletGuard(sculpt,true)};
const capacities={sporer:8,arbalest:8,needle:8,moth:48,crab:48,summoner:10,charger:10,warden:10,thorn:8,bloom:8,regent:2,lancer:10,cantor:10,mite:48,tick:48,king:2,mallet:8,maul:8};
const shadowSizes={sporer:.72,arbalest:.86,needle:.72,moth:.72,crab:.91,summoner:1.21,charger:1.25,warden:1.91,reflection:.65,
  thorn:1.02,bloom:1.0,regent:2.04,lancer:1.06,cantor:1.08,king:1.99,mite:.59,tick:.63,mallet:1.07,maul:1.07};
function faction(e,chapter,wardRun) {
  if(e.rangedCaster)return chapter===1?'sporer':chapter===2?'arbalest':'needle';
  if(e.wardId) {
    if(chapter===1)return e.wardMove==='rush'?'thorn':'bloom';
    if(chapter===2)return e.wardMove==='rush'?'charger':e.wardMove==='pulse'?'mallet':'summoner';
    return e.wardMove==='chime'?'cantor':e.wardMove==='pulse'?'maul':'lancer';
  }
  if(chapter===2)return e.chapterRole || (e.type==='sprout'?'crab':'moth');
  if(!wardRun)return null;
  if(chapter===1)return e.combatRank==='boss'?'regent':e.combatRank==='elite'?'thorn':null;
  if(chapter===3)return e.combatRank==='boss'?'king':e.combatRank==='elite'?'cantor':e.type==='sprout'?'mite':'tick';
  return null;
}

export function createCorridorCreatures({scene,toWorld,queenWingTexture=null}) {
  const group=new THREE.Group();
  group.name='琉璃回廊生物';
  group.position.copy(toWorld(0,0,0));
  const right=toWorld(1,0,0).sub(group.position).normalize(), front=toWorld(0,1,0).sub(group.position).normalize();
  group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right,new THREE.Vector3(0,1,0),front));
  group.visible=false;scene.add(group);
  const pools = new Map(), dummy = new THREE.Object3D();
  const facing = new Map(), present = new Set(), counts = {};
  let material, paintedMaterial, snapshot, chapter, wardRun, time=0, dropped=0, drawCalls=0, triangles=0;
  function pool(kind) {
    if (pools.has(kind)) return pools.get(kind);
    const painted=kind==='warden' && !!queenWingTexture;
    const geo=painted ? moth(true,true) : builders[kind](), capacity=capacities[kind];
    const pose = new THREE.InstancedBufferAttribute(new Float32Array(capacity*4),4).setUsage(THREE.DynamicDrawUsage);
    geo.setAttribute('corridorPose',pose);
    const surface = painted ? (paintedMaterial ??= jointMaterial(queenWingTexture)) : (material ??= jointMaterial());
    const mesh = new THREE.InstancedMesh(geo,surface,capacity);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mesh.name=speciesNames[kind];mesh.count=0;mesh.frustumCulled=false;group.add(mesh);
    const p = {mesh,pose,capacity,triangles:geo.attributes.position.count/3};
    pools.set(kind,p);
    return p;
  }
  function begin(s,now) {
    snapshot=s;time=now;
    chapter=s.chapterInfo?.number;
    wardRun=Boolean(s.chapterInfo?.exploration?.seals?.[0]?.guardTotal);
    group.visible=chapter===2 || wardRun;
    for(const p of pools.values()) p.mesh.count=0;
    for(const k of Object.keys(counts)) counts[k]=0;
    present.clear();drawCalls=triangles=dropped=0;
  }
  function draw(e,scale,death,flash,windup) {
    if (!group.visible) return false;
    const role=faction(e,chapter,wardRun), kind=role==='reflection'?'warden':role;
    const p=pool(kind), index=p.mesh.count;
    if(index>=p.capacity){dropped++;return true;}
    const frozen=(e.frozenT||0)>0;
    const hover=kind==='arbalest'||kind==='moth'||kind==='warden'||kind==='summoner', wave=kind==='warden'?3.65:kind==='summoner'?4.25:8;
    const swing = frozen ? 0 : Math.sin(time*wave + e.id*2.3)*(e.rangedAiming?.18:1);
    let tension=windup;
    const casterAim=e.rangedCaster && snapshot.rangedShots?.find(shot=>shot.ownerId===e.id&&shot.phase==='aim');
    const aimed=casterAim || (e.wardMove==='rush' && e.wardTell ? e.wardTell : snapshot.chapterInfo.charge?.enemyId===e.id ? snapshot.chapterInfo.charge : null);
    if(e.wardTell)tension=e.wardTell.phase==='warning'?.84:-.35;
    const ray=kind==='warden' && snapshot.chapterInfo.rays?.find(r=>r.ownerId===e.id);
    if (ray) tension=ray.phase==='warning'?.92:-.45;
    if (aimed) tension=aimed.phase==='warning'?.92:-.28;
    if (casterAim) tension=.65+.35*(1-casterAim.remaining/casterAim.duration);
    const noted=facing.get(e.id);
    const heading=aimed ? Math.atan2(aimed.toX-aimed.fromX,aimed.toY-aimed.fromY)
      : Math.atan2(e.dirX||0,e.dirY??1);
    // A moth banks toward the caster but keeps both ocelli in view. The ram
    // points exactly down its locked attack lane, including the backswing.
    const frontal=hover||kind==='regent'||kind==='king'||kind==='cantor'||kind==='lancer'||kind==='bloom'||kind==='maul'||kind==='mallet';
    let angle=frontal && !e.rangedCaster?Math.sin(heading)*(kind==='warden'?.34:.46):heading;
    if (noted && !aimed) {
      const delta=Math.atan2(Math.sin(angle-noted.angle),Math.cos(angle-noted.angle));
      angle=noted.angle + delta * clamp((time-noted.time)*12);
    }
    if (!death) { facing.set(e.id,{angle,time});present.add(e.id); }
    const bossScale=kind==='regent'||kind==='king'?1.23:kind==='warden'&&wardRun?1.16:1;
    const size=scale*(role==='reflection'?.36:e.rangedCaster?1.14:bossScale);
    const lift=hover?(frozen?0:.035+.032*swing):.012*Math.abs(swing);
    dummy.position.set(e.x,lift*size,e.y);
    dummy.rotation.set(aimed?tension*.16:0,angle,hover?.038*swing:0,'YXZ');
    dummy.scale.set(size,size*(1-.48*death-.07*tension),size);
    dummy.updateMatrix();p.mesh.setMatrixAt(index,dummy.matrix);
    let limb=tension;
    if(kind==='regent'){
      const call=e.wardTell;
      limb=call ? (call.side||1)*((call.phase==='strike'?1:.07)+(1-call.remaining/call.duration)*(call.phase==='strike'?1:.93)) : 0;
    }
    p.pose.setXYZW(index,swing,limb,flash,role==='reflection'?.86:Number(frozen));
    p.mesh.count++;counts[role]=(counts[role]||0)+1;
    return true;
  }
  function finish(){
    for(const p of pools.values()) {
      const n=p.mesh.count;p.mesh.visible=group.visible && n>0;
      if (!p.mesh.visible) continue;
      p.pose.clearUpdateRanges();p.pose.addUpdateRange(0,n*4);p.pose.needsUpdate=true;
      p.mesh.instanceMatrix.clearUpdateRanges();p.mesh.instanceMatrix.addUpdateRange(0,n*16);
      p.mesh.instanceMatrix.needsUpdate=true;
      drawCalls++;triangles+=p.triangles*n;
    }
    for(const id of facing.keys()) if (!present.has(id)) facing.delete(id);
  }
  function reset(){group.visible=false;facing.clear();present.clear();for(const p of pools.values()) p.mesh.count=0;}
  function dispose(){
    group.removeFromParent();for(const p of pools.values()){p.mesh.geometry.dispose();p.mesh.dispose();}
    material?.dispose();paintedMaterial?.dispose();queenWingTexture?.dispose();pools.clear();
  }
  return {begin,draw,finish,reset,dispose,shadowSize:e=>group.visible?shadowSizes[faction(e,chapter,wardRun)]:null,
    snapshot:()=>({visible:group.visible,counts:{...counts},drawCalls,triangles,dropped,
      queenWing:queenWingTexture ? 'painted' : 'stock', queenTriangles:pools.get('warden')?.triangles||0})};
}
