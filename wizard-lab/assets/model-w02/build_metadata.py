from pathlib import Path
import json,struct,hashlib,itertools
import numpy as np
D=Path(__file__).resolve().parent;B=D.parent/'model';b=(D/'odd-wizard.glb').read_bytes();ln=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+ln]);ns=g['nodes'];parents={ch:i for i,n in enumerate(ns)for ch in n.get('children',[])}
b1=(B/'odd-wizard.glb').read_bytes();g1=json.loads(b1[20:20+struct.unpack_from('<I',b1,12)[0]]);rig1=json.loads((B/'rig.json').read_text());required=list(rig1['joints'])
def mat(n):
 if 'matrix'in n:return np.array(n['matrix']).reshape((4,4)).T
 x,y,z,w=n.get('rotation',[0,0,0,1]);m=np.eye(4);m[:3,:3]=np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w],[2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w],[2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y]])@np.diag(n.get('scale',[1,1,1]));m[:3,3]=n.get('translation',[0,0,0]);return m
world={}
def wm(i):
 if i not in world:world[i]=(wm(parents[i])if i in parents else np.eye(4))@mat(ns[i])
 return world[i]
points=[]
for i,n in enumerate(ns):
 if 'mesh'not in n:continue
 for p in g['meshes'][n['mesh']]['primitives']:
  a=g['accessors'][p['attributes']['POSITION']]
  for c in itertools.product(*zip(a['min'],a['max'])):points.append((wm(i)@np.array([*c,1]))[:3])
points=np.array(points);lo=points.min(0);hi=points.max(0);tri=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes']for p in m['primitives']);rig=json.loads((D/'rig.json').read_text());rest={};comparisons=[]
for name in required:
 i=next(i for i,n in enumerate(ns)if n['name']==name);n=ns[i];old=next(n for n in g1['nodes']if n['name']==name)
 for k,default in [('translation',[0,0,0]),('rotation',[0,0,0,1]),('scale',[1,1,1])]:assert n.get(k,default)==old.get(k,default),(name,k,n.get(k),old.get(k))
 assert n.get('rotation',[0,0,0,1])==[0,0,0,1],name
 rest[name]={'parent':ns[parents[i]]['name']if i in parents else None,'localTranslation':n.get('translation',[0,0,0]),'localRotation':n.get('rotation',[0,0,0,1]),'localScale':n.get('scale',[1,1,1]),'worldTranslation':list(wm(i)[:3,3])}
 comparisons.append({'node':name,'localTRSByteValueMatchesW01':True,'parentMatchesW01':rest[name]['parent']==rig1['glTFRestNodes'][name]['parent']})
assert all(c['parentMatchesW01']for c in comparisons)
assert 20000<=tri<=22000
# Keep the exact same material records independent of ordering.
oldm={m['name']:m for m in g1['materials']};newm={m['name']:m for m in g['materials']};assert oldm==newm,'palette/material factors changed'
rig['glTFRestNodes']=rest;rig['bounds']={'min':lo.tolist(),'max':hi.tolist(),'height':float(hi[1]-lo[1])};rig['meshStatistics']={'meshes':len(g['meshes']),'materialPrimitives':sum(len(m['primitives'])for m in g['meshes']),'triangles':tri};rig['physicalModelHeightApprox']=rig['bounds']['height'];(D/'rig.json').write_text(json.dumps(rig,ensure_ascii=False,indent=2)+'\n')
source={'version':'W.0.2','date':'2026-12-01','asset':'odd-wizard.glb','purpose':'Incremental geometric edge/silhouette polish of the accepted W01 weird wizard; same actual3D articulation and material identity. No post-render image editing.','reference':'../model/odd-wizard.glb; user-approved extreme eccentric concept','baseGLBSHA256':hashlib.sha256(b1).hexdigest(),'geometry':'Original project-authored Blender Python; shape-preserving cubic Bézier centreline samples and monotone radii on visible bent cloth/boots, parallel-transport cross-sections;96-segment thick brim with narrow rounded lip; 8x8 skirt parametric surface and narrow edge bevel.96 circumferential brim segments retained; radialbrim subdivisions reduced to6. Main curvedtubes24 radial sides/crown32; hookedhat/boots keep3 interpolation samples percontrol span. Straightlegs/tinyfingers/wand shaft retain original sampling. Unrelated eyes/face/teeth/crystals not subdivided.','materials':'All16 glTF material definitions exactly matchW01 by name. No new texture downloads.','authoringTool':'Blender4.3.2','sourceScript':'build_wizard.py','metadataScript':'build_metadata.py','editableSource':'odd-wizard-source.blend','rig':'rig.json','front':'+Z in Three/glTF','up':'+Y','rootRestScale':.93,'namedJoints':required,'jointContractMatchesW01Exactly':True,'staffTipMatchesW01Exactly':True,'triangles':tri,'meshes':len(g['meshes']),'materialPrimitives':sum(len(m['primitives'])for m in g['meshes']),'bytes':len(b),'SHA256':hashlib.sha256(b).hexdigest(),'bounds':rig['bounds'],'baseBounds':rig1['bounds'],'diagnosticScope':'Optimized21956-triangle asset exported without a new offline render. Prior27492-triangle Blender diagnostic andGLB archived outside repository at/workspace/qa-wizard/model-w02-before-budget; not evidence of this optimized model. Actual browser visual/performance check belongs to root.','optimizationHistory':{'previousTriangles':27492,'optimizedTriangles':tri,'previousGLBSHA256':'af5235252e30c1f2f2b7c21e70db86404a92f24589dc56fc5f8f44895f7ad900','scope':'Geometrybudget only; materials including doubleSided flags unchanged. No global decimation.'},'runtimeCaution':'KeepwizardRoot .93 rest scale, identity local rotations, root sole anchor and all22 exact existing joint/socket TRS. Existing motion.js may load unchanged.'}
(D/'SOURCE.json').write_text(json.dumps(source,ensure_ascii=False,indent=2)+'\n');(D/'geometry-validation.json').write_text(json.dumps({'version':'W.0.2','scope':'Offline GLB structure/material/rig budget and bounds validation; not full browser motion or device performance','passed':True,'jointComparisons':comparisons,'materialsIdentical':True,'trianglesWithin22000':True,'bounds':rig['bounds'],'baseBounds':rig1['bounds']},ensure_ascii=False,indent=2)+'\n')
for p in D.glob('*.blend1'):p.unlink()
print(json.dumps({k:source[k]for k in ['bytes','SHA256','triangles','meshes','materialPrimitives','bounds','baseBounds']},ensure_ascii=False))
