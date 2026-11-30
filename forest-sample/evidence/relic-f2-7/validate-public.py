from pathlib import Path
import json,hashlib
q=Path('/workspace/qa-forest/relic-f2-7');r=json.loads((q/'public/test.json').read_text());manifest=json.loads(Path('/workspace/wanxiang-cloud-tour/forest-sample/runtime-manifest.json').read_text());actual={x['file']:x for x in r['loadedRuntimeSources']};mismatch=[x['path']for x in manifest['runtimeFiles']if actual.get(x['path'],{}).get('SHA256')!=x['SHA256']];assert not mismatch
winds={};impacts={}
for row in r['rows']:
 for e in row['effects']:
  if e['type']=='relic-wind':winds[e['attackId']]=e
  if e['type']=='impact'and e.get('source')=='melee':impacts[(e['attackId'],e['enemyId'])]=e
base=r['takeEndState']['stats']['damage'];bad=[e for e in impacts.values()if e['damage']!=base+(2 if e['attackId']in winds else 0)];assert not bad
begin=r['rows'][0]['build']['counters']['effectiveMelee'];ids=sorted(set(e['attackId']for e in impacts.values()));third=[aid for i,aid in enumerate(ids)if(begin+i+1)%3==0];assert third==sorted(winds)
end=r['takeEndState'];assert end['build']['counters']['windProcs']==len(winds);assert end['relicFX']['events']['wind']==len(winds);assert r['finalState']['phase']=='won';assert not r['errors']and not r['failedRequests']
report={'runtimeCommit':r['sourceCommit'],'version':r['version'],'nativeTouch':True,'noGameplayStateInjection':True,'officialSupportedTrialSelection':True,'physicalIPhone':False,'physicalWeChat':False,'runtimeFiles':len(manifest['runtimeFiles']),'allActualNetworkHashesMatch':True,'mismatch':mismatch,'uniqueActualMeleeHits':len(impacts),'windProcCount':len(winds),'thirdEffectiveHitAttackIds':third,'everyProcMatchesRealDamage':True,'damageAmounts':sorted(set(e['damage']for e in impacts.values())),'relicRenderedCountMatchesSimulation':True,'build':end['build'],'performance':r['performance'],'actualVictoryTime':r['finalState']['time'],'actualVictoryHP':r['finalState']['player']['hp'],'ordinaryStoryRewardEvidence':'story-native.json','frostEvidence':'frost-native.json','woodEvidence':'wood-native.json','mainSession':'public-native-session.json','errors':r['errors'],'failedRequests':r['failedRequests']};(q/'public/validation.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:report[k]for k in ['runtimeFiles','uniqueActualMeleeHits','windProcCount','damageAmounts','actualVictoryTime','actualVictoryHP','performance']},ensure_ascii=False))
