"""Offline original Opus PTS audit. No game changes or browser operations."""
from pathlib import Path
import json,subprocess,numpy as np,math,hashlib
q=Path('/workspace/qa-forest/items-f2-10');r=json.loads((q/'public/test.json').read_text());a=r['audio'];raw=a['rawPath'];rate=48000
probe=json.loads(subprocess.check_output(['ffprobe','-v','error','-select_streams','a:0','-show_packets','-show_frames','-show_streams','-of','json',raw]));both=probe.get('packets_and_frames',[]);pack=[x for x in both if x['type']=='packet']if both else probe.get('packets',[]);frames=[x for x in both if x['type']=='frame']if both else probe.get('frames',[])
def pcm(aware):
 args=['ffmpeg','-v','error','-i',raw]
 if aware:args+=['-af','aresample=async=1:first_pts=0']
 return np.frombuffer(subprocess.check_output(args+['-vn','-ac','1','-ar',str(rate),'-f','f32le','-']),dtype='<f4')
concat=pcm(False);timeline=pcm(True)
def rms_window(t0,t1,p=timeline):
 w=p[max(0,int(t0*rate)):min(len(p),int(t1*rate))];return float(np.sqrt(np.mean(w.astype(np.float64)**2)))if len(w)else None
# A 1000Hz coherent marker fraction distinguishes calibration tone from noise.
def tone(t0,t1):
 x=timeline[int(t0*rate):int(t1*rate)].astype(np.float64);t=np.arange(len(x))/rate;return {'range':[t0,t1],'rms':float(np.sqrt(np.mean(x*x))),'coherent1000HzAmplitude':float(2*abs(np.sum(x*np.exp(-2j*np.pi*1000*t)))/len(x))}
print('packets',len(pack),'frames',len(frames),'concatSeconds',len(concat)/rate,'awareSeconds',len(timeline)/rate,'firstFrames',frames[:2]);print('toneWindows',json.dumps([tone(x,x+.02)for x in [.02,.04,.07,.1,.2,.64,.67,.69,.71,.73,.75]]));
# Long packet gaps must retain their measured silence position in a playback timeline.
gaps=[]
for i,(p,z)in enumerate(zip(pack,pack[1:])):
 end=float(p['pts_time'])+float(p.get('duration_time',0));nxt=float(z['pts_time']);gap=nxt-end
 if gap>.02:gaps.append({'afterPacket':i,'start':end,'end':nxt,'duration':gap,'interiorRMS':rms_window(end+.012,nxt-.012)if gap>.024 else None})
new=r['newRun']['runId'];rows=[x for x in r['rows']if x['runId']==new];m=a['calibration'];marker_pts=a['synchronization']['audioMarkerPTS'];cues=[]
for channel,field in [('combat','cues'),('guardian','trace')]:
 for c in a['endState'][channel][field]:
  if c.get('audioTime')is None:continue
  row=next((x for x in rows if x['time']>=c['simTime']-1e-7),None)
  if not row:continue
  predicted=marker_pts+c['audioTime']-m['startAudioTime'];delta=c['audioTime']-m['startAudioTime']-(row['now']-m['startPerformanceNow'])/1000
  cues.append({'channel':channel,'kind':c['type'],'simTime':c['simTime'],'rowPerfMS':row['now'],'contextTime':c['audioTime'],'predictedRawAudioPTS':predicted,'contextMinusPageMarkerElapsedSeconds':delta,'rmsAroundPredictedPTS':rms_window(predicted-.03,predicted+.14),'rmsAfterPredictedPTS':rms_window(predicted,predicted+min(c.get('duration',.115),.14))})
res={'scope':'Offline audit of the unchanged actual recorded Opus/audio and existing gameplay logs. No browser rerun, game edits, new game sounds, time scaling, pitch modification or physical-device claim. Concatenated PCM duration is not treated as wall time.','sourceCommit':r['sourceCommit'],'audioRawSHA256':hashlib.sha256(Path(raw).read_bytes()).hexdigest(),'sampleRateForAnalysis':rate,'packets':len(pack),'frames':len(frames),'firstPacketPTS':float(pack[0]['pts_time']),'lastPacketPTS':float(pack[-1]['pts_time']),'lastPacketEndPTS':float(pack[-1]['pts_time'])+float(pack[-1].get('duration_time',0)),'decodedConcatenatedPCMSecondsNotWallTime':len(concat)/rate,'PTSResampledPCMSeconds':len(timeline)/rate,'gapsLongerThan20ms':gaps,'toneWindows':[tone(x,x+.02)for x in [.02,.04,.07,.1,.2,.64,.67,.69,.71,.73,.75]],'sameRunCueRowMatches':len(cues),'contextVsPageCueAlignment':{'minSeconds':min(x['contextMinusPageMarkerElapsedSeconds']for x in cues),'maxSeconds':max(x['contextMinusPageMarkerElapsedSeconds']for x in cues),'interpretation':'Scheduling timestamp relative to capture-only marker compared with first actual RAF row at cue simTime, not direct acoustic onset. Includes RAF/AudioContext quantum and sample granularity.'},'cueRows':cues,'methodUnderReview':'aresample=async=1:first_pts=0 decodes explicit PTS gaps into timeline silence before PCM analysis/AAC export; packet PTS and marker anchor remain authoritative.'}
(q/'audio-timeline-review.json').write_text(json.dumps(res,ensure_ascii=False,indent=2)+'\n')
print('written review initial',len(cues),'cue row alignment',res['contextVsPageCueAlignment']);print('first10gaps',json.dumps(gaps[:10]));print('cue RMS first10',json.dumps(cues[:10]))
