"""Game-only LOD from accepted W02. Requires Blender4.3, no external assets.
Preserves joints; stores original material palette in nearest-sampled PNG cells.
"""
import bpy, json, struct, zlib, math, os
from pathlib import Path
D=Path(__file__).resolve().parent
BASE=D.parents[1]/'assets/model-w02/odd-wizard.glb'
b=BASE.read_bytes();g=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]]);mats=g['materials']
def enc(v):return 12.92*v if v<=.0031308 else 1.055*v**(1/2.4)-.055
def byte(v):return max(0,min(255,round(v*255)))
def png(path,rows,w,h):
 raw=b''.join(b'\x00'+bytes(row)for row in rows)
 def ch(t,data):return struct.pack('>I',len(data))+t+data+struct.pack('>I',zlib.crc32(t+data)&0xffffffff)
 path.write_bytes(b'\x89PNG\r\n\x1a\n'+ch(b'IHDR',struct.pack('>IIBBBBB',w,h,8,6,0,0,0))+ch(b'IDAT',zlib.compress(raw,9))+ch(b'IEND',b''))
#64 square; each of16 original materials occupies a16x16 constant-color cell.
W=H=64;cell=16;baseRows=[];mrRows=[];emRows=[];palette=[]
for i,m in enumerate(mats):
 p=m['pbrMetallicRoughness'];base=p.get('baseColorFactor',[1,1,1,1]);em=m.get('emissiveFactor',[0,0,0]);rough=p.get('roughnessFactor',1);metal=p.get('metallicFactor',1)
 palette.append({'index':i,'name':m['name'],'baseColorLinear':base,'roughness':rough,'metallic':metal,'emissiveLinear':em,'baseRGBA8':[byte(enc(c))for c in base[:3]]+[255],'metalRoughRGBA8':[255,byte(rough),byte(metal),255],'emissiveRGBA8':[byte(enc(c))for c in em]+[255],'uv':[(i%4+.5)/4,1-(i//4+.5)/4]})
for y in range(H):
 br=[];mr=[];er=[]
 for x in range(W):
  q=palette[(y//cell)*4+x//cell];br.extend(q['baseRGBA8']);mr.extend(q['metalRoughRGBA8']);er.extend(q['emissiveRGBA8'])
 baseRows.append(br);mrRows.append(mr);emRows.append(er)
png(D/'palette-base.png',baseRows,W,H);png(D/'palette-metalrough.png',mrRows,W,H);png(D/'palette-emissive.png',emRows,W,H)
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(BASE))
# Capture import names before any material merging.
originalMatIndex={m['name']:i for i,m in enumerate(mats)}
reductions=[]
for ob in list(bpy.context.scene.objects):
 if ob.type!='MESH':continue
 parent=ob.parent.name if ob.parent else ''
 ratio=.58
 if parent=='head':ratio=.64
 elif parent=='hatTip':ratio=.68
 elif parent.startswith('foot_'):ratio=.70
 elif parent=='staffSocket_R':ratio=.72
 elif parent in ['chest','spine']:ratio=.55
 elif parent.startswith(('thigh_','shin_')):ratio=.48
 elif parent.startswith(('upperArm_','foreArm_')):ratio=.55
 elif parent.startswith('hand_'):ratio=.62
 elif parent=='scarf':ratio=.65
 before=sum(len(p.vertices)-2 for p in ob.data.polygons)
 bpy.ops.object.select_all(action='DESELECT');ob.select_set(True);bpy.context.view_layer.objects.active=ob
 mod=ob.modifiers.new('Battle only material-boundary protected LOD','DECIMATE');mod.decimate_type='COLLAPSE';mod.ratio=ratio;mod.use_collapse_triangulate=True;mod.delimit={'MATERIAL','SHARP','SEAM'}
 bpy.ops.object.modifier_apply(modifier=mod.name)
 after=sum(len(p.vertices)-2 for p in ob.data.polygons)
 # Preserve the accepted foot sole plane even when collapse optimisation nudges a vertex below it.
 if parent.startswith('foot_'):
  inv=ob.matrix_world.inverted()
  for ve in ob.data.vertices:
   w=ob.matrix_world@ve.co
   if w.z<.011160070339367334:w.z=.011160070339367334;ve.co=inv@w
 # One constant UV value per original material region; no texture-space repaint.
 for oldUV in list(ob.data.uv_layers):ob.data.uv_layers.remove(oldUV)
 uv=ob.data.uv_layers.new(name='PaletteMaterial')
 for p in ob.data.polygons:
  old=ob.data.materials[p.material_index];idx=originalMatIndex[old.name];u,v=palette[idx]['uv']
  for li in p.loop_indices:uv.data[li].uv=(u,v)
 ob.data.uv_layers.active=uv
 reductions.append({'node':parent,'object':ob.name,'ratio':ratio,'trianglesBefore':before,'trianglesAfter':after})
#Unified PBR material: glTF base/emissive are sRGB textures; G/B rough/metal are linear.
mat=bpy.data.materials.new('OddWizardOriginalPaletteLOD');mat.use_nodes=True;mat.use_backface_culling=True;nt=mat.node_tree;nt.nodes.clear();out=nt.nodes.new('ShaderNodeOutputMaterial');bs=nt.nodes.new('ShaderNodeBsdfPrincipled');nt.links.new(bs.outputs['BSDF'],out.inputs['Surface']);bs.inputs['Base Color'].default_value=(1,1,1,1);bs.inputs['Roughness'].default_value=1;bs.inputs['Metallic'].default_value=1;bs.inputs['Emission Color'].default_value=(1,1,1,1);bs.inputs['Emission Strength'].default_value=1
uvn=nt.nodes.new('ShaderNodeUVMap');uvn.uv_map='PaletteMaterial'
def tex(name,colorspace):
 t=nt.nodes.new('ShaderNodeTexImage');t.name=name;t.image=bpy.data.images.load(str(D/name));t.image.colorspace_settings.name=colorspace;t.interpolation='Closest';t.extension='EXTEND';nt.links.new(uvn.outputs['UV'],t.inputs['Vector']);return t
base=tex('palette-base.png','sRGB');nt.links.new(base.outputs['Color'],bs.inputs['Base Color']);em=tex('palette-emissive.png','sRGB');nt.links.new(em.outputs['Color'],bs.inputs['Emission Color']);mr=tex('palette-metalrough.png','Non-Color');sep=nt.nodes.new('ShaderNodeSeparateColor');nt.links.new(mr.outputs['Color'],sep.inputs['Color']);nt.links.new(sep.outputs['Green'],bs.inputs['Roughness']);nt.links.new(sep.outputs['Blue'],bs.inputs['Metallic'])
for ob in list(bpy.context.scene.objects):
 if ob.type!='MESH':continue
 ob.data.materials.clear();ob.data.materials.append(mat)
 for p in ob.data.polygons:p.material_index=0
# Export model only. No image/video renders or animation baking.
bpy.ops.object.select_all(action='SELECT');bpy.ops.export_scene.gltf(filepath=str(D/'odd-wizard-lod.glb'),export_format='GLB',export_yup=True,export_apply=True,export_animations=False,export_cameras=False,export_lights=False,export_materials='EXPORT')
for image in bpy.data.images:
 if image.source=='FILE' and image.filepath:image.pack()
bpy.ops.wm.save_as_mainfile(filepath=str(D/'odd-wizard-lod-source.blend'))
(D/'palette-definition.json').write_text(json.dumps({'scope':'Original W02 PBR values, constant cells, no repaint.8-bit texture quantization is explicitly measured by metadata script.','size':[W,H],'filter':'Nearest','colorSpace':{'base':'sRGB','emissive':'sRGB','metalRough':'linear G=roughness/B=metalness'},'palette':palette},indent=2)+'\n');(D/'reduction-record.json').write_text(json.dumps(reductions,indent=2)+'\n')
print('LOD_DONE',sum(r['trianglesAfter']for r in reductions),str(D/'odd-wizard-lod.glb'))
