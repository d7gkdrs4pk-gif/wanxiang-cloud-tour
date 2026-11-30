"""Export actual native public play; no offline SFX, speed or game-state changes."""
from pathlib import Path
import json,subprocess,hashlib,shutil,gzip
Q=Path('/workspace/qa-forest/items-f2-10');P=Q/'public';R=Path('/workspace/wanxiang-cloud-tour');out=R/'forest-sample/evidence/items-f2-10';out.mkdir(exist_ok=True)
r=json.loads((P/'test.json').read_text());s=json.loads((P/'av-sync.json').read_text());assert r['status']=='passed'and r['sourceFrozenDuringRun']and all(r['checks'].values());assert not r['errors']and not r['failedRequests'];assert r['noGameplayStateInjection']and r['noStorageOwnershipInjection']and r['profileInitiallyNew']
def export(name,vs,au,seconds):
 p=out/name
 subprocess.run(['ffmpeg','-v','error','-y','-ss',str(vs),'-i',r['video']['rawPath'],'-ss',str(au),'-i',r['audio']['rawPath'],'-t',str(seconds),'-map','0:v:0','-map','1:a:0','-r','25','-c:v','libx264','-preset','fast','-crf','18','-threads','1','-filter_threads','1','-pix_fmt','yuv420p','-af','aresample=async=1:first_pts=0','-c:a','aac','-b:a','128k','-ar','48000','-movflags','+faststart','-shortest',str(p)],check=True)
 probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(p)]));return {'file':name,'originalSpeed':True,'actualGameAudio':True,'bytes':p.stat().st_size,'SHA256':hashlib.sha256(p.read_bytes()).hexdigest(),'actualDurationSeconds':float(probe['format']['duration']),'dataWindowSeconds':seconds,'videoTrim':vs,'audioTrim':au,'encoding':probe}
movie=export('items-touch-30s.mp4',s['calibratedVideoTrimStartSeconds'],s['calibratedAudioTrimStartSeconds'],r['video']['dataWindowSeconds'])
p=r['preludeCapture'];delta=(p['startPerformanceNow']-r['audio']['calibration']['startPerformanceNow'])/1000
prelude=export('pickup-touch.mp4',s['videoMarkerPTS']+delta,s['audioMarkerPTS']+delta,(p['endPerformanceNow']-p['startPerformanceNow'])/1000)
meta={'version':'F.2.10','runtimeCommit':r['sourceCommit'],'environment':r['environment'],'physicalIPhone':False,'physicalWeChat':False,'nativeTouch':True,'gameplayOrOwnershipInjection':False,'mainContinuousWallTimeIncludesUIAndRestart':True,'preludeNotSplicedIntoMainMovie':True,'browserProcessReopenIsSeparateTest':True,'gamePerformanceActiveOnly':r['performance'],'AVQuantizationUncertaintySeconds':s['maximumQuantizationUncertaintySeconds'],'main':movie,'prelude':prelude};(out/'video-info.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
shots={'video-first-frame':0,'video-potion-heal':.18,'video-last-frame':movie['actualDurationSeconds']-.2}
for e in r['events']:
 if e.get('event')=='new-run-bamboo':shots['video-bamboo-moving']=e['wall']+2.4
for name,t in shots.items():subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t),'-i',str(out/movie['file']),'-frames:v','1','-threads','1',str(out/(name+'.png'))],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',str(out/prelude['file']),'-frames:v','1','-threads','1',str(out/'prelude-first-frame.png')],check=True)
(out/'film-frame-times.json').write_text(json.dumps({'mainShotSeconds':shots,'preludeIsSeparateContinuousWindow':True,'actualPageMarkerCalibration':True},indent=2)+'\n')
(out/'public-native-session.json.gz').write_bytes(gzip.compress((json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n').encode(),compresslevel=9,mtime=0))
for name in ['summary.json','validation.json','av-sync.json','picked-up-potion.png','actual-potion-heal.png','armor-comparison.png','earned-armor.png','selected-next-armor.png','reopened-bamboo.png']:
 if (P/name).exists():shutil.copy2(P/name,out/({'summary.json':'public-test.json','validation.json':'public-validation.json'}.get(name,name)))
for src,dst in [('sim/contracts.json','simulation-contracts.json'),('sim/contracts.mjs','simulation-contracts.mjs'),('storage/checks.json','storage-contracts.json'),('storage/checks.mjs','storage-contracts.mjs'),('art/contracts.json','render-contracts.json'),('art/contracts.mjs','render-contracts.mjs'),('art/actual-canvas.json','diagnostic-canvas.json'),('art/normal62-contact.png','diagnostic-normal62-poses.png'),('art/icons.png','original-icons.png'),('integration-checks.json','integration-contracts.json'),('integration-checks.mjs','integration-contracts.mjs'),('story-items.json','story-contracts.json'),('story-items.mjs','story-contracts.mjs'),('armor-visual/test.json','normal-camera-comparison.json'),('root/baseline-regression.json','baseline-regression.json')]:
 if (Q/src).exists():shutil.copy2(Q/src,out/dst)
for p in (Q/'armor-visual').glob('*.png'):shutil.copy2(p,out/p.name)
for name in ['items-flow.py','native_session.py','native_pan.py','controller.py','actual_audio.py','av-sync.py','export-public.py']:
 shutil.copy2(Q/name,out/name)
if (P/'summary.json').exists():
 summary=json.loads((P/'summary.json').read_text());summary['evidenceFiles']={'fullReport':'public-native-session.json.gz','validation':'public-validation.json','movie':movie['file'],'pickupMovie':prelude['file'],'videoMetadata':'video-info.json','AVSync':'av-sync.json','browserReopen':'reopened-bamboo.png','lastDirectOpen':'public-final-open.json'};summary['publishedMainDurationSeconds']=movie['actualDurationSeconds'];summary['publishedPreludeDurationSeconds']=prelude['actualDurationSeconds'];(out/'public-test.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
assert max(p.stat().st_size for p in out.iterdir()if p.is_file())<25*1024*1024
print(json.dumps({'mainDuration':movie['actualDurationSeconds'],'preludeDuration':prelude['actualDurationSeconds'],'movieBytes':movie['bytes'],'FPS':r['performance']},ensure_ascii=False))
