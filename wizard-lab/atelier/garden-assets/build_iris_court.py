"""Paint the first chapter's botanical courtyard in garden coordinates."""
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
import random, math, argparse
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--quiet-paths',action='store_true',help='Use the muted celadon paving of the first-chapter encounter trial.')
quiet=parser.parse_args().quiet_paths
out=Path(__file__).with_name('iris-court-quiet.webp' if quiet else 'iris-court.webp')
W,H=704,928; scale=W/44; rng=random.Random(16251)
# The paint follows the curved walks on either side of the existing glasshouse.
y,x=np.meshgrid(np.linspace(-29,29,H),np.linspace(-22,22,W),indexing='ij')
center=.65*np.sin(y*.18);fork=4.5*np.exp(-((y+6.5)/4.25)**2)
dist=np.minimum(abs(x-center-fork),abs(x-center+fork))
for row in [-11,1,12.4]:dist=np.minimum(dist,abs(y-row-.55*np.sin(x*.24)))
xx=x+1.3*np.sin(y*.12);yy=y+1.6*np.sin(x*.11)
weights=np.array([.36+.72*np.exp(-((xx/14)**2+((yy+3)/19)**2)),1.7*np.exp(-(((xx+11)/10)**2+((yy+9)/15)**2)),1.7*np.exp(-(((xx-11.5)/11)**2+((yy+3.8)/16)**2)),1.65*np.exp(-(((xx-2.5)/15)**2+((yy-15)/12)**2))])
weights/=weights.sum(axis=0)
def blend(colors):return np.einsum('kij,kc->ijc',weights,np.array(colors,dtype=float))
def smooth(v):v=np.clip(v,0,1);return v*v*(3-2*v)
def fade(a,b,k):return a*(1-k[...,None])+b*k[...,None]
# Footprints of the gardens, planters and foliage in the original 36 x 48 court.
# Each entry is centre X/Z, X/Z radius and opacity.
contact_ellipses = [
    (-2.25, -0.63, 0.648, 0.432, 0.23), (2.55, 1.17, 0.648, 0.432, 0.23), (-2.25, -0.63, 0.43875, 0.2925, 0.15),
    (0.2, -6.2, 3.1, 1.15, 0.27), (12.2, -15.7, 1.86, 0.69, 0.27), (-11.8, 15.3, 1.86, 0.69, 0.27),
    (-4.85, -1.63, 1.1475, 0.765, 0.13), (5.05, -1.93, 1.188, 0.792, 0.13), (-5.25, 4.77, 1.1475, 0.765, 0.13),
    (5.75, 4.97, 1.08, 0.72, 0.13), (-9.05, -7.53, 1.5525, 1.035, 0.13), (-12.15, -12.33, 1.485, 0.99, 0.13),
    (-9.15, -14.83, 1.2825, 0.855, 0.13), (-14.05, -5.13, 1.512, 1.008, 0.13), (-4.05, -9.83, 0.5805, 0.387, 0.23),
    (4.65, -10.33, 0.5805, 0.387, 0.23), (-13.85, 12.27, 0.5805, 0.387, 0.23), (14.15, -13.03, 0.5805, 0.387, 0.23),
    (-3.95, 3.47, 0.513, 0.342, 0.13), (-4.5, 3.87, 0.3915, 0.261, 0.13), (5.15, 3.77, 0.459, 0.306, 0.13),
    (3.85, 10.47, 0.7425, 0.495, 0.13), (5.25, 10.67, 0.5535, 0.369, 0.13), (4.05, 14.97, 0.81, 0.54, 0.13),
    (6.45, 16.37, 0.6075, 0.405, 0.13), (-3.65, 14.97, 0.6345, 0.423, 0.13), (-7.05, 18.77, 0.702, 0.468, 0.13),
    (9.75, 18.87, 0.621, 0.414, 0.13), (13.15, 8.57, 0.567, 0.378, 0.13), (-13.55, -18.63, 0.6075, 0.405, 0.13),
    (11.65, -3.63, 0.70875, 0.4725, 0.15), (10.75, -4.13, 0.37125, 0.2475, 0.15), (12.35, -2.93, 0.351, 0.234, 0.15),
    (12.05, -4.63, 0.3375, 0.225, 0.15), (14.85, -0.53, 0.675, 0.45, 0.15), (9.35, -7.23, 0.5535, 0.369, 0.15),
    (15.75, -7.93, 0.4725, 0.315, 0.15), (-14.95, 3.87, 0.57375, 0.3825, 0.15),
]
ao=np.ones_like(x)
for cx,cy,rx,ry,a in contact_ellipses:
    ds=((x-cx)/rx)**2+((y-cy)/ry)**2
    ao*=1-a*np.exp(-1.7*ds)*(ds<6)
# Broad, painterly moss values. Keep all high-contrast marks on the glasshouse.
grass=blend([[81,134,107],[105,135,99],[68,139,126],[132,146,92]])
grass+=(3*np.sin(y*.84+x*.97)+2.7*np.cos(y*1.72-x*.24)+2.2*np.cos(x*.35+y*.28))[...,None]
# Beds of staggered, rounded flagstones and warm narrow sandstone edging.
tileW,tileH=1.04,.73
row=np.floor((y+.24)/tileH);u=((x+.52*(row%2))%tileW)/tileW;v=((y+.24)%tileH)/tileH
groove=np.minimum(np.minimum(u,1-u)*tileW,np.minimum(v,1-v)*tileH)
corner=np.minimum(u,1-u)*tileW+np.minimum(v,1-v)*tileH
groove=np.minimum(groove,(corner-.053)*.71)
edge=smooth((groove+.013)/.060)
variation=np.sin(np.floor((x+.52*(row%2))/tileW)*45.77+row*57.88)*2.9
tile=np.stack((155+variation,166+variation,145+variation),axis=-1)
tile+=((1-v)*2.4+np.sin(x*2+y*3)*1.7)[...,None]
tile=fade(np.array([113,133,116]),tile,edge)
if quiet:
    # Keep the form of each inset stone, soften fine joints on the phone-sized floor.
    # The path and its sun-warmed shoulder read as one material in motion.
    tile=fade(np.array([105,123,116]),np.array([128,143,132]),edge)
    tile+=(variation*.44+(1-v)*1.2+np.sin(y*.68+x*.23)*1.7)[...,None]
curb=np.abs(dist-1.40);border=1-smooth((curb-.034)/.095)
rock=fade(tile,np.array([147,145,122] if quiet else [175,165,130]),border)
court=fade(grass,rock,1-smooth((dist-1.47)/.25))
# The four adjacent gardens share a turf edge, faded into the lawn.
verge=np.exp(-((dist-1.93)/.22)**2)*(0.45+.18*np.cos(x*.75+y*.7))
court=fade(court,np.array([61,107,86]),verge*.35)
im=Image.fromarray(np.uint8(np.clip(court,0,255)))
paint=ImageDraw.Draw(im,'RGBA')
def xy(p):return ((p[0]+22)*scale,(p[1]+29)*scale)
def path(points,col,width):
 paint.line([xy(p) for p in points],fill=col,width=max(1,round(width*scale)),joint='curve')
def poly(points,col):paint.polygon([xy(p) for p in points],fill=col)
def leaf(cx,cy,angle,l,w,col):
 # Asymmetric lanceolate leaf, offset rib.
 a,b=math.cos(angle),math.sin(angle)
 poly([(cx+a*l*t-b*ww*w,cy+b*l*t+a*ww*w)for t,ww in [(0,0),(.27,.60),(.58,.80),(1,0),(.60,-.34),(.28,-.66)]],col)
def eyelet(cx,cy,angle,ln,col):
 a,b=math.cos(angle),math.sin(angle)
 poly([(cx+a*ln,cy+b*ln),(cx-b*ln*.38,cy+a*ln*.38),(cx-a*ln*.79,cy-b*ln*.79),(cx+b*ln*.38,cy-a*ln*.38)],col)
def lawn(x,y):
 ix=int((x+22)*scale);iy=int((y+29)*scale)
 return 0<ix<W and 0<iy<H and dist[iy,ix]>1.69
# Hand-painted clusters follow the edges of the paths in the four biomes.
for i in range(4700):
 cx=rng.uniform(-21,21);cy=rng.uniform(-28,28)
 if not lawn(cx,cy):continue
 intone=(rng.randrange(2)==0);ang=rng.uniform(-math.pi,math.pi)
 if intone: color=(163,182,126,rng.randrange(36,88))
 else:color=(44,95,77,rng.randrange(39,86))
 for j in range(rng.randrange(2,5)):
  leaf(cx+rng.uniform(-.16,.16),cy+rng.uniform(-.15,.15),ang+rng.uniform(-.95,.95),rng.uniform(.13,.39),rng.uniform(.035,.085),color)
# Low prostrate flowering leaves grow near existing beds. No luminous flecks or target markers.
for bx,by,tint in [(-4.8,-1.8,(200,144,145)),(4.9,-2.1,(185,150,182)),(-5.4,4.6,(194,146,159)),(5.6,4.8,(206,181,115)),(-12,-12,(201,146,160)),(12,-4,(136,187,173)),(-13,9,(206,171,117)),(13,14,(195,159,155))]:
 for i in range(38):
  u=rng.random()*math.tau;r=rng.uniform(.8,2.1);cx=bx+math.cos(u)*r;cy=by+math.sin(u)*r*.7
  if not lawn(cx,cy):continue
  for j in range(4):leaf(cx,cy,u+j*1.76,.26,.09,(61,102,81,116))
  if i%2:
   for j in range(3):leaf(cx,cy,u+j*2.09,.105,.07,(*tint,160))
# Mosaic threshold under the arch, and four flat compass petals in the plaza.
# Keep the plant motif open and embedded in the stone; the moving hazard markers stay clear.
altar=(0,-.4)
for s in [-1,1]:
 for flip in [-1,1]:
  phi=math.atan2(flip,s)
  dx,dy=math.cos(phi),math.sin(phi)
  def at(u,v):return (altar[0]+dx*u-dy*v,altar[1]+dy*u+dx*v)
  pts=[at(1.15,0),at(1.69,.235),at(2.12,0),at(1.69,-.235)]
  poly(pts,(91,128,110,185));path(pts+[pts[0]],(175,159,113,222),.065)
  path([at(1.39,0),at(1.77,0),at(1.97,0)],(171,160,112,215),.058)
  for a in [-1,1]:
   path([at(1.32,a*.28),at(1.57,a*.415),at(1.77,a*.39)],(101,137,115,170),.064)
# Pale tread, recessed flower doormat. Leaves around doorway fall onto the path.
for i in range(4):
 for side in [-1,1]:
  eyelet(side*(.27+.1*i),-4.89-i*.047,side*-.72, .16,(95,137,122,190))
for u in range(17):
 cx=rng.uniform(-3.70,2.9);cy=rng.uniform(-5.45,-4.1)
 leaf(cx,cy,rng.uniform(0,math.tau),rng.uniform(.095,.205),.054,(174,136,95,155))
# Each ward occupies its existing collision centre. These four flat mosaics
# have broad breaks and no glowing perimeter, distinct from combat tells.
def ward_court(cx,cy,kind,petals,hue):
    to_hub=math.atan2(-cy-.4,-cx)
    C,S=math.cos(to_hub),math.sin(to_hub)
    def polar(r,a):return cx+r*math.cos(a),cy+r*math.sin(a)
    def radial(a,s,t):return cx+math.cos(a)*s-math.sin(a)*t,cy+math.sin(a)*s+math.cos(a)*t
    # Recessed stone with a banked lip and four cut corners.
    apron=[polar(2.51 if i%2==0 else 2.40,to_hub+(i+.5)*math.tau/8)for i in range(8)]
    poly([(u+.07,v+.10)for u,v in apron],(66,99,86,185))
    poly(apron,(115,141,124,255))
    path(apron+[apron[0]],(161,163,132,235),.10)
    # A modest, broken lead-in meets the nearest walk. Staggered pairs step
    # out of the octagon, so the player can follow the approach from either side.
    for j in range(3):
        u=2.88+j*.59
        for side in [-1,1]:
            center_v=side*(.31+(.13 if j==1 else 0))
            def tread(t,v):return cx+C*(u+t)-S*(center_v+v),cy+S*(u+t)+C*(center_v+v)
            tile=[tread(-.17,-.21),tread(.13,-.22),tread(.23,-.10),tread(.18,.19),tread(-.13,.21),tread(-.21,.04)]
            poly([(x+.05,y+.04)for x,y in tile],(87,109,95,155))
            poly(tile,(146,157,132,223));path(tile[:3],(181,178,144,230),.06)
    # Four independently readable families: pointed horns, round spore caps,
    # hooked briar leaves, and a six-lobed pollen corolla.
    for i in range(petals):
        a=to_hub+(i+.5)*math.tau/petals
        def p(s,t=0):return radial(a,s,t)
        if kind=='horn':
            shape=[p(.65),p(1.15,-.42),p(1.82,-.36),p(2.28),p(1.52,.32),p(1.18,.36)]
        elif kind=='spore':
            shape=[p(.73),p(1.27,-.16),p(1.42,-.52),p(1.78,-.55),p(2.03,-.32),p(2.14),p(2.05,.31),p(1.76,.53),p(1.43,.50),p(1.28,.18)]
        elif kind=='briar':
            shape=[p(.69),p(1.14,-.42),p(1.38,-.37),p(1.56,-.55),p(1.72,-.42),p(2.22,-.42),p(2.00,.03),p(1.64,.28),p(1.43,.38)]
        else:
            shape=[p(.68),p(1.11,-.36),p(1.68,-.39),p(2.05,-.20),p(2.15),p(1.97,.23),p(1.65,.40),p(1.20,.29)]
        poly(shape,(*hue,255));path(shape+[shape[0]],(71,111,102,248),.086)
        path([p(.77),p(1.36),p(1.84,-.10 if kind=='briar' else 0)],(201,178,125,222),.105)
        if kind=='spore':
            path([p(1.40,-.45),p(1.47,-.12),p(1.49,.15),p(1.41,.43)],(213,187,137,235),.067)
        elif kind=='pollen':
            eyelet(*p(1.69),a,.16,(222,188,124,225))
        # Each segment stops well before its neighbour; there is no ring.
        aa=a+math.pi/petals
        for side in [-1,1]:
            line=[polar(2.06,aa+side*t)for t in (.04,.10,.16)]
            path(line,(184,170,128,224),.085)
    for i in range(4):
        a=to_hub+i*math.tau/4
        eyelet(*polar(2.22,a),a,.18,(195,177,129,219))
ward_court(12.4,14.3,'horn',4,(177,154,100))
ward_court(-13,9.3,'spore',4,(151,130,157))
ward_court(-12.2,-14.4,'briar',4,(166,124,129))
ward_court(13.8,-9.8,'pollen',6,(105,159,144))

# Reapply plant and architectural contact shadows from the verified original geometry.
rgb=np.asarray(im,dtype=float)*(ao[...,None]**1.24)
# Broad directional shadow from the larger lantern and its side bays, aligned away from the main light.
for cx,cy,rx,ry,strength in [(0,-6.00,2.69,1.16,.15),(.67,-5.71,2.06,.61,.08),(12,-15.8,1.42,.64,.15),(-12,15.1,1.42,.64,.15),(0,-.25,1.18,.60,.14)]:
 rgb*=1-strength*np.exp(-1.27*(((x-cx)/rx)**2+((y-cy)/ry)**2))[...,None]
im=Image.fromarray(np.uint8(np.clip(rgb,0,255)))
im.save(out,'WEBP',quality=85,method=6)
print(out,im.size,out.stat().st_size)
