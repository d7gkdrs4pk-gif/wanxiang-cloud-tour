// These counters come from the greenhouse encounter's resolved combat hits.
// They are independent of the currently equipped chain and of render cadence.
export const ORDER_STAMPS = [
  {id:'pursuit',name:'逐花',order:'火 → 风',target:2,description:'让追敌的火龙卷烧到两名花庭射手。'},
  {id:'crossfire',name:'穿行',order:'风 → 火',target:3,description:'让同一股贴地火线烧穿三名石径追兵。'},
];
const prefix='wanxiang.wizard.grimoire.v1.stamps.';
const noStamps=Object.freeze([]);

export function createGrimoireMastery(storage) {
  const earned=new Set(), unsaved=new Set();
  let progress={pursuit:0,crossfire:0}, newInRun=[], persistent=false;

  function sync() {
    try {
      const store=storage===undefined?globalThis.localStorage:storage;
      persistent=Boolean(store && typeof store.setItem==='function');
      if(!persistent)return;
      for(const {id} of ORDER_STAMPS){
        const key=prefix+id;
        if(store.getItem(key)==='1'){
          earned.add(id);
          unsaved.delete(id);
        }else if(unsaved.has(id)){
          store.setItem(key,'1');
          if(store.getItem(key)==='1')unsaved.delete(id);
          else persistent=false;
        }
      }
    }catch{persistent=false;}
  }

  // Never touch storage during a combat frame unless a new stamp is awarded.
  function beginRun() {
    progress={pursuit:0,crossfire:0};newInRun=[];sync();
  }
  function update(encounter) {
    if(!encounter)return noStamps;
    progress.pursuit=Math.max(progress.pursuit,Math.min(2,encounter.vortexBest||0));
    progress.crossfire=Math.max(progress.crossfire,Math.min(3,encounter.streamBest||0));
    if((earned.has('pursuit')||!encounter.vortexMastered) && (earned.has('crossfire')||!encounter.mastered))return noStamps;
    sync(); // Another tab may already have recorded the same discovery.
    const newly=[];
    for(const {id} of ORDER_STAMPS){
      const resolved=id==='pursuit'?encounter.vortexMastered:encounter.mastered;
      if(!resolved || earned.has(id))continue;
      earned.add(id);unsaved.add(id);newInRun.push(id);newly.push(id);
    }
    if(newly.length)sync();
    return newly;
  }
  function view() {
    return {earned:[...earned],newInRun:[...newInRun],progress:{...progress},persistent};
  }
  beginRun();
  return {beginRun,update,view};
}
