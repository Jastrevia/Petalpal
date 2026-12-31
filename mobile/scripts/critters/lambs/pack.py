"""Packs the lambs' clips into the Garden's sheets: pack.py <white|blackface|spotted> <out dir> [walk|rest|butt ...], run where f/<lamb>-<walk|rest|butt>/f001.png … are
(ffmpeg -i white-walk.mp4 f/white-walk/f%03d.png).
Keyed as in scripts/critters/video-frames.py; crop 110,0,1040,740 into 281x200 cells, 8 columns. The white lamb also gives the
grey, brown and black ones (coat.py). A walk starts at the frame most like standing, so a lamb that stops on a whole stride
stops standing."""
import sys, os, numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
from coat import coat
name, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
CROP=(110,0,1150,740); W,H,COLS=281,200,8
# The head-butt (2nd take, 2026-12-30: forehead first) goes further right, so its cells are cut 90 px further right (BUTT_SHIFT in
# lambLooks.ts). Cell -> frame of the clip, so that all three meet a forehead at cell 24 (BUTT_HIT) and stand again at the end.
BUTT_CROP=(200,0,1240,740)
BUTT={'white':{0:4,8:22,10:27,14:34,18:46,19:48,23:55,24:57,36:86,46:106,47:108},
 'blackface':{0:22,8:41,10:52,14:60,18:79,19:80,23:85,24:87,36:102,46:117,47:119},
 'spotted':{0:4,8:20,10:28,14:34,18:47,19:49,23:57,24:59,36:92,46:111,47:113}}[name]
PERIOD={'white':39,'blackface':51,'spotted':31}[name]
load=lambda clip,i: np.asarray(Image.open(f'f/{name}-{"butt2" if clip=="butt" else clip}/f{i+1:03d}.png').convert('RGB')).astype(np.float32)/255
def keyed(f):
    key=np.median(np.concatenate([f[:6].reshape(-1,3),f[:,:6].reshape(-1,3),f[:,-6:].reshape(-1,3)]),axis=0)
    d=np.linalg.norm(f-key,axis=2); a=np.clip((d-.16)/.22,0,1); a=a*a*(3-2*a)
    # A dark green ghost the video leaves beside a fast move is backdrop too, not the lamb.
    if clip=='butt': g=np.clip((f[...,1]-np.maximum(f[...,0],f[...,2])-.10)/.25,0,1); a=a*(1-g*g*(3-2*g))
    a=np.asarray(Image.fromarray((a*255).astype(np.uint8)).filter(ImageFilter.MinFilter(3)).filter(ImageFilter.GaussianBlur(.6))).astype(np.float32)/255
    c=np.clip((f-(1-a[...,None])*key)/np.maximum(a[...,None],.25),0,1); c[...,1]=np.minimum(c[...,1],np.maximum(c[...,0],c[...,2]))
    lab,n=ndimage.label(a>.4)
    if n>1:
        size=ndimage.sum_labels(np.ones_like(lab),lab,range(1,n+1)); a=a*ndimage.binary_dilation(lab==1+int(np.argmax(size)),iterations=4)
    return c,a
legs=lambda f: np.clip(1-(f[...,1]-np.maximum(f[...,0],f[...,2]))/.35,0,1)[430:725:4,240:1100:4]
stand=legs(load('walk',0)); cost=[]
L={i:legs(load('walk',i)) for i in range(8,117)}
for s in range(9,116-PERIOD):
    seam=np.mean([np.abs(L[s+k]-L[s+PERIOD+k]).mean() for k in (-1,0,1)]); cost.append((np.abs(L[s]-stand).mean()+max(0,seam-.03)*4,seam,s))
_,seam,start=min(cost)
def slide(i):  # how far the planted hooves go back in a frame
    band=lambda f:[ (o[0].start+o[0].stop)/2 for o in ndimage.find_objects(ndimage.label((legsfull(f)).any(0))[0]) if o[0].stop-o[0].start>4]
    a,b=band(i),band(i+1); return [x-min(b,key=lambda y:abs(y-x)) for x in a if b and abs(min(b,key=lambda y:abs(y-x))-x)<40]
legsfull=lambda i: (lambda f:(f[...,1]-np.maximum(f[...,0],f[...,2])<.2)[698:718])(load('walk',i))
back=[v for i in range(start,start+PERIOD) for v in slide(i) if v>.8]
loop=float(np.median(back))*PERIOD*H/740*78/W
only=sys.argv[3:]
sets={'walk':[start+round(k*PERIOD/32) for k in range(32)],'rest':[k*2 for k in range(32)],'butt':[round(float(np.interp(k,list(BUTT),list(BUTT.values()))))-1 for k in range(48)]}
coats=(None,'grey','brown','black') if name=='white' else (None,)
for clip,ids in sets.items():
    if only and clip not in only: continue
    sheets={c:Image.new('RGBA',(W*COLS,H*-(-len(ids)//COLS))) for c in coats}; done={}
    for k,i in enumerate(ids):
        c,a=keyed(load(clip,i))
        for co in coats:
            rgb=c*255 if co is None else coat(c*255,co)
            # Premultiplied while shrinking, so no dark or green rim.
            pm=np.dstack([rgb*a[...,None],a*255]); ch=[np.asarray(Image.fromarray(pm[...,j].astype(np.float32)).crop(BUTT_CROP if clip=='butt' else CROP).resize((W,H),Image.LANCZOS)) for j in range(4)]
            al=np.clip(ch[3],0,255); col=np.stack([np.clip(ch[j]/np.maximum(al/255,1e-3),0,255) for j in range(3)]+[al],2); col[al<2]=0
            sheets[co].paste(Image.fromarray(col.astype(np.uint8),'RGBA'),(k%COLS*W,k//COLS*H))
    for co,s in sheets.items(): s.save(f'{out}/{co or name}-{clip}.png')
print([(f'{c[0]:.3f}',f'{c[1]:.3f}',c[2]) for c in sorted(cost)[:4]]); print(name,'stride',start,PERIOD,f'seam {seam:.4f} loop {loop:.1f} units, slide {np.median(back):.2f}px')
