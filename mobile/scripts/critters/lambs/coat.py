"""Recolours the white lamb's wool: grey, brown and black lambs from the white one's frames, no new clips.
Wool keeps its curls (light and shade become the new coat's own light and dark); eye, pink ears and hooves stay."""
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
# dark -> light stops of each coat (sRGB), the face and legs a little apart from the wool as on the portraits
COATS = {
 'grey':  dict(stops=[(52,50,62),(104,102,116),(152,150,163),(196,194,204),(230,228,234)], blush=.9),
 'brown': dict(stops=[(34,18,12),(70,38,25),(103,60,39),(137,86,57),(178,125,88)], blush=.35),
 'black': dict(stops=[(7,7,9),(18,17,20),(31,29,34),(48,46,53),(80,77,87)], blush=.0),
}
def coat(rgb, name):
    """rgb: float array h,w,3 (0..255), backdrop already removed; returns the recoloured array."""
    c = COATS[name]; a = rgb/255.; mx, mn = a.max(2), a.min(2); lum = a@[.299,.587,.114]; sat = (mx-mn)/np.maximum(mx,1e-3)
    r,g,b = a[...,0],a[...,1],a[...,2]
    smooth = lambda x,lo,hi: np.clip((x-lo)/(hi-lo),0,1)**2*(3-2*np.clip((x-lo)/(hi-lo),0,1))
    pink = smooth(r-g,.10,.20)*smooth(b-g+.06,0,.08)          # inner ears, nose, blush
    dark = 1-smooth(lum,.34,.52)                                # eye, lashes, hooves, mouth line
    dark = np.maximum(dark, 0)
    t = np.clip((lum-.50)/(.985-.50),0,1)**1.25
    s = np.array(c['stops'],float)/255; x = t*(len(s)-1); i = np.clip(x.astype(int),0,len(s)-2); f=(x-i)[...,None]
    new = s[i]*(1-f)+s[i+1]*f
    pk = a*np.array([.58,.52,.54]) if name=='black' else a*np.array([.92,.82,.84])
    new = new*(1-pink[...,None])+pk*pink[...,None]
    # The eye keeps its catch-lights (bright specks inside the dark), and on a black coat its brown shows a little more.
    solid, n = ndimage.label(ndimage.binary_opening(dark>.5, iterations=3))
    size = ndimage.sum_labels(np.ones_like(solid), solid, range(1,n+1)) if n else []
    core = np.isin(solid, [i+1 for i,v in enumerate(size) if v < 6000]) & (np.abs(a).sum(2)>.001)   # (not the empty backdrop)
    around = ndimage.binary_dilation(core, iterations=3) & (dark>.3) | core
    hole, n = ndimage.label(ndimage.binary_fill_holes(around) & ~around)
    size = ndimage.sum_labels(np.ones_like(hole), hole, range(1,n+1)) if n else []
    eye = around | np.isin(hole, [i+1 for i,v in enumerate(size) if v < 500])
    eye &= pink < .4   # (not the shadow inside an ear, which would light up red on the black coat)
    spark = ndimage.gaussian_filter((eye & (dark<.6) & (lum>.6)).astype(float), .7)
    lit = a*np.array([1.5,1.4,1.3]) if name=='black' else a
    out = new*(1-dark[...,None])+np.where((eye & (sat>.25))[...,None],lit,a)*dark[...,None]
    out = out*(1-spark[...,None])+a*spark[...,None]
    return np.clip(out*255,0,255)
if __name__ == '__main__':
    import os, sys
    L=os.path.dirname(os.path.abspath(__file__))+'/'; im=Image.open(L+'white-key.png').convert('RGB'); a=np.asarray(im).astype(float)
    k=np.clip((a[...,1]-np.maximum(a[...,0],a[...,2]))/90,0,1); al=1-k
    fg=a.copy(); fg[...,1]=np.minimum(fg[...,1],np.maximum(a[...,0],a[...,2]))
    s=Image.new('RGB',(1536,864),'#7f9a5e')
    for i,n in enumerate((None,'grey','brown','black')):
        o=coat(fg,n) if n else fg; p=Image.fromarray(np.dstack([o,al*255]).astype(np.uint8),'RGBA').resize((768,432),Image.LANCZOS); s.paste(p,(i%2*768,i//2*432),p)
    s.save(L+'coats.jpg',quality=92)
