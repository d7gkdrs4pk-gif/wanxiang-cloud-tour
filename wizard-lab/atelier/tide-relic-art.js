import * as THREE from 'three';

const stone = '#365965', bronze = '#976340', brass = '#ecc585', ink = '#193d51';
const glazes = {
  prism: ['#225571', '#38b7b3', '#8ff6cf', '#f2ffd1'],
  wheel: ['#865031', '#e79a49', '#ffe18e', '#ffffd6'],
  bell: ['#53416e', '#a66fb0', '#ffb5cf', '#fff0de'],
};
const ids = Object.keys(glazes);
const full = 2 * Math.PI;
function pedestal(b, top, bottom, h, y, color, sides = 10, x = 0, z = 0) {
  b.put(new THREE.CylinderGeometry(top, bottom, h, sides), color, [x,y,z]);
}

// The girdle is wider than the crown. Alternating cuts keep the stones legible
// against the variegated floor even on renderers with bloom/shadows disabled.
function jewel(b, id, x, y, z, size, lean = 0) {
  const colors = glazes[id], n = 6;
  const point = (i, radius, height) => {
    const a = full*i/n + .28;
    return [x + size*(radius*Math.cos(a) + lean*height), y + size*height, z + size*radius*Math.sin(a)];
  };
  for (let i = 0; i < n; i++) {
    const left = point(i,.38,.28), right = point(i+1,.38,.28);
    b.panel([point(i,0,-.38),left,right], colors[(i+1)%2]);
    b.panel([left,point(i,0,1.04),right], colors[[3,2,1,0,1,2][i]]);
  }
}

function landmark(batch, id) {
  pedestal(batch,.82,.94,.13,.10,ink);
  pedestal(batch,.83,.85,.085,.204,bronze);
  pedestal(batch,.69,.80,.095,.293,stone);
  pedestal(batch,.56,.63,.07,.366,glazes[id][0]);
  batch.ring(0,.4,0,.53,.035,brass);
  if (id === 'prism') {
    for (const [x,z,size,lean] of [[-.46,-.15,.66,-.32],[.37,-.24,.87,.32],[.58,.07,.42,.43]]) {
      jewel(batch,id,x,.57,z,size,lean);
    }
  } else if (id === 'wheel') {
    const z=-.32, h=.91, x=.65;
    for (const side of [-1,1]) batch.rod([x+side*.34,.26,z],[x,h,z],.085,stone,6);
    batch.ring(x,h,z,.56,.078,brass,[0,0,0]);
    for (let i=0;i<6;i++) {
      const a=i*full/6;
      batch.rod([x,h,z],[x+.56*Math.cos(a),h+.56*Math.sin(a),z],.051,bronze,5);
      batch.put(new THREE.BoxGeometry(.27,.12,.22),glazes.wheel[1],
        [x+.59*Math.cos(a),h+.59*Math.sin(a),z],[0,0,a+.62]);
    }
    batch.put(new THREE.SphereGeometry(.12,7,4),brass,[x,h,z+.10]);
  } else {
    const z=-.39, x=-.55;
    for (const side of [-1,1]) {
      batch.rod([x+side*.46,.17,z],[x+side*.47,1.24,z],.091,stone,6);
      batch.rod([x+side*.47,1.24,z],[x+side*.31,1.76,z],.078,brass,6);
    }
    batch.rod([x-.35,1.74,z],[x+.35,1.74,z],.078,brass,8);
    pedestal(batch,.14,.21,.36,1.39,glazes.bell[0],8,x,z);
    pedestal(batch,.20,.38,.27,1.11,brass,8,x,z);
    pedestal(batch,.34,.37,.065,.96,bronze,8,x,z);
    batch.put(new THREE.SphereGeometry(.113,7,4),glazes.bell[2],[x,.88,z]);
  }
}

const direction = angle => [Math.sin(angle), Math.cos(angle)];
function sector(b, index, filled) {
  const center = index*full/3;
  const polar = (a,r,y) => [Math.sin(a)*r,y,Math.cos(a)*r];
  const colors=glazes[ids[index]];
  for (let i=0;i<4;i++) {
    const a=center-.85+i*.425, c=a+.425;
    const y=filled ? .325 : .281;
    b.panel([polar(a,.34,y),polar(c,.34,y),polar(c,.84,y),polar(a,.84,y)],
      filled?colors[[1,2,1,0][i]]:ink);
    if (filled) {
      b.panel([polar(a,.49,y+.009),polar(c,.77,y+.009),polar(c,.82,y+.009)],colors[3]);
    }
  }
}
function altar(b) {
  pedestal(b,1.17,1.29,.12,.095,ink,12);
  pedestal(b,1.12,1.20,.082,.187,bronze,12);
  pedestal(b,1.04,1.11,.055,.250,stone,12);
  b.ring(0,.299,0,.94,.039,brass);
  pedestal(b,.285,.32,.10,.31,bronze,8);
  pedestal(b,.17,.24,.11,.405,'#90a89d',6);
  for (let i=0;i<3;i++) {
    sector(b,i,false);
    const [x,z]=direction((i+.5)*full/3);
    b.rod([x*.30,.30,z*.30],[x*.92,.30,z*.92],.046,brass,5);
    pedestal(b,.11,.145,.11,.32,brass,5,x*1.04,z*1.04);
  }
}

function softFootprints(parent, locations) {
  const canvas=document.createElement('canvas'); canvas.width=canvas.height=64;
  const ctx=canvas.getContext('2d'), gradient=ctx.createRadialGradient(32,32,7,32,32,32);
  gradient.addColorStop(0,'rgba(14,38,52,.55)'); gradient.addColorStop(.58,'rgba(14,38,52,.36)');
  gradient.addColorStop(1,'rgba(14,38,52,0)'); ctx.fillStyle=gradient;ctx.fillRect(0,0,64,64);
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
  const material=new THREE.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,toneMapped:false});
  const mesh=new THREE.InstancedMesh(new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),material,locations.length);
  const obj=new THREE.Object3D();
  locations.forEach((p,i)=>{
    const r=i===locations.length-1?3.6:2.65;
    obj.position.set(p.x+.15,.025,p.y+.11);obj.scale.set(r,1,r*.93);obj.updateMatrix();mesh.setMatrixAt(i,obj.matrix);
  });
  mesh.renderOrder=-1;parent.add(mesh);
  return texture;
}

export function createTideRelicArt(parent, batchFactory, data) {
  const root=new THREE.Group();parent.add(root);root.name='潮印 · 三处遗物与祭台';
  const stoneMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide});
  const enamel=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const wash=new THREE.MeshBasicMaterial({color:'#bbffdf',transparent:true,opacity:.75,depthWrite:false,toneMapped:false});
  const rippleGeometry=new THREE.RingGeometry(.91,1,32).rotateX(-Math.PI/2);
  const texture=softFootprints(root,[...data.shards,data.altar]);
  function ring(parent) {const obj=new THREE.Mesh(rippleGeometry,wash);obj.visible=false;parent.add(obj);return obj;}
  const sites=new Map();
  for(const shard of data.shards) {
    const group=new THREE.Group();group.position.set(shard.x,0,shard.y);root.add(group);
    const base=batchFactory();landmark(base,shard.id);group.add(base.finish(shard.name,stoneMat));
    const cut=batchFactory();jewel(cut,shard.id,0,0,0,.80,.08);
    const gem=cut.finish(shard.name+' · 悬浮印片',enamel);group.add(gem);
    sites.set(shard.id,{group,gem,ripple:ring(group)});
  }
  const plate=new THREE.Group();plate.position.set(data.altar.x,0,data.altar.y);root.add(plate);
  const base=batchFactory();altar(base);plate.add(base.finish('三槽共鸣盘',stoneMat));
  const inserts=ids.map((id,i)=>{
    const cut=batchFactory();sector(cut,i,true);
    const tile=cut.finish(id+' · 归位釉片',enamel);plate.add(tile);return tile;
  });
  const crown=batchFactory();jewel(crown,'prism',0,0,0,.71);
  const beacon=crown.finish('合拢的潮印',enamel);plate.add(beacon);
  const wave=ring(plate);
  let filled=0;
  function update(data, time, player) {
    root.visible=Boolean(data);
    if(!data)return;
    filled=0;
    for(const shard of data.shards) {
      const {gem,ripple}=sites.get(shard.id),i=ids.indexOf(shard.id);
      const age=shard.collected?Math.max(0,time-shard.collectedAt):Infinity;
      inserts[i].visible=shard.collected;
      if(shard.collected)filled++;
      gem.visible=!shard.collected || age<.54;
      if(gem.visible) {
        const t=shard.collected?Math.min(1,age/.54):0;
        const offset=shard.id==='bell' ? .24 : shard.id==='wheel' ? -.24 : 0;
        gem.position.set(offset*(1-t)+(player.x-shard.x)*t,1.30+.095*Math.sin(time*2.6+i)+Math.sin(t*Math.PI)*.53,(player.y-shard.y)*t);
        gem.rotation.y=time*1.28+i;gem.scale.setScalar(1-t*t);
      }
      ripple.visible=age<.57;
      if(ripple.visible){ripple.position.y=.421;ripple.scale.setScalar(.28+age*2.46);}
    }
    beacon.visible=filled===3;wave.visible=false;
    if(beacon.visible) {
      const t=time-data.summonedAt;
      beacon.position.y=.88+.075*Math.sin(time*3.1);beacon.rotation.y=time*1.3;
      const summonWave=data.summoned && t>=0 && t<1.45;
      if(!data.summoned||summonWave) {
        wave.visible=true;wave.position.y=.34;
        wave.scale.setScalar(summonWave?1.03+t*2.95:1.15+.08*Math.sin(time*4.2));
      }
    }
  }
  function dispose() {
    root.removeFromParent();
    const materials=new Set(),geometries=new Set();
    root.traverse(obj=>{
      if(obj.isInstancedMesh)obj.dispose();
      if(obj.material)materials.add(obj.material);
      if(obj.geometry)geometries.add(obj.geometry);
    });
    materials.forEach(m=>m.dispose());geometries.forEach(g=>g.dispose());texture.dispose();
  }
  return {update,dispose,snapshot:()=>root.visible?{sites:sites.size,filled,beacon:beacon.visible}:null};
}
