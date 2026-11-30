"""Measure the pre-take calibration in actual encoded video and audio.

Does not generate sound, alter playback speed, or encode the final delivery.
The calibration tone went only to the recording destination, before the take.
"""
from pathlib import Path
import os,json,subprocess,math
import numpy as np
REPORT=Path(os.environ.get('GUARDIAN_REPORT','/workspace/qa-forest/guardian-f2-6/local/test.json'))
r=json.loads(REPORT.read_text());audio=r['audio'];marker=audio.get('calibration',{})
assert audio.get('available')and marker.get('available'),audio
assert marker['captureOnly']and not marker['connectedToHardware']and marker['excludedFromDeliveredClip']
video=r['video'];raw=video['rawPath'];probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','v:0','-show_entries','stream=width,height,avg_frame_rate,start_time','-of','json',raw]))['streams'][0]
n,d=map(int,probe['avg_frame_rate'].split('/'));fps=n/d;frame_s=1/fps;start=float(probe.get('start_time') or 0)
expected=video['gameplayStartOffset']+(marker['startPerformanceNow']-video['movieStartPerformanceNow'])/1000
x,y,w,h=marker['domRect'];w=int(w);h=int(h)
decoded=subprocess.check_output(['ffmpeg','-v','error','-i',raw,'-t',str(video['gameplayStartOffset']+.12),'-vf',f'crop={w}:{h}:{x}:{y}','-f','rawvideo','-pix_fmt','rgb24','-'])
pixels=np.frombuffer(decoded,dtype=np.uint8);frames=pixels[:len(pixels)//(w*h*3)*(w*h*3)].reshape((-1,w*h,3))
fraction=((frames[:,:,0]>180)&(frames[:,:,1]<100)&(frames[:,:,2]>140)).mean(axis=1)
times=start+np.arange(len(frames))/fps;indices=np.where(fraction>.85)[0]
assert len(indices)>=2,{'expected':expected,'bestFraction':float(fraction.max())}
assert np.all(np.diff(indices)==1) and len(indices)/fps<=.4,{'ambiguousMarkerIndices':indices.tolist()}
# Host page creation/video start can differ by >0.6s; the unique encoded
# pre-take marker, rather than a host-time proximity guess, is authoritative.
video_pts=float(times[indices[0]])
pcm=np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',audio['rawPath'],'-vn','-af','aresample=async=1:first_pts=0','-ac','1','-ar','48000','-f','f32le','-']),dtype='<f4')
expected_audio=(marker['startPerformanceNow']-audio['startPerformanceNow'])/1000+.005
lo=max(0,int((expected_audio-.15)*48000));hi=min(len(pcm),int((expected_audio+.35)*48000));loud=np.where(abs(pcm[lo:hi])>.16)[0]
assert len(loud)>20,{'expectedAudioMarker':expected_audio,'peak':float(abs(pcm[lo:hi]).max())}
audio_pts=(lo+int(loud[0]))/48000
delta_from_marker=(video['movieStartPerformanceNow']-marker['startPerformanceNow'])/1000
# Both encoded streams are anchored to the same page-time marker. Host-side
# page creation timestamps are only estimates and must not shift the data window.
calibrated_video_start=video_pts+delta_from_marker
trim=audio_pts+delta_from_marker;assert trim>=0
normal=pcm[int(trim*48000):int((trim+video['dataWindowSeconds'])*48000)]
rms=float(np.sqrt(np.mean(normal.astype(np.float64)**2)));assert rms>1e-5,rms
host_start=video.get('hostEstimatedGameplayStartOffset',video['gameplayStartOffset'])
result={'method':'Detect actual encoded magenta bar and capture-only tone, anchor both encoded stream starts to the same page performance marker, then align/crop to the exact sampled page-time window','videoMarkerPTS':video_pts,'audioMarkerPTS':audio_pts,'matchingVideoFrames':len(indices),'videoFPS':fps,'encodedFrameDurationSeconds':frame_s,'audioSampleRateForAnalysis':48000,'markerPeak':float(abs(pcm[lo:hi]).max()),'pageSecondsFromMarkerToMovieStart':delta_from_marker,'calibratedVideoTrimStartSeconds':calibrated_video_start,'calibratedAudioTrimStartSeconds':trim,'hostEstimatedVideoTrimStartSeconds':host_start,'videoStartCorrectionSeconds':calibrated_video_start-host_start,'performanceClockAudioTrimSeconds':audio['trimStartSeconds'],'differenceFromPerformanceEstimateSeconds':trim-audio['trimStartSeconds'],'maximumQuantizationUncertaintySeconds':frame_s,'gameAudioRMSAfterMarkerRemoved':rms,'calibrationExcludedFromDeliveredTake':True,'deliveredTakeSeconds':video['dataWindowSeconds'],'captureOnlyMarkerNotGameSound':True,'actualGameAudioNotSynthesizedOffline':True,'originalSpeed':True,'physicalIPhone':False}
(REPORT.parent/'av-sync.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n');r['audio']['calibratedTrimStartSeconds']=trim;r['audio']['synchronization']=result;r['video']['hostEstimatedGameplayStartOffset']=host_start;r['video']['gameplayStartOffset']=calibrated_video_start;r['video']['gameplayEndOffset']=calibrated_video_start+video['dataWindowSeconds'];r['video']['pageTimeWindowCalibratedToEncodedMarker']=True;REPORT.write_text(json.dumps(r,ensure_ascii=False,indent=2)+'\n');print(json.dumps(result,ensure_ascii=False))
