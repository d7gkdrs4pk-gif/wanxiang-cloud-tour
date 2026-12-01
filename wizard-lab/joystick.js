// Adapted from this project's forest-sample/joystick.js for the wizard preview.
// A gesture belongs to one finger. Coordinates stay relative to the actual
// press, so an off-centre press cannot bias a later drag towards the top.
export function createJoystick({element,knob,input,canStart,onStart}) {
  let gesture=null;
  const supportsTouch='ontouchstart' in window;
  const prevent=e=>{if(e.cancelable)e.preventDefault();};
  function release(){
    const previous=gesture;gesture=null;
    if(previous?.kind==='pointer'&&element.hasPointerCapture?.(previous.id))element.releasePointerCapture(previous.id);
    input.x=input.y=0;input.active=false;
    element.classList.remove('active');
    knob.style.transform='translate(0,0)';
  }
  function begin(kind,id,x,y){
    if(gesture||!canStart()||!Number.isFinite(x)||!Number.isFinite(y))return false;
    const rect=element.getBoundingClientRect();
    gesture={kind,id,x,y,scaleX:rect.width/element.offsetWidth||1,scaleY:rect.height/element.offsetHeight||1};
    input.x=input.y=0;input.active=true;
    element.classList.add('active');
    knob.style.transform='translate(0,0)';
    onStart();
    return true;
  }
  function move(x,y){
    if(!gesture||!Number.isFinite(x)||!Number.isFinite(y))return;
    const dx=(x-gesture.x)/gesture.scaleX,dy=(y-gesture.y)/gesture.scaleY;
    const length=Math.hypot(dx,dy),radius=Math.max(12,(element.clientWidth-knob.offsetWidth)/2),dead=4;
    const amount=Math.max(0,Math.min(1,(length-dead)/(radius-dead)));
    input.x=length?dx/length*amount:0;
    input.y=length?dy/length*amount:0;
    const clamp=length>radius?radius/length:1;
    knob.style.transform=`translate(${dx*clamp}px,${dy*clamp}px)`;
  }
  const find=(list,id)=>Array.from(list).find(t=>t.identifier===id);
  // Native touch events avoid relying on mobile pointer capture outside the
  // pad. Pointer events remain the mouse/pen and non-TouchEvent fallback.
  element.addEventListener('touchstart',e=>{
    const touch=e.changedTouches[0];
    if(!touch)return;
    if(begin('touch',touch.identifier,touch.clientX,touch.clientY)||gesture?.kind==='touch')prevent(e);
  },{passive:false});
  window.addEventListener('touchmove',e=>{
    if(gesture?.kind!=='touch')return;
    const touch=find(e.touches,gesture.id);
    if(touch){prevent(e);move(touch.clientX,touch.clientY);}else release();
  },{passive:false});
  const endTouch=e=>{
    if(gesture?.kind!=='touch')return;
    if(find(e.changedTouches,gesture.id)||!find(e.touches,gesture.id)){prevent(e);release();}
  };
  window.addEventListener('touchend',endTouch,{passive:false});
  window.addEventListener('touchcancel',endTouch,{passive:false});
  element.addEventListener('pointerdown',e=>{
    if(e.pointerType==='touch'&&supportsTouch)return;
    if(e.button!==0)return;
    if(!begin('pointer',e.pointerId,e.clientX,e.clientY))return;
    prevent(e);
    try{element.setPointerCapture(e.pointerId);}catch{/* Window listeners still track it. */}
  });
  window.addEventListener('pointermove',e=>{
    if(gesture?.kind==='pointer'&&e.pointerId===gesture.id){prevent(e);move(e.clientX,e.clientY);}
  });
  const endPointer=e=>{if(gesture?.kind==='pointer'&&e.pointerId===gesture.id)release();};
  window.addEventListener('pointerup',endPointer);
  window.addEventListener('pointercancel',endPointer);
  element.addEventListener('lostpointercapture',endPointer);
  window.addEventListener('blur',release);
  window.addEventListener('resize',release);
  window.visualViewport?.addEventListener('resize',release);
  document.addEventListener('visibilitychange',release);
  return {release,snapshot:()=>({active:!!gesture,backend:gesture?.kind||null,id:gesture?.id??null,origin:gesture?[gesture.x,gesture.y]:null,radius:Math.max(12,(element.clientWidth-knob.offsetWidth)/2),x:input.x,y:input.y})};
}
