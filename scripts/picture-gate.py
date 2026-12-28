#!/usr/bin/env python3
"""Measures finished frames against the look the game promises: picture-gate.py <folder> [name pattern].

A warm lamp, a cool dark, and both in one picture. Prints one line per PNG and fails when a promise is broken. A name
that contains `torch` or `-t` as a word is a view with the flashlight, `dark` one without any lamp in frame,
`passage` one of a corridor; other names count as views with a lamp."""
import glob,os,re,sys
import numpy as np
from PIL import Image

def lab(rgb):
    c=rgb/255.;c=np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
    q=c@np.array([[.4124,.3576,.1805],[.2126,.7152,.0722],[.0193,.1192,.9505]]).T/np.array([.95047,1.,1.08883])
    f=np.where(q>.008856,np.cbrt(np.maximum(q,1e-9)),7.787*q+16/116)
    return 116*f[...,1]-16,500*(f[...,0]-f[...,1]),200*(f[...,1]-f[...,2])
def measure(path):
    L,a,b=lab(np.asarray(Image.open(path).convert('RGB').resize((480,270)),float))
    chroma=np.hypot(a,b);hue=np.arctan2(b,a);deg=np.degrees(hue)%360
    # Colour in near-black cannot be seen, so it does not count.
    w=chroma*(L>3);total=w.sum()+1e-9;R=np.hypot((w*np.cos(hue)).sum(),(w*np.sin(hue)).sum())/total
    p10,p50,p95=np.percentile(L,[10,50,95])
    return dict(p10=p10,p50=p50,p95=p95,mean=L.mean(),under3=(L<3).mean()*100,under5=(L<5).mean()*100,warm=(w*((deg>=30)&(deg<=95))).sum()/total*100,spread=np.degrees(np.sqrt(-2*np.log(max(R,1e-6)))))
def faults(name,m):
    word=lambda s:re.search(r'(^|[^a-z])'+s+r'([^a-z]|$)',name.lower());out=[]
    if m['under3']>60:out.append('%.0f %% below L* 3 (at most 60)'%m['under3'])
    if word('dark'):
        if m['p50']>7:out.append('unlit, but p50 is %.1f (at most 7)'%m['p50'])
        return out
    if m['p95']<30:out.append('p95 %.1f (at least 30)'%m['p95'])
    if word('passage') and not (word('torch') or word('t')):
        if m['p95']<6*max(m['p10'],.5):out.append('p95/p10 %.1f (at least 6)'%(m['p95']/max(m['p10'],.5)))
        if m['spread']<18:out.append('hue spread %.0f (at least 18)'%m['spread'])
    return out
def main():
    if len(sys.argv)<2:sys.exit(__doc__)
    files=sorted(glob.glob(os.path.join(sys.argv[1],sys.argv[2] if len(sys.argv)>2 else '*.png')))
    if not files:sys.exit('no pictures in '+sys.argv[1])
    print('%-34s'%'view',*('%6s'%k for k in ('p10','p50','p95','mean','<3 %','<5 %','warm%','spread')));rows,bad=[],0
    for path in files:
        m=measure(path);name=os.path.splitext(os.path.basename(path))[0];rows.append(m);wrong=faults(name,m);bad+=len(wrong)
        print('%-34s'%name[:34],*('%6.1f'%v for v in m.values()),*(['  <- '+'; '.join(wrong)] if wrong else []))
    mean={k:float(np.mean([r[k] for r in rows])) for k in rows[0]};print('%-34s'%'mean of all',*('%6.1f'%v for v in mean.values()))
    # Single views may be dark or bright; the game as a whole may not. A handful of pictures proves nothing about it.
    if len(rows)>=9:
        if mean['under3']>35:bad+=1;print('on average %.0f %% below L* 3 (at most 35)'%mean['under3'])
        if not 8<=mean['mean']<=14:bad+=1;print('mean L* %.1f (8 to 14)'%mean['mean'])
    print('ok' if not bad else '%d broken'%bad);sys.exit(1 if bad else 0)
if __name__=='__main__':main()
