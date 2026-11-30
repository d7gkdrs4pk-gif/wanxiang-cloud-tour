from pathlib import Path
import json,subprocess,hashlib,shutil
q=Path('/workspace/qa-forest/guardian-f2-6');r=json.loads((q/'public/test.json').read_text());sync=json.loads((q/'public/av-sync.json').read_text());out=Path('/workspace/wanxiang-cloud-tour/forest-sample/evidence/guardian-f2-6');video=out/'guardian-touch-25s.mp4'
subprocess.run(['ffmpeg','-v','error','-y','-ss',str(sync['calibratedVideoTrimStartSeconds']),'-i',r['video']['rawPath'],'-ss',str(sync['calibratedAudioTrimStartSeconds']),'-i',r['audio']['rawPath'],'-t',str(r['video']['dataWindowSeconds']),'-map','0:v:0','-map','1:a:0','-r','25','-c:v','libx264','-preset','fast','-crf','18','-threads','1','-filter_threads','1','-pix_fmt','yuv420p','-c:a','aac','-b:a','128k','-ar','48000','-movflags','+faststart','-shortest',str(video)],check=True)
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(video)]))
meta={'version':r['version'],'sourceCommit':r['sourceCommit'],'sourceURL':r['url'],'videoFile':video.name,'SHA256':hashlib.sha256(video.read_bytes()).hexdigest(),'bytes':video.stat().st_size,'actualFormatDurationSeconds':float(probe['format']['duration']),'originalSpeed':True,'nativeTouch':True,'noGameplayStateInjection':True,'viewport':r['viewport'],'DPR':r['DPR'],'environment':r['environment'],'physicalIPhone':False,'physicalWeChat':False,'gamePerformance':r['performance'],'primaryDataWindowSeconds':r['video']['dataWindowSeconds'],'gameAudio':'Actual WebAudio masterGain recording, captured during this run; no offline effects added','calibrationSegmentExcluded':True,'maximumAVQuantizationUncertaintySeconds':sync['maximumQuantizationUncertaintySeconds'],'encoding':probe}
(out/'video-info.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
for at,name in [(0,'video-first-frame'),(1.65,'video-charge-warning'),(5.75,'video-stomp-warning'),(9,'video-counter'),(24,'video-last-moment')]:
 subprocess.run(['ffmpeg','-v','error','-y','-ss',str(at),'-i',str(video),'-frames:v','1','-threads','1',str(out/(name+'.png'))],check=True)
for f in ['av-sync.json']:shutil.copy2(q/'public'/f,out/f)
shutil.copy2(q/'public/test.json',out/'public-native-session.json')
shutil.copy2(q/'public/trial-victory.png',out/'public-trial-victory.png')
print(json.dumps({k:meta[k]for k in ['actualFormatDurationSeconds','bytes','gamePerformance','SHA256']},ensure_ascii=False))
