import base64,hashlib

def start_actual_audio(q):
 audio=q.evaluate('''()=>{
  if(typeof __FOREST.audioStream!=='function')return{available:false,reason:'Build does not expose the actual WebAudio capture stream'};
  try{const stream=__FOREST.audioStream(),tracks=stream?.getAudioTracks?.()||[];
   if(!tracks.length)return{available:false,reason:'Actual audio stream has no audio track',state:__FOREST.audioState?.()};
   const mime=['audio/webm;codecs=opus','audio/webm','audio/mp4'].find(m=>MediaRecorder.isTypeSupported(m));
   if(!mime)return{available:false,reason:'No supported MediaRecorder audio format',state:__FOREST.audioState?.()};
   const recorder=new MediaRecorder(stream,{mimeType:mime}),chunks=[];
   window.__COMBAT_AUDIO={recorder,chunks,done:false,mime};recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};
   recorder.onstop=async()=>{const blob=new Blob(chunks,{type:mime}),reader=new FileReader();reader.onload=()=>{__COMBAT_AUDIO.dataURL=reader.result;__COMBAT_AUDIO.done=true};reader.readAsDataURL(blob)};
   const startPerformanceNow=performance.now();recorder.start(100);
   return{available:true,mime,startPerformanceNow,state:__FOREST.audioState?.()};
  }catch(e){return{available:false,reason:String(e),state:__FOREST.audioState?.()}}
 }''')
 if audio.get('available'):
  audio['calibration']=q.evaluate('''async()=>{
   const context=__FOREST.audioContext,capture=__FOREST.audioCaptureNode;
   if(!context||!capture)return{available:false,reason:'Capture-only marker getters unavailable'};
   const strip=document.createElement('div');strip.style.cssText='position:fixed;left:0;top:180px;width:100vw;height:24px;background:rgb(255,0,212);z-index:99999;pointer-events:none;display:none';document.body.append(strip);
   return await new Promise(resolve=>requestAnimationFrame(()=>{
    strip.style.display='block';const startPerformanceNow=performance.now(),startAudioTime=context.currentTime+.005;
    const oscillator=context.createOscillator(),gain=context.createGain();oscillator.frequency.value=1000;
    gain.gain.setValueAtTime(0,startAudioTime);gain.gain.linearRampToValueAtTime(.30,startAudioTime+.003);gain.gain.setValueAtTime(.30,startAudioTime+.070);gain.gain.linearRampToValueAtTime(0,startAudioTime+.080);
    oscillator.connect(gain);gain.connect(capture);oscillator.start(startAudioTime);oscillator.stop(startAudioTime+.085);
    setTimeout(()=>{strip.remove();oscillator.disconnect();gain.disconnect();resolve({available:true,startPerformanceNow,startAudioTime,toneHz:1000,peak:.30,domRect:[0,180,innerWidth,24],captureOnly:true,connectedToHardware:false,excludedFromDeliveredClip:true,syntheticRecordingMarkerNotGameSound:true})},180);
   }));
  }''')
 return audio

def stop_actual_audio(q,out,audio,movie_start_perf):
 if audio.get('available'):
  audio['endState']=q.evaluate('__FOREST.audioState?.()');q.evaluate('__COMBAT_AUDIO.recorder.stop()');q.wait_for_function('__COMBAT_AUDIO.done',timeout=10000)
  encoded=q.evaluate('__COMBAT_AUDIO.dataURL');body=base64.b64decode(encoded.split(',',1)[1]);ext='m4a'if'audio/mp4'in audio['mime']else'webm';file=out/('actual-game-audio.'+ext);file.write_bytes(body)
  audio.update({'rawPath':str(file),'bytes':len(body),'SHA256':hashlib.sha256(body).hexdigest(),'movieStartPerformanceNow':movie_start_perf,'trimStartSeconds':(movie_start_perf-audio['startPerformanceNow'])/1000,'originalSpeed':True,'generatedOffline':False})
 return audio
