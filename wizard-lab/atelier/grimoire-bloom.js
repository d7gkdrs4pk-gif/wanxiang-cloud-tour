// A short victory beat on the frozen gameplay camera. Pane vertices follow the
// sloping greenhouse roof; the flower opens at the altar, or the fallen foe
// when the player finishes an encounter far from the central building.
const palette = {
  ice: ['#314e68','#688fbd','#97e4ec','#f0ffff'],
  fire: ['#863851','#d35b41','#ffad59','#fff1a8'],
  wind: ['#285d5e','#4caa90','#b2e5a9','#fcffe1'],
};
const TAU = 2*Math.PI;
const clamp = x=>Math.max(0,Math.min(1,x));

export function createGrimoireBloom({THREE,scene,camera,renderer,toWorld}, s, finalChain, fall) {
  const colors=(palette[finalChain[0]]||palette.ice).map(c=>new THREE.Color(c));
  const centerColors=finalChain.length>1?(palette[finalChain[1]]||palette.ice).map(c=>new THREE.Color(c)):colors;
  const stem=new THREE.Color('#336956'),gold=new THREE.Color('#f9cc77');
  const positions=new Float32Array(720*3), tint=new Float32Array(720*3);
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(positions,3).setUsage(THREE.DynamicDrawUsage));
  geometry.setAttribute('color',new THREE.BufferAttribute(tint,3).setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,toneMapped:false});
  const mesh=new THREE.Mesh(geometry,material); mesh.frustumCulled=false;mesh.name='温室结花';scene.add(mesh);
  const point=new THREE.Vector3(), altar=s.chapterInfo?.exploration?.altar;
  const inView=site=>{
    if(!site)return false;
    const q=toWorld(site.x,site.y,.8,point).project(camera);
    return Math.abs(q.x)<.74 && Math.abs(q.y)<.78;
  };
  const site=inView(altar)?altar:inView(fall)?fall:s.player;
  let n=0;
  function face(a,b,c,color) {
    for(const v of [a,b,c]){
      toWorld(v[0],v[1],v[2],point).toArray(positions,n*3);
      color.toArray(tint,n*3);n++;
    }
  }
  function polar(angle,r,h,side=0){
    return [site.x+Math.cos(angle)*r-Math.sin(angle)*side,
      site.y+Math.sin(angle)*r+Math.cos(angle)*side,h];
  }
  // Each petal has a backbone, two translucent-looking facets and a bright
  // narrow lip, cut from the same colour family as the last spell hit.
  function flower(t) {
    const lift=.22+.66*clamp(t*3.2), open=clamp((t-.08)/.7);
    const eased=1-(1-open)**3;
    for(let ring=0;ring<2;ring++) {
      const count=ring?5:7,scale=ring?.66:1,paint=ring?centerColors:colors;
      const theta=(ring?.12:.20)+(ring?.85:1.14)*eased;
      for(let i=0;i<count;i++){
        const a=TAU*i/count+ring*.38,reach=scale*(1.46+(i%3)*.09),width=scale*(.16+.31*eased);
        const tipR=.1+Math.sin(theta)*reach;
        const tipH=lift+.09+Math.cos(theta)*reach;
        const base=polar(a,.10,lift),ridge=polar(a,tipR*.58,tipH+.05*scale);
        const left=polar(a,tipR*.57,tipH-.19*scale,width),right=polar(a,tipR*.57,tipH-.19*scale,-width);
        const shoulder=polar(a,tipR*.87,tipH-.015*scale,width*.78),heel=polar(a,tipR*.87,tipH-.015*scale,-width*.74);
        const tip=polar(a,tipR,tipH+.08*scale);
        face(base,left,ridge,paint[1]);face(base,ridge,right,paint[0]);
        face(left,shoulder,ridge,paint[2]);face(ridge,heel,right,paint[1]);
        face(shoulder,tip,ridge,paint[2]);face(ridge,tip,heel,paint[1]);
        face(ridge,tip,polar(a,tipR*.71,tipH+.073*scale,width*.16),paint[3]);
      }
    }
    for(let i=0;i<7;i++) {
      const a=TAU*i/7,b=TAU*(i+1)/7;
      const h=lift+.23,r=.16+.08*eased;
      face(polar(a,.07,.10),polar(b,.07,.10),polar(a,.09,lift),stem);
      face(polar(b,.07,.10),polar(b,.09,lift),polar(a,.09,lift),stem);
      face(polar(a,0,h+.22),polar(a,r,h),polar(b,r,h),i%2?gold:colors[3]);
      face(polar(a,r,h),polar(a,0,lift),polar(b,r,h),colors[1]);
    }
  }
  const houses=[[0,-6.5,1],[12,-16,.6],[-12,15,.6]];
  function lightPanes(t) {
    for(const [cx,cy,k] of houses)for(const side of [-1,1])for(let i=0;i<3;i++) {
      const wave=clamp((t-i*.083)*3.45);
      if(wave<.035)continue;
      const pane=(u,v)=>{
        const x=.81+(i+u)*1.73/3;
        return [cx+k*side*x,cy+k*.86*v,k*(1.82-(x-.81)*.23+.68*(1-v)+.043)];
      };
      const a=pane(.35,.83),b=pane(.16,.55),c=pane(.78,.15),d=pane(.85,.37);
      const glow=colors[0].clone().lerp(colors[2],wave*.9);
      face(a,b,c,glow);face(a,c,d,colors[1]);
    }
  }
  function draw(t) {
    n=0;flower(t);lightPanes(t);geometry.setDrawRange(0,n);
    geometry.attributes.position.needsUpdate=true;geometry.attributes.color.needsUpdate=true;
    renderer.render(scene,camera);
  }
  return {draw,anchor:{x:site.x,y:site.y},remove(){
    mesh.removeFromParent();geometry.dispose();material.dispose();
  }};
}
