import bpy, math, json, os
from mathutils import Vector
from pathlib import Path
from math import sin,cos,pi
OUT=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
# Original authored, volumetric character. Blender Z up, front -Y -> glTF Y up/front +Z.
def material(name,color,rough=.65,metal=0,emit=None):
 color=tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in color)
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True;p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Roughness'].default_value=rough;p.inputs['Metallic'].default_value=metal
 if emit:p.inputs['Emission Color'].default_value=(*emit,1);p.inputs['Emission Strength'].default_value=.2
 return m
plum=material('Velvet plum',(.205,.038,.24),.82);purple=material('Hat violet',(.31,.06,.36),.8);lining=material('Warm ochre lining',(.63,.26,.09),.73);gold=material('Saffron cloth',(.93,.51,.055),.75);black=material('Hat inner void',(.012,.009,.026),.93);iris=material('Amber single eye',(.98,.57,.018),.24,emit=(.95,.35,.005));pupil=material('Slit pupil',(.018,.007,.012),.25);cream=material('Ivory teeth',(.97,.81,.51),.5);highlight=material('Eye glint',(.99,.98,.86),.1,emit=(1,1,.9));dark=material('Dark twig fabric',(.052,.025,.05),.74);patchmat=material('Ochre leather patch',(.64,.30,.13),.83);stitchmat=material('Patch stitched cord',(.94,.56,.12),.86);wood=material('Twisted staff wood',(.19,.07,.035),.62);cyan=material('Frost glass opaque',(.12,.65,.8),.2,.15,emit=(.08,.34,.65));ice=material('Crystal bright edge',(.48,.89,.92),.25,.12);metal=material('Antique brass',(.61,.32,.05),.45,.65)
nodes={};parts=[]
def joint(name,p,parent=None):
 o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.location=p;bpy.context.view_layer.update()
 if parent:
  o.parent=nodes[parent];o.matrix_parent_inverse=nodes[parent].matrix_world.inverted()
 bpy.context.view_layer.update();nodes[name]=o;return o
# Identity world frames, no bone-roll ambiguity.
joint('wizardRoot',(0,0,0));joint('hips',(0,0,.97),'wizardRoot');joint('spine',(.015,0,1.16),'hips');joint('chest',(-.025,0,1.42),'spine');joint('head',(-.025,-.015,1.76),'chest');joint('hatTip',(.045,.045,2.43),'head');joint('scarf',(0,-.08,1.48),'chest')
joint('upperArm_L',(-.235,0,1.42),'chest');joint('foreArm_L',(-.47,-.025,1.25),'upperArm_L');joint('hand_L',(-.69,-.10,1.19),'foreArm_L')
joint('upperArm_R',(.19,.015,1.40),'chest');joint('foreArm_R',(.35,-.02,1.17),'upperArm_R');joint('hand_R',(.51,-.13,1.21),'foreArm_R');joint('staffSocket_R',(.51,-.13,1.21),'hand_R');joint('bookSocket',(-.55,.05,1.63),'chest');joint('staffTip',(.62,-.14,2.02),'staffSocket_R')
for side,x,kx,ax in [('L',-.13,-.19,-.245),('R',.13,.17,.215)]:
 joint('thigh_'+side,(x,0,.97),'hips');joint('shin_'+side,(kx,0,.59),'thigh_'+side);joint('foot_'+side,(ax,-.015,.16),'shin_'+side)
bpy.context.view_layer.update()
def attach(o,node,mat=None):
 if mat:o.data.materials.append(mat)
 o.parent=nodes[node];o.matrix_parent_inverse=nodes[node].matrix_world.inverted();parts.append(o)
 if o.type=='MESH':
  for p in o.data.polygons:p.use_smooth=True
 return o
def mesh(name,verts,faces,mat,node):
 me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);attach(o,node,mat);return o
def uv(name,p,s,mat,node,segments=24,rings=16):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=segments,ring_count=rings,location=p);o=bpy.context.object;o.name=name;o.scale=s;return attach(o,node,mat)
def shape_preserving_samples(pts,radii,steps):
 pts=[Vector(p)for p in pts];count=len(pts);dirs=[];handle=[]
 for i,p in enumerate(pts):
  if i==0:d=pts[1]-p;le=d.length
  elif i==count-1:d=p-pts[i-1];le=d.length
  else:d=pts[i+1]-pts[i-1];le=min((p-pts[i-1]).length,(pts[i+1]-p).length)
  dirs.append(d.normalized());handle.append(le*.29)
 delta=[radii[i+1]-radii[i]for i in range(count-1)];slopes=[delta[0]]
 for i in range(1,count-1):
  a,b=delta[i-1],delta[i];slopes.append(0 if a*b<=0 else 2*a*b/(a+b))
 slopes.append(delta[-1]);out=[];rr=[]
 for i in range(count-1):
  a=pts[i];b=pts[i+1];ca=a+dirs[i]*handle[i];cb=b-dirs[i+1]*handle[i+1]
  for j in range(steps):
   t=j/steps;u=1-t;out.append(a*u*u*u+ca*3*u*u*t+cb*3*u*t*t+b*t*t*t)
   r=(2*t**3-3*t*t+1)*radii[i]+(t**3-2*t*t+t)*slopes[i]+(-2*t**3+3*t*t)*radii[i+1]+(t**3-t*t)*slopes[i+1]
   rr.append(max(min(radii[i],radii[i+1]),min(max(radii[i],radii[i+1]),r)))
 out.append(pts[-1]);rr.append(radii[-1]);return out,rr

def tube(name,pts,radii,mat,node,sides=16,floor=None,ell=.95):
 fine=name in ['Lower tapered tunic','Upper coat continuous','Large upper sleeve','Oversized flared cuff','Slim right sleeve','Bare bent forearm','Long violet curl boot','Small saffron curl boot','Bent violet hat crown','Sharp crooked hat hook','Crooked wand shaft']
 steps=3 if fine else 2 if name.startswith(('Turned ankle cuff','Twig shin','Trouser upper','Left glove finger','Staff grasp digit')) else 1
 if fine:
  sides=max(sides,28)
  if name=='Bent violet hat crown':sides=40
  if name=='Sharp crooked hat hook':sides=32
 if steps>1:pts,radii=shape_preserving_samples(pts,radii,steps)
 else:pts=[Vector(p)for p in pts]
 verts=[];faces=[];prevn=None
 for i,p in enumerate(pts):
  t=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
  if prevn is None:
   ref=Vector((0,0,1)) if abs(t.z)<.92 else Vector((0,1,0));n=t.cross(ref).normalized()
  else:
   n=prevn-t*prevn.dot(t)
   if n.length<1e-6:n=t.cross(Vector((0,1,0)))
   n.normalize()
  b=t.cross(n).normalized();prevn=n;r=radii[i]
  for j in range(sides):
   a=j*2*pi/sides;q=p+n*(cos(a)*r)+b*(sin(a)*r*ell)
   if floor is not None:q.z=max(floor,q.z)
   verts.append(tuple(q))
 for i in range(len(pts)-1):
  for j in range(sides):a=i*sides+j;z=i*sides+(j+1)%sides;faces.append((a,z,z+sides,a+sides))
 faces.append(tuple(reversed(tuple(range(sides)))));faces.append(tuple((len(pts)-1)*sides+j for j in range(sides)))
 return mesh(name,verts,faces,mat,node)

def bevelbox(name,p,scale,mat,node,rotation=None,bev=.025):
 bpy.ops.mesh.primitive_cube_add(size=1,location=p);o=bpy.context.object;o.name=name;o.scale=scale;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if rotation:o.rotation_euler=rotation
 mod=o.modifiers.new('Soft sculpted edge','BEVEL');mod.width=bev;mod.segments=3
 mod=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
 bpy.context.view_layer.objects.active=o
 for mo in list(o.modifiers):bpy.ops.object.modifier_apply(modifier=mo.name)
 return attach(o,node,mat)
# S-curving continuous tailored torso; separate upper/lower overlap hidden by lapels.
tube('Lower tapered tunic',[(0,0,.91),(.015,0,1.03),(.03,.01,1.16),(.01,0,1.28)],[.16,.14,.12,.145],plum,'spine',24,ell=.77)
tube('Upper coat continuous',[(.02,0,1.17),(-.02,0,1.30),(-.035,0,1.43),(-.025,0,1.51)],[.13,.16,.235,.13],plum,'chest',24,ell=.65)
# Irregular six-point coat skirts, curved panels with volume.
for idx in range(3):
 a=idx*2*pi/3+.2;span=1.80;verts=[];faces=[]
 for k in range(10):
  t=k/9;r=.15+.17*t;z=1.22-.36*t
  for j in range(10):
   u=j/9;ang=a+(u-.5)*span;zz=z-(.10+idx*.04)*sin(pi*u)**1.4*t
   verts.append((r*cos(ang),r*sin(ang),zz))
 for k in range(9):
  for j in range(9):p=k*10+j;faces.append((p,p+1,p+11,p+10))
 o=mesh('Asymmetric coat tail '+str(idx),verts,faces,plum,'spine');sol=o.modifiers.new('Cloth thickness','SOLIDIFY');sol.thickness=.018;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=sol.name)
 bev=o.modifiers.new('Soft cloth hem edge','BEVEL');bev.width=.004;bev.segments=2;bev.limit_method='ANGLE';bev.angle_limit=.65;bpy.ops.object.modifier_apply(modifier=bev.name)
# Angular shoulder cape / collar flaps.
for side in [-1,1]:
 verts=[(side*.03,-.06,1.48),(side*.29,-.005,1.44),(side*.32,.075,1.36),(side*.12,.13,1.31),(side*.08,-.10,1.37)]
 o=mesh('Pointed shoulder lapel '+str(side),verts,[(0,1,2,3,4)],purple,'chest');sol=o.modifiers.new('Lapel thickness','SOLIDIFY');sol.thickness=.035;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=sol.name)
# Slender articulated legs.
for side,x,kx,ax in [('L',-.13,-.19,-.245),('R',.13,.17,.215)]:
 tube('Trouser upper '+side,[(x,0,.98),(x*.95,.005,.84),(kx,0,.59)],[.075,.067,.055],plum,'thigh_'+side,16)
 tube('Twig shin '+side,[(kx,0,.60),(ax,.004,.39),(ax,-.015,.16)],[.043,.037,.04],dark,'shin_'+side,14)
# Closed sculpted mismatched curl shoes, flattened sole atz0.
tube('Long violet curl boot',[(-.245,-.015,.18),(-.25,-.13,.115),(-.27,-.30,.105),(-.30,-.46,.145),(-.31,-.56,.27),(-.31,-.49,.345),(-.31,-.44,.30)],[.092,.122,.116,.085,.043,.026,.003],plum,'foot_L',20,floor=.012)
tube('Small saffron curl boot',[(.215,-.015,.175),(.23,-.11,.105),(.27,-.26,.09),(.35,-.34,.12),(.405,-.33,.215),(.38,-.26,.24)],[.078,.105,.086,.05,.025,.003],gold,'foot_R',18,floor=.012)
for side,x in [('L',-.245),('R',.215)]:
 tube('Turned ankle cuff '+side,[(x,-.015,.19),(x,-.015,.24),(x+.015,-.015,.275)],[.102,.09,.11],gold,'foot_'+side,16,ell=.72)
# Arms; big bell sleeve onL, slender shirt onR.
tube('Large upper sleeve',[(-.22,0,1.43),(-.34,-.005,1.38),(-.47,-.025,1.25)],[.13,.135,.13],plum,'upperArm_L',20)
# Flared cloth sleeve is an actual annular open cuff with gold lining.
outer=tube('Oversized flared cuff',[(-.46,-.025,1.27),(-.56,-.06,1.22),(-.65,-.085,1.19)],[.13,.17,.218],plum,'foreArm_L',24)
# Cap of the sleeve is a warm ellipse, narrow arm emerges; reads as cuff lining.
uv('Sleeve lining L',(-.657,-.088,1.188),(.055,.155,.19),lining,'foreArm_L',24,12)
tube('Slim right sleeve',[(.19,.015,1.40),(.28,.015,1.30),(.35,-.02,1.17)],[.105,.08,.055],plum,'upperArm_R',18)
tube('Bare bent forearm',[(.35,-.02,1.17),(.40,-.08,1.14),(.51,-.13,1.21)],[.04,.034,.045],dark,'foreArm_R',14)
uv('Right cuff',(.50,-.13,1.21),(.075,.06,.065),lining,'hand_R',20,12)
# expressive asymmetric claw hands, four readable digits, continuous tapered tubes.
uv('Left glove palm',(-.72,-.115,1.205),(.085,.055,.09),purple,'hand_L',20,12)
left_fingers=[([(-.74,-.12,1.25),(-.81,-.13,1.32),(-.88,-.13,1.33)], [.034,.026,.006]),([(-.73,-.155,1.255),(-.74,-.17,1.39),(-.71,-.17,1.43)],[.033,.024,.006]),([(-.69,-.15,1.25),(-.65,-.17,1.35),(-.61,-.17,1.37)],[.032,.022,.006]),([(-.69,-.10,1.18),(-.61,-.13,1.21),(-.60,-.15,1.25)],[.036,.028,.008])]
for i,(p,r)in enumerate(left_fingers):tube('Left glove finger'+str(i),p,r,purple,'hand_L',12)
uv('Staff hand palm',(.53,-.145,1.24),(.075,.06,.072),purple,'hand_R',20,12)
for i in range(3):
 z=1.205+i*.042;tube('Staff grasp digit'+str(i),[(.50,-.19,z),(.56,-.20,z),(.58,-.17,z)],[.02,.025,.014],purple,'hand_R',10)
# Large faceless head under hat, singleoffseteye.
uv('Inky hat face',(-.025,-.015,1.77),(.275,.195,.29),black,'head',32,24)
uv('Single amber eye',(-.085,-.191,1.835),(.132,.055,.145),iris,'head',28,18)
uv('Single pupil',(-.075,-.244,1.835),(.029,.017,.077),pupil,'head',20,14)
uv('Eye large glint',(-.112,-.259,1.887),(.023,.008,.028),highlight,'head',14,10)
uv('Eye small glint',(-.045,-.258,1.802),(.008,.006,.011),highlight,'head',10,8)
# Smile follows the surface, not a rectangular decal.
smile=[]
for i in range(15):
 x=-.205+i*.029;norm=(x+.005)/.21;smile.append((x,-.184+.035*norm*norm,1.615+.073*norm*norm+.018*norm))
tube('Wide crooked crescent smile',smile,[.041]*len(smile),lining,'head',12,ell=.75)
for i in range(7):
 x=-.172+i*.051;norm=(x+.005)/.21;z=1.612+.073*norm*norm+.018*norm
 bevelbox('Uneven ivory tooth '+str(i),(x,-.218+.035*norm*norm,z),(.039,.028,.061 if i%3==0 else .048),cream,'head',rotation=(0,0,(i-3)*.035),bev=.006)
# Handcrafted thick wavy brim, closed solid cloth surface.
verts=[];faces=[];N=96;R=12
for k in range(R):
 t=k/(R-1);r=.23+.42*t
 for j in range(N):
  a=j*2*pi/N;x=-.025+r*cos(a)*(1+.06*sin(3*a));y=.025+r*sin(a)*.72;z=1.985+.075*cos(a)+.055*sin(2*a)+t*t*(-.04+.065*cos(a+1))
  verts.append((x,y,z))
for k in range(R-1):
 for j in range(N):p=k*N+j;n=k*N+(j+1)%N;faces.append((p,p+N,n+N,n))
o=mesh('Thick wavy hat brim',verts,faces,purple,'head');o.data.materials.append(lining);sol=o.modifiers.new('Brim actual cloth thickness','SOLIDIFY');sol.thickness=.032;sol.material_offset=1;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=sol.name)
bev=o.modifiers.new('Rounded brim lip','BEVEL');bev.width=.005;bev.segments=2;bev.limit_method='ANGLE';bev.angle_limit=.60;bpy.ops.object.modifier_apply(modifier=bev.name)
# Sculpted asymmetric main cone and jointed hooked tip.
tube('Bent violet hat crown',[(-.025,.025,1.985),(-.05,.04,2.11),(-.08,.045,2.25),(-.025,.045,2.39),(.045,.045,2.47)],[.345,.29,.225,.17,.125],purple,'head',32,ell=.91)
tube('Sharp crooked hat hook',[(.025,.045,2.43),(.14,.045,2.61),(.25,.045,2.65),(.35,.045,2.56),(.41,.045,2.43),(.50,.045,2.47),(.48,.045,2.53)],[.13,.10,.071,.050,.032,.015,.002],purple,'hatTip',24,ell=.9)
# Leather patch and large cord stitches: restrained detail that reads atphone scale.
uv('Hat ochre patch',(-.10,-.171,2.23),(.116,.018,.145),patchmat,'head',24,16)
for i in range(10):
 a=i*2*pi/10;cx=-.10+.105*cos(a);cz=2.23+.135*sin(a);d=Vector((cos(a),0,sin(a)))*.025
 tube('Hat stitch '+str(i),[(cx-d.x,-.194,cz-d.z),(cx+d.x,-.194,cz+d.z)],[.008,.008],stitchmat,'head',8)
# Scarf ties, small tactile fabric tails.
pts=[(.145*cos(i*2*pi/24),.09*sin(i*2*pi/24),1.5+.014*sin(i*pi/6))for i in range(25)];tube('Saffron collar wrap',pts,[.048]*25,gold,'scarf',12)
uv('Scarf front knot',(0,-.145,1.49),(.081,.055,.07),gold,'scarf',20,12)
for idx,side in enumerate([-1,1]):
 verts=[(side*.015,-.18,1.48),(side*.065,-.17,1.47),(side*.15,-.19,1.29),(side*.13,-.20,1.24),(side*.09,-.205,1.28),(side*.07,-.20,1.22),(side*.025,-.19,1.35)]
 o=mesh('Scarf flying tail '+str(idx),verts,[(0,1,2,3,4,5,6)],gold,'scarf');sol=o.modifiers.new('Tail cloth thickness','SOLIDIFY');sol.thickness=.018;bpy.context.view_layer.objects.active=o;bpy.ops.object.modifier_apply(modifier=sol.name)
# Slim asymmetrical frost/lightning staff, realhand attachment.
tube('Crooked wand shaft',[(.55,-.14,.47),(.57,-.14,.75),(.56,-.14,1.02),(.56,-.14,1.26),(.58,-.14,1.52),(.62,-.14,1.73)],[.026,.03,.027,.03,.031,.045],wood,'staffSocket_R',12)
for z in [1.0,1.34,1.56]:uv('Wand brass binding'+str(z),(.57,-.14,z),(.042,.041,.025),metal,'staffSocket_R',16,8)
def crystal(name,p,r,h,mat):
 x,y,z=p;v=[];n=6
 for zz,rr in [(z-h*.4,r*.65),(z,r),(z+h*.5,0)]:
  for j in range(n):a=2*pi*j/n;v.append((x+rr*cos(a),y+rr*sin(a),zz))
 f=[]
 for k in range(2):
  for j in range(n):a=k*n+j;b=k*n+(j+1)%n;f.append((a,b,b+n,a+n))
 f.append(tuple(reversed(range(n))));o=mesh(name,v,f,mat,'staffSocket_R')
 for p in o.data.polygons:p.use_smooth=False
crystal('Main crooked ice crystal',(.62,-.14,1.86),.092,.32,cyan);crystal('Small offset crystal',(.51,-.14,1.77),.057,.18,ice)
# Consolidate surfaces by articulation node, preserving material boundaries.
for node in list(nodes):
 obs=[o for o in bpy.context.scene.objects if o.type=='MESH' and o.parent==nodes[node]]
 if len(obs)>1:
  bpy.ops.object.select_all(action='DESELECT')
  for ob in obs:ob.select_set(True)
  bpy.context.view_layer.objects.active=obs[0];bpy.ops.object.join();obs[0].name=node+'_surface'
parts=[o for o in bpy.context.scene.objects if o.type=='MESH']
# Apply common authoredscale to whole asset via coordinates, leave root scale identity.
S=.93
for o in list(bpy.context.scene.objects):
 if o.type=='MESH':
  for v in o.data.vertices:v.co*=S
 # matrix translation scales together, parent inverse otherwise retains old units; rebuild parent locals below.
# Preserve world frames after geometry scaling by redefining object translations and empty local transforms.
# Meshes currently use world-spacevertices with a compensating parent inverse. Reassign identities under joints.
for o in parts:
 # world vertex coordinates were scaled already; object transform might hold sphere scale/rotation/location.
 # Apply all visual transforms before rebuilding parenting to support every generated object consistently.
 pass
# Scale final root uniformly; root keeps sole anchor fixed. Runtime should retain this rest scale.
nodes['wizardRoot'].scale=(S,S,S)
# Undo vertex scale because root provides exact common scaling. This retains nonuniform sphere and bevelboxtransforms.
for o in list(bpy.context.scene.objects):
 if o.type=='MESH':
  for v in o.data.vertices:v.co/=S
bpy.context.view_layer.update()
# Documentation records glTF coordinates, after root scale normalization.
def to_gltf(p):return [round(p[0]*S,6),round(p[2]*S,6),round(-p[1]*S,6)]
rig={'version':'W.0.2','coordinates':'Three/glTF y-up, front +Z; source Blender Z up/front -Y','root':'wizardRoot','rootRestScale':S,'rootAtFootGround':True,'joints':{},'axisContract':'Empty joints have rest rotation identity in glTF. Use local X=forward/back swing, local Y=twist, local Z=side swing; add to saved rest quaternion. Root scale is .93 and must be retained.','physicalModelHeightApprox':2.47,'soleGroundY':.01116,'staffSocket':'staffSocket_R','staffTip':'staffTip','bookSocket':'bookSocket'}
for name,o in nodes.items():
 w=o.matrix_world.translation;rig['joints'][name]={'parent':o.parent.name if o.parent else None,'worldRest':to_gltf(w/S) if o.parent else[0,0,0],'sourceBlenderLocation':list(o.location)}
# Include only the model objects in export; lights/camera exist solely in .blend diagnostic.
bpy.ops.object.select_all(action='DESELECT')
for o in [*nodes.values(),*parts]:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(OUT/'odd-wizard.glb'),export_format='GLB',use_selection=True,export_yup=True,export_apply=True,export_animations=False,export_cameras=False,export_lights=False,export_materials='EXPORT')
(OUT/'rig.json').write_text(json.dumps(rig,ensure_ascii=False,indent=2)+'\n')
# Neutral studio render for shape check, not an in-game screenshot.
world=bpy.data.worlds.new('Soft ivory studio');bpy.context.scene.world=world;world.use_nodes=True;world.node_tree.nodes['Background'].inputs[0].default_value=(.5,.48,.45,1);world.node_tree.nodes['Background'].inputs[1].default_value=.4
floor=material('Diagnostic floor',(.78,.75,.69),.8);bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,0));bpy.context.object.data.materials.append(floor)
def area(name,p,power,size):
 d=bpy.data.lights.new(name,'AREA');d.energy=power;d.shape='DISK';d.size=size;o=bpy.data.objects.new(name,d);bpy.context.collection.objects.link(o);o.location=p;direction=Vector((0,0,1.3))-o.location;o.rotation_euler=direction.to_track_quat('-Z','Y').to_euler()
area('Warm upper left',(-3,-4,6),560,4);area('Cool fill',(3,-2,4),170,3);area('Soft rim',(1,3,5),350,3)
camd=bpy.data.cameras.new('Diagnostic camera');cam=bpy.data.objects.new('Diagnostic camera',camd);bpy.context.collection.objects.link(cam);cam.location=(3.4,-6.4,3.3);target=Vector((0,0,1.27));cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler();camd.type='ORTHO';camd.ortho_scale=3.25;bpy.context.scene.camera=cam
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=48;sc.cycles.use_denoising=False;sc.render.resolution_x=900;sc.render.resolution_y=1000;sc.render.resolution_percentage=100;sc.view_settings.view_transform='AgX';sc.render.image_settings.file_format='PNG';sc.render.filepath=str(OUT/'diagnostic-three-quarter.png');sc.render.film_transparent=False
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'odd-wizard-source.blend'));bpy.ops.render.render(write_still=True)

print('MODEL_DONE',len(parts),str(OUT/'odd-wizard.glb'))
