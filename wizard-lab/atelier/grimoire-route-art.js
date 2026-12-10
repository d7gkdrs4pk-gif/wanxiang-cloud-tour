import * as THREE from 'three';

// Low stained-glass kerb inlays pick out the existing south path without
// introducing a new wall or narrowing its collision footprint.
export function createEncounterArt({scene,toWorld}) {
  const positions=[],colors=[];
  const vertex=new THREE.Vector3(),ink=new THREE.Color();
  function triangle(a,b,c,color) {
    ink.set(color);
    for (const [x,y,h] of [a,b,c]) {
      toWorld(x,y,h,vertex);
      positions.push(vertex.x,vertex.y,vertex.z);
      colors.push(ink.r,ink.g,ink.b);
    }
  }
  for (const y of [6.8,8.4,10,11.6]) {
    const center=.65*Math.sin(y*.18);
    for (const side of [-1,1]) {
      const x=center+side*.99;
      // A little brass spine runs through three facets. The point of each leaf
      // faces the arriving column; even in silhouette the two rows mark a lane.
      const tail=[x,y-.27,.042],left=[x-side*.14,y-.04,.046];
      const tip=[x+side*.04,y+.31,.05],right=[x+side*.17,y+.02,.045];
      const crest=[x+side*.015,y+.01,.11];
      triangle(tail,left,crest,'#6e956f');
      triangle(left,tip,crest,'#3d7874');
      triangle(tip,right,crest,'#9cbcb0');
      triangle(right,tail,crest,'#ab8655');
      triangle([x-.025,y-.23,.10],[x+.025,y-.23,.10],[x+side*.025,y+.24,.113],'#dfc081');
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.computeBoundingSphere();
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.name='石径纵队 · 两道铜嵌玻璃叶';mesh.visible=false;scene.add(mesh);
  return {
    update(s) {
      const road=s.grimoireEncounter;
      mesh.visible=Boolean(road && (road.stage==='walk' || road.stage==='lane' || (road.showcase && road.stage==='complete')));
    },
    reset() {mesh.visible=false;},
    dispose() {mesh.removeFromParent();geometry.dispose();material.dispose();},
  };
}
