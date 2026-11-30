"""Publish the real public take, preserving speed and separately measured FPS.
Run only after all performance browser sessions have ended.
"""
from pathlib import Path
import subprocess,json,hashlib,shutil
Q=Path('/workspace/qa-forest/weapons-f2-9')
P=Q/'public'
r=json.loads((P/'test.json').read_text())
s=json.loads((P/'av-sync.json').read_text())
assert r['status']=='passed' and r['sourceFrozenDuringRun']
assert all(r['checks'].values()) and not r['errors'] and not r['failedRequests']
assert r['profileInitiallyNew'] and r['noGameplayStateInjection'] and r['noStorageOwnershipInjection']
out=Path('/workspace/wanxiang-cloud-tour/forest-sample/evidence/weapons-f2-9');out.mkdir(exist_ok=True)
v=out/'weapons-touch-25s.mp4'
subprocess.run(['ffmpeg','-v','error','-y','-ss',str(s['calibratedVideoTrimStartSeconds']),'-i',r['video']['rawPath'],'-ss',str(s['calibratedAudioTrimStartSeconds']),'-i',r['audio']['rawPath'],'-t',str(r['video']['dataWindowSeconds']),'-map','0:v:0','-map','1:a:0','-r','25','-c:v','libx264','-preset','fast','-crf','18','-threads','1','-filter_threads','1','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-ar','48000','-movflags','+faststart','-shortest',str(v)],check=True)
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(v)]))
meta={'version':'F.2.9','runtimeCommit':r['sourceCommit'],'originalSpeed':True,'nativeTouch':True,'gameplayStateInjection':False,'ownershipInjection':False,'environment':r['environment'],'physicalIPhone':False,'physicalWeChat':False,'video':v.name,'bytes':v.stat().st_size,'SHA256':hashlib.sha256(v.read_bytes()).hexdigest(),'actualDurationSeconds':float(probe['format']['duration']),'dataWindowSeconds':r['video']['dataWindowSeconds'],'continuousWallTimeIncludesUIAndRestart':True,'processReopenIsSeparateTest':True,'gamePerformanceActiveOnly':r['performance'],'actualGameAudio':True,'AVQuantizationUncertaintySeconds':s['maximumQuantizationUncertaintySeconds'],'encoding':probe}
(out/'video-info.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
shots={'video-first-frame':0,'video-last-frame':max(0,meta['actualDurationSeconds']-.2)}
for e in r['events']:
 if e.get('event')=='actual-boss-kill-and-earned-drop':shots['video-earned-drop']=min(e['wall']+.12,meta['actualDurationSeconds']-.2)
 if e.get('event')=='new-run-xuantie':shots['video-xuantie-moving']=min(e['wall']+2.5,meta['actualDurationSeconds']-.2)
for name,t in shots.items():
 subprocess.run(['ffmpeg','-v','error','-y','-ss',str(t),'-i',str(v),'-frames:v','1','-threads','1',str(out/(name+'.png'))],check=True)
(out/'film-frame-times.json').write_text(json.dumps({'pageTimeMatchedToCalibratedFilm':True,'shotsSeconds':shots,'UISequenceIsContinuousOriginalSpeed':True},indent=2)+'\n')
# Full measurement data remains available, minified without dropping fields.
# Keep exported cookie/storage-state files private; only equipment snapshots are published.
(out/'public-native-session.json').write_text(json.dumps(r,ensure_ascii=False,separators=(',',':'))+'\n')
for name in ['summary.json','validation.json','av-sync.json','weapon-comparison.png','earned-loot.png','selected-for-next-run.png','reopened-xuantie.png']:
 src=P/name
 if src.exists():shutil.copy2(src,out/({'summary.json':'public-test.json','validation.json':'public-validation.json'}.get(name,name)))
for src,dst in [('sim-own/contracts.json','simulation-contracts.json'),('sim-own/contracts.mjs','simulation-contracts.mjs'),('storage/checks.json','storage-contracts.json'),('storage/checks.mjs','storage-contracts.mjs'),('art/contracts.json','render-contracts.json'),('art/contracts.mjs','render-contracts.mjs'),('art/contracts-first-precision.json','render-first-precision.json'),('integration-checks.json','integration-contracts.json'),('integration-checks.mjs','integration-contracts.mjs'),('story-weapons.json','story-contracts.json'),('story-weapons.mjs','story-contracts.mjs'),('weapon-visual/test.json','normal-camera-comparison.json'),('art/normal62-contact.png','diagnostic-normal62-poses.png')]:
 if (Q/src).exists():shutil.copy2(Q/src,out/dst)
for path in (Q/'weapon-visual').glob('*.png'):shutil.copy2(path,out/path.name)
# Preserve first helper failure transparently; do not ship raw browser state/video.
failed=Q/'local-first-offscreen-start/test.json'
if failed.exists():
 fr=json.loads(failed.read_text());(out/'first-helper-attempt.json').write_text(json.dumps(fr,ensure_ascii=False,separators=(',',':'))+'\n')
for n in ['equipment-flow.py','native_session.py','native_pan.py','controller.py','actual_audio.py','av-sync.py','export-public.py','visual-compare.py','webKit-weapons.py']:
 shutil.copy2(Q/n,out/n)
summary=json.loads((P/'summary.json').read_text())
summary['evidenceFiles']['movie']=v.name
summary['evidenceFiles'].update({'videoMetadata':'video-info.json','AVSync':'av-sync.json','lastDirectOpen':'public-final-open.json'})
summary['video'].update({'publishedVideo':v.name,'publishedAudioTrack':True,'actualPublishedDurationSeconds':meta['actualDurationSeconds']})
(out/'public-test.json').write_text(json.dumps(summary,ensure_ascii=False,indent=2)+'\n')
assert max(p.stat().st_size for p in out.iterdir()if p.is_file())<25*1024*1024
print(json.dumps({k:meta[k]for k in ['actualDurationSeconds','bytes','gamePerformanceActiveOnly']},ensure_ascii=False))
