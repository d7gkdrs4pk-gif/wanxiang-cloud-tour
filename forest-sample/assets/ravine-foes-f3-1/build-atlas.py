"""Technical cropping/constant-scale packing of original ImageGen RGBA artwork.
No visual generation, repainting, chroma key, or third-party asset download.
Run from any directory with Python/Pillow: python build-atlas.py
"""
from pathlib import Path
from PIL import Image, ImageDraw
import hashlib,json
A=Path(__file__).resolve().parent
source=Image.open(A/'source.png').convert('RGBA');W,H=source.size
assert (W,H)==(1254,1254),(W,H)
# The generated sheet's actual empty row gutter is y539..583, not H/2.
# These nonuniform source cells keep the complete lower antlers intact.
rects=[(0,0,627,560),(627,0,1254,560),(0,560,627,1254),(627,560,1254,1254)]
names=['reed-idle','reed-attack','boss-idle','boss-attack'];cell=256;anchor=(128,232)
crops=[];source_rects=[];source_bboxes=[];removed=0
for name,r in zip(names,rects):
 original=source.crop(r);alpha=original.getchannel('A');b=alpha.point(lambda x:255 if x>32 else 0).getbbox();assert b,name
 assert b[0]>3 and b[1]>3 and b[2]<original.width-3 and b[3]<original.height-3,(name,b)
 histogram=alpha.histogram();removed+=sum(histogram[1:13])
 # Only discard nearly invisible alpha noise; keep surviving RGB and alpha.
 original.putalpha(alpha.point(lambda x:0 if x<=12 else x))
 trim=(max(0,b[0]-2),max(0,b[1]-2),min(original.width,b[2]+2),min(original.height,b[3]+2))
 crops.append(original.crop(trim));source_bboxes.append(list(b))
 source_rects.append({'cellRect':[r[0],r[1],r[2]-r[0],r[3]-r[1]],'trimRect':list(trim)})
scales={}
for key,indices in [('reed',[0,1]),('boss',[2,3])]:
 pair=[crops[i]for i in indices];scales[key]=min(224/max(im.width for im in pair),212/max(im.height for im in pair))
atlas=Image.new('RGBA',(512,512));frames=[]
for i,(name,crop)in enumerate(zip(names,crops)):
 row,col=divmod(i,2);key=name.split('-')[0];scale=scales[key]
 resized=crop.resize((round(crop.width*scale),round(crop.height*scale)),Image.Resampling.LANCZOS)
 px=round(anchor[0]-resized.width/2);py=anchor[1]-resized.height
 atlas.alpha_composite(resized,(col*cell+px,row*cell+py));local=Image.new('RGBA',(cell,cell));local.alpha_composite(resized,(px,py));b=local.getchannel('A').point(lambda x:255 if x>8 else 0).getbbox();assert b
 frames.append({'name':name,'x':col*cell,'y':row*cell,'w':cell,'h':cell,'rect':{'x':col*cell,'y':row*cell,'w':cell,'h':cell},'anchor':{'x':128,'y':232},'bounds':{'x':b[0],'y':b[1],'w':b[2]-b[0],'h':b[3]-b[1]},'facing':'down-left','pose':'idle'if col==0 else'attack','source':source_rects[i],'sourceAlphaBounds':source_bboxes[i],'sourceScale':scale})
atlas.save(A/'atlas.png',optimize=True);atlas.save(A/'atlas.webp','WEBP',lossless=True,method=6,exact=True)
webp=Image.open(A/'atlas.webp').convert('RGBA');assert webp.tobytes()==atlas.tobytes()
checks=[]
for f in frames:
 c=webp.crop((f['x'],f['y'],f['x']+cell,f['y']+cell));a=c.getchannel('A')
 for r in [(0,0,cell,8),(0,cell-8,cell,cell),(0,0,8,cell),(cell-8,0,cell,cell)]:assert a.crop(r).getbbox()is None,(f['name'],r)
 checks.append({'name':f['name'],'emptyGuardPixels':8,'bounds':f['bounds'],'scale':f['sourceScale']})
species={}
for key,idx,height in [('reed',0,56),('boss',2,120)]:
 nominal=frames[idx]['bounds']['h'];species[key]={'idle':key+'-idle','attack':key+'-attack','nominalBodyHeightPixels':nominal,'recommendedVisibleHeightCSS':height,'recommendedCellDrawHeightCSS':round(cell*height/nominal,6),'groundAnchor':{'x':128,'y':232},'mirrorForRight':True,'flying':False,'animationScaleRule':'One shared source scale and runtime cell draw scale per species; never normalize each pose independently.'}
meta={'version':'F.3.1','image':'atlas.webp','png':'atlas.png','width':512,'height':512,'columns':2,'rows':2,'cellWidth':256,'cellHeight':256,'coordinates':'top-left source texture pixels; anchor/bounds relative to cell','alpha':True,'frames':frames,'species':species,'aliases':{key+'-walk':key+'-attack'for key in species},'source':'Original OpenAI ImageGen creature artwork generated for this project. No third-party game creatures.','technicalProcessing':'Nonuniform source row cells follow the actual empty gutter; trim alpha bounds with margin, discard alpha <=12 noise only, use one scale per species, pack at fixed foot baseline, lossless encode. No repaint or chroma key.'}
(A/'atlas.json').write_text(json.dumps(meta,ensure_ascii=False,indent=2)+'\n')
# Diagnostic layout at true normal CSS body sizes, not a game screenshot.
preview=Image.new('RGB',(640,360),(52,75,63));d=ImageDraw.Draw(preview)
for i,f in enumerate(frames):
 row,col=divmod(i,2);key=f['name'].split('-')[0];sp=species[key];side=round(sp['recommendedCellDrawHeightCSS']);spr=atlas.crop((f['x'],f['y'],f['x']+cell,f['y']+cell)).resize((side,side),Image.Resampling.LANCZOS);footx=160+col*320;footy=130+row*170;x=footx-round(anchor[0]/cell*side);y=footy-round(anchor[1]/cell*side);preview.paste(spr,(x,y),spr);d.text((col*320+24,row*170+141),f['name']+' / '+str(sp['recommendedVisibleHeightCSS'])+' CSS px',fill=(229,231,204))
d.text((24,338),'Diagnostic atlas layout; not gameplay or FPS evidence.',fill=(187,204,177));preview.save(A/'preview-css.png')
files={p.name:{'bytes':p.stat().st_size,'SHA256':hashlib.sha256(p.read_bytes()).hexdigest()}for p in [A/'source.png',A/'atlas.png',A/'atlas.webp',A/'atlas.json']}
report={'scope':'Technical atlas checks on original RGBA artwork; no browser/gameplay/FPS test.','sourceDimensions':[W,H],'runtimeDimensions':[512,512],'frames':4,'sourceRowSplitY':560,'sourceCells':source_rects,'lowAlphaThreshold':12,'lowAlphaNonzeroSourcePixelsRemoved':removed,'survivingAlphaUnmodified':True,'emptyGuardPixels':8,'allSpritesCompleteInsideSourceCells':True,'allCellsUnclipped':True,'sameSourceScalePerSpecies':all(frames[a]['sourceScale']==frames[b]['sourceScale']for a,b in [(0,1),(2,3)]),'losslessWebPMatchesPNG':True,'checks':checks,'files':files,'species':species}
(A/'technical-qa.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps({'files':files,'species':species,'alphaNoisePixelsRemoved':removed},ensure_ascii=False))
