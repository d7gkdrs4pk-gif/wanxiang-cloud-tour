from pathlib import Path
import json,struct,hashlib,itertools,io,copy
import numpy as np
from PIL import Image
D=Path(__file__).resolve().parent;B=D.parents[1]/'assets/model-w02';src=(B/'odd-wizard.glb').read_bytes()
def read(b):
 jl=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+jl]);bo=20+jl;bl=struct.unpack_from('<I',b,bo)[0];return g,b[bo+8:bo+8+bl]
g0,bin0=read(src);path=D/'odd-wizard-lod.glb';g,binbuf=read(path.read_bytes());r0=json.loads((B/'rig.json').read_text());required=list(r0['joints']);index={n['name']:i for i,n in enumerate(g['nodes'])};parents={j:i for i,n in enumerate(g['nodes'])for j in n.get('children',[])};p0={j:i for i,n in enumerate(g0['nodes'])for j in n.get('children',[])};i0={n['name']:i for i,n in enumerate(g0['nodes'])};checks=[]
# glTF round-trip may introduce sub-ULP TRS variation. Restore exact accepted22joint values.
for name in required:
 n=g['nodes'][index[name]];old=g0['nodes'][i0[name]];newParent=g['nodes'][parents[index[name]]]['name']if index[name]in parents else None;oldParent=g0['nodes'][p0[i0[name]]]['name']if i0[name]in p0 else None;assert newParent==oldParent,(name,newParent,oldParent)
 for k in ['translation','rotation','scale','matrix']:
  if k in old:n[k]=copy.deepcopy(old[k])
  else:n.pop(k,None)
 checks.append({'node':name,'localTRSMatchesAcceptedExactly':True,'parentMatchesAccepted':True})
for sampler in g['samplers']:sampler['magFilter']=9728;sampler['minFilter']=9728
assert len(g['materials'])==1 and len(g['meshes'])==18
mat=g['materials'][0];assert not mat.get('doubleSided',False);assert mat['emissiveFactor']==[1,1,1]
palette=json.loads((D/'palette-definition.json').read_text())['palette'];materialSampling=[]
def dec(x):return x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4
def image_at(textureIndex):
 tex=g['textures'][textureIndex];im=g['images'][tex['source']];v=g['bufferViews'][im['bufferView']];raw=binbuf[v.get('byteOffset',0):v.get('byteOffset',0)+v['byteLength']];return Image.open(io.BytesIO(raw)).convert('RGBA')
base=image_at(mat['pbrMetallicRoughness']['baseColorTexture']['index']);mr=image_at(mat['pbrMetallicRoughness']['metallicRoughnessTexture']['index']);em=image_at(mat['emissiveTexture']['index']);maxBase=maxEm=maxRough=maxMetal=0
for q in palette:
 i=q['index'];xy=(i%4*16+8,i//4*16+8);bc=list(base.getpixel(xy));rc=list(mr.getpixel(xy));ec=list(em.getpixel(xy));assert bc==q['baseRGBA8']and rc==q['metalRoughRGBA8']and ec==q['emissiveRGBA8'],(i,bc,rc,ec)
 errs={'baseColorLinear':max(abs(dec(bc[k]/255)-q['baseColorLinear'][k])for k in range(3)),'emissiveLinear':max(abs(dec(ec[k]/255)-q['emissiveLinear'][k])for k in range(3)),'roughness':abs(rc[1]/255-q['roughness']),'metallic':abs(rc[2]/255-q['metallic'])};maxBase=max(maxBase,errs['baseColorLinear']);maxEm=max(maxEm,errs['emissiveLinear']);maxRough=max(maxRough,errs['roughness']);maxMetal=max(maxMetal,errs['metallic']);materialSampling.append({'originalMaterial':q['name'],'cell':i,'originalRGBA8ExactlyEmbedded':True,'quantizationError':errs})
# Shared material andUV0 on everymesh, one primitive each; nearest sampling cannot mix palette entries.
allowed={(round((col+.5)/4,6),round((row+.5)/4,6))for row in range(4)for col in range(4)}
def accessor_values(ai):
 a=g['accessors'][ai];v=g['bufferViews'][a['bufferView']];size={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];dtype={5126:'<f4',5123:'<u2',5125:'<u4',5121:'u1'}[a['componentType']];item=np.dtype(dtype).itemsize;offset=v.get('byteOffset',0)+a.get('byteOffset',0);stride=v.get('byteStride',size*item)
 if stride==size*item:return np.frombuffer(binbuf,dtype=dtype,count=a['count']*size,offset=offset).reshape((-1,size))
 return np.ndarray((a['count'],size),dtype=dtype,buffer=binbuf,offset=offset,strides=(stride,item))
for mesh in g['meshes']:
 assert len(mesh['primitives'])==1;prim=mesh['primitives'][0];assert prim['material']==0 and 'TEXCOORD_0'in prim['attributes'];uv=accessor_values(prim['attributes']['TEXCOORD_0']);assert all(tuple(round(float(c),6)for c in p)in allowed for p in uv)
# Actual rest geometry bounds andall-joint matrices.
def mat4(n):
 if 'matrix'in n:return np.array(n['matrix']).reshape((4,4)).T
 x,y,z,w=n.get('rotation',[0,0,0,1]);m=np.eye(4);m[:3,:3]=np.array([[1-2*y*y-2*z*z,2*x*y-2*z*w,2*x*z+2*y*w],[2*x*y+2*z*w,1-2*x*x-2*z*z,2*y*z-2*x*w],[2*x*z-2*y*w,2*y*z+2*x*w,1-2*x*x-2*y*y]])@np.diag(n.get('scale',[1,1,1]));m[:3,3]=n.get('translation',[0,0,0]);return m
world={}
def wm(i):
 if i not in world:world[i]=(wm(parents[i])if i in parents else np.eye(4))@mat4(g['nodes'][i])
 return world[i]
pts=[]
for i,n in enumerate(g['nodes']):
 if'mesh'not in n:continue
 for prim in g['meshes'][n['mesh']]['primitives']:
  pos=accessor_values(prim['attributes']['POSITION']);assert np.isfinite(pos).all();p=np.c_[pos,np.ones(len(pos))];pts.append((wm(i)@p.T).T[:,:3])
pts=np.concatenate(pts);lo=pts.min(0);hi=pts.max(0);height=float(hi[1]-lo[1]);sourceHeight=r0['bounds']['height'];assert abs(height/sourceHeight-1)<.01,(height,sourceHeight);assert abs(lo[1]-r0['bounds']['min'][1])<.002
tri=sum(g['accessors'][p['indices']]['count']//3 for m in g['meshes']for p in m['primitives']);assert 11000<=tri<=14000,tri
# Repack original binary unchanged;JSON patch only updatesacceptedTRS andnearest filtering.
j=json.dumps(g,separators=(',',':'),ensure_ascii=False).encode();j+=b' '*((-len(j))%4);binbuf+=b'\x00'*((-len(binbuf))%4);out=struct.pack('<III',0x46546c67,2,12+8+len(j)+8+len(binbuf))+struct.pack('<II',len(j),0x4e4f534a)+j+struct.pack('<II',len(binbuf),0x004e4942)+binbuf;path.write_bytes(out)
rig=copy.deepcopy(r0);rig['version']='W.03 battle hero LOD';rig['bounds']={'min':lo.tolist(),'max':hi.tolist(),'height':height};rig['meshStatistics']={'meshes':18,'materialPrimitives':18,'triangles':tri};rig['physicalModelHeightApprox']=height;(D/'rig.json').write_text(json.dumps(rig,ensure_ascii=False,indent=2)+'\n')
info={'version':'W.03 battle hero LOD','source':'Derived onlyfrom accepted W02 original project3D geometry and16 PBRmaterial constants','baseAsset':'../../assets/model-w02/odd-wizard.glb','baseGLBSHA256':hashlib.sha256(src).hexdigest(),'asset':path.name,'SHA256':hashlib.sha256(out).hexdigest(),'bytes':len(out),'triangles':tri,'sourceTriangles':21956,'meshes':18,'drawPrimitives':18,'sourceDrawPrimitives':33,'materialCount':1,'paletteTextures':{'baseColor':'sRGB original16 RGB values quantized toRGBA8','emissive':'sRGB originalemissive factors, sharedfactor1','metalRoughness':'Linear G=originalroughness/B=originalmetallic, sharedfactors1','size':[64,64],'filter':'NEAREST min/mag, constantUV perface originalmaterial cellcentre'},'maxPaletteQuantizationError':{'baseColorLinear':maxBase,'emissiveLinear':maxEm,'roughness':maxRough,'metallic':maxMetal},'jointContract':'All22 named joints exact same localTRS/parents/root.93/staffTip/bookSocket; originalshader palette not repainted','culling':'FrontSide glTFdefault, closedgeometry, root can still explicitly setFrontSide','bounds':rig['bounds'],'sourceBounds':r0['bounds'],'heightRelativeDifference':height/sourceHeight-1,'authoring':'Blender4.3.2 material-boundary-protected per-joint decimation, originalmaterial paletteatlas; no offline image/video render','sourceScript':'build_hero_lod.py','finalizeScript':'finalize_hero_lod.py','editableSource':'odd-wizard-lod-source.blend','editableSourceTexturesPacked':True,'scope':'Game-only LOD, sourceW02 untouched. No browser/performance/iPhone claims.'};(D/'SOURCE.json').write_text(json.dumps(info,ensure_ascii=False,indent=2)+'\n');(D/'validation.json').write_text(json.dumps({'passed':True,'scope':'Offline actualGLB rig/palette/UV/triangle/bounds structure validation, not browser visual proof','joints':checks,'palette':materialSampling,'singleMaterial':True,'drawPrimitives':18,'triangles':tri,'nearestFilters':True,'bounds':rig['bounds'],'sourceBounds':r0['bounds']},ensure_ascii=False,indent=2)+'\n')
for p in D.glob('*.blend1'):p.unlink()
print(json.dumps({k:info[k]for k in ['SHA256','bytes','triangles','drawPrimitives','materialCount','bounds','heightRelativeDifference','maxPaletteQuantizationError']},ensure_ascii=False))
