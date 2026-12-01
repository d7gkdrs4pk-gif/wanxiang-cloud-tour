"""Technical RGBA crop/constant-scale pack of original generated art; no repaint.
All poses share one source-to-atlas scale. Foot anchors are authored separately
from alpha bounds: a landing fist is in front of the feet, not a foot anchor.
"""
from pathlib import Path
from PIL import Image,ImageDraw
import json,hashlib
A=Path(__file__).resolve().parent
source=Image.open(A/'source.png').convert('RGBA');assert source.size==(1536,1024)
# The bottom-row gutter lies slightly left of512; preserve the complete
# exposed pose's left hand rather than slicing it at the nominal grid line.
entries=[
 ('ogre-idle',(0,0,512,512),(238,476),(233,322)),
 ('ogre-slam-windup',(512,0,1024,512),(244,472),(243,306)),
 ('ogre-slam-impact',(1024,0,1536,512),(316,452),(260,328)),
 ('ogre-torrent',(0,512,488,1024),(274,463),(248,286)),
 ('ogre-exposed',(488,512,1010,1024),(245,465),(270,284)),
 ('ogre-hurt',(1010,512,1536,1024),(300,474),(266,300)),
]
cell=256;anchor=(128,208);scale=.38
atlas=Image.new('RGBA',(768,512));frames=[];checks=[]
for i,(name,r,foot,core)in enumerate(entries):
 src=source.crop(r);alpha=src.getchannel('A');src.putalpha(alpha.point(lambda x:0 if x<=12 else x));b=alpha.point(lambda x:255 if x>32 else 0).getbbox();assert b,name
 trim=(max(0,b[0]-2),max(0,b[1]-2),min(src.width,b[2]+2),min(src.height,b[3]+2));crop=src.crop(trim)
 scaled=crop.resize((round(crop.width*scale),round(crop.height*scale)),Image.Resampling.LANCZOS)
 px=round(anchor[0]-(foot[0]-trim[0])*scale);py=round(anchor[1]-(foot[1]-trim[1])*scale)
 local=Image.new('RGBA',(cell,cell));assert px>=8 and py>=8 and px+scaled.width<=248 and py+scaled.height<=248,(name,px,py,scaled.size)
 local.alpha_composite(scaled,(px,py));bounds=local.getchannel('A').point(lambda x:255 if x>8 else 0).getbbox();assert bounds
 col=i%3;row=i//3;atlas.alpha_composite(local,(col*cell,row*cell))
 frame={'name':name,'rect':[col*cell,row*cell,cell,cell],'anchor':list(anchor),'alphaBounds':[bounds[0],bounds[1],bounds[2]-bounds[0],bounds[3]-bounds[1]],'core':[round(anchor[0]+(core[0]-foot[0])*scale,4),round(anchor[1]+(core[1]-foot[1])*scale,4)],'sourceCell':list(r),'sourceTrim':list(trim),'sourceFoot':list(foot),'sourceCore':list(core),'sourceScale':scale,'pose':name.removeprefix('ogre-')}
 frames.append(frame);checks.append({'pose':name,'bounds':list(bounds),'footAnchor':list(anchor),'sourceFoot':list(foot),'guardPixels':min(bounds[0],bounds[1],256-bounds[2],256-bounds[3])})
atlas.save(A/'atlas.png',optimize=True);atlas.save(A/'atlas.webp',lossless=True,quality=100,method=6,exact=True)
assert Image.open(A/'atlas.webp').convert('RGBA').tobytes()==atlas.tobytes()
nominal=frames[0]['alphaBounds'][3];sp={'idle':'ogre-idle','recommendedVisibleHeightCSS':128,'recommendedCellDrawHeightCSS':round(256*128/nominal,7),'nominalBodyHeightPixels':nominal,'groundAnchor':list(anchor),'mirrorForRight':True,'oneScaleAllPoses':True}
meta={'version':'F.3.2','image':'atlas.webp','width':768,'height':512,'columns':3,'rows':2,'cellWidth':256,'cellHeight':256,'alpha':True,'frames':frames,'species':{'ogre':sp},'source':'Original OpenAI ImageGen six-pose River Rock Ogre, generated2026-12-01 for this project; no third-party creature art.','technicalProcessing':'RGBA crop with alpha<=12 noise discarded; fixed shared .38 scale; authored per-pose foot anchors, fixed atlas foot anchor128,208; lossless WebP; no repaint/chroma key.'}
(A/'atlas.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
# Diagnostic only: exact normal CSS source sprite sizes, not game or performance proof.
preview=Image.new('RGB',(900,450),(57,77,61));d=ImageDraw.Draw(preview);side=round(sp['recommendedCellDrawHeightCSS']);footy=[190,405]
for i,f in enumerate(frames):
 row,col=divmod(i,3);spr=atlas.crop((f['rect'][0],f['rect'][1],f['rect'][0]+256,f['rect'][1]+256)).resize((side,side),Image.Resampling.LANCZOS);x=col*300+150-round(128/256*side);y=footy[row]-round(208/256*side);preview.paste(spr,(x,y),spr);d.line((col*300+128,footy[row],col*300+172,footy[row]),fill='#d1dec1');d.text((col*300+14,row*215+200),f['name']+' / idle128CSS',fill='#d4dfc3')
preview.save(A/'preview-css.png')
files={p.name:{'bytes':p.stat().st_size,'SHA256':hashlib.sha256(p.read_bytes()).hexdigest()}for p in [A/'source.png',A/'atlas.png',A/'atlas.webp',A/'atlas.json']}
qa={'scope':'Technical atlas alpha/geometry/pixel packing only; no gameplay or device-FPS claim.','sourceDimensions':list(source.size),'runtimeDimensions':[768,512],'frames':6,'commonSourceScale':scale,'losslessWebPMatchesPNG':True,'minimumEmptyGuardPixels':min(c['guardPixels']for c in checks),'allFootAnchorsEqual':True,'checks':checks,'files':files,'species':sp}
(A/'technical-qa.json').write_text(json.dumps(qa,ensure_ascii=False,indent=2)+'\n');print(json.dumps({'files':files,'species':sp,'minimumGuard':qa['minimumEmptyGuardPixels']},ensure_ascii=False))
