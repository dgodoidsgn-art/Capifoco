import re,sys,os,math
import numpy as np
def s2l(c):
    c=np.asarray(c,float); return np.where(c<=0.04045,c/12.92,((c+0.055)/1.055)**2.4)
def l2s(c):
    c=np.clip(c,0,1); return np.where(c<=0.0031308,c*12.92,1.055*c**(1/2.4)-0.055)
M1=np.array([[0.4122214708,0.5363325363,0.0514459929],[0.2119034982,0.6806995451,0.1073969566],[0.0883024619,0.2817188376,0.6299787005]])
M2=np.array([[0.2104542553,0.7936177850,-0.0040720468],[1.9779984951,-2.4285922050,0.4505937099],[0.0259040371,0.7827717662,-0.8086757660]])
iM2=np.linalg.inv(M2); iM1=np.linalg.inv(M1)
def rgb2lab(rgb): return (np.cbrt(s2l(rgb)@M1.T))@M2.T
def lab2lin(lab): return ((lab@iM2.T)**3)@iM1.T
def shift(rgb):
    """rgb: (...,3) 0..1 -> recolored"""
    lab=rgb2lab(rgb); L,a,b=lab[...,0],lab[...,1],lab[...,2]
    C=np.hypot(a,b); h=(np.degrees(np.arctan2(b,a))+360)%360
    m=(h>=195)&(h<=320)&(C>=0.012)
    import os
    H0=float(os.environ.get('GH','152'));SP=float(os.environ.get('GS','0.35'));CS=float(os.environ.get('GC','1'));LS=float(os.environ.get('GL','1'))
    nh=np.radians(H0+(h-262)*SP)
    out=rgb.copy().astype(float)
    if not m.any(): return out
    Lm,Cm,hm=L[m],C[m]*CS,nh[m]
    Lm=np.where(Cm>0.06,Lm*LS,Lm)
    lo=np.zeros_like(Cm); hi=Cm.copy()
    def lin(Cc): return lab2lin(np.stack([Lm,Cc*np.cos(hm),Cc*np.sin(hm)],-1))
    ok=np.all((lin(hi)>=-1e-4)&(lin(hi)<=1+1e-4),-1)
    for _ in range(22):
        mid=(lo+hi)/2; g=np.all((lin(mid)>=-1e-4)&(lin(mid)<=1+1e-4),-1)
        lo=np.where(g,mid,lo); hi=np.where(g,hi,mid)
    Cf=np.where(ok,Cm,lo)
    out[m]=l2s(lin(Cf)); return out
def hx(s):
    r=int(s[0:2],16)/255,int(s[2:4],16)/255,int(s[4:6],16)/255
    o=shift(np.array([r]))[0]; return ''.join('%02X'%int(round(v*255)) for v in o)
def keepcase(orig,new): return new if orig.isupper() or not orig.isalpha() and orig.upper()==orig else new.lower()
def text(s):
    s=re.sub(r'(?<![0-9A-Za-z&])#([0-9A-Fa-f]{6})(?![0-9A-Za-z])',lambda m:'#'+(hx(m.group(1)) if m.group(1).isupper() or m.group(1).isdigit() else hx(m.group(1)).lower()),s)
    s=re.sub(r'(?<![0-9A-Za-z&])#([0-9A-Fa-f]{2})([0-9A-Fa-f]{6})(?![0-9A-Za-z])',lambda m:'#'+m.group(1)+hx(m.group(2)),s)  # #AARRGGBB (android)
    s=re.sub(r'(?<![0-9A-Za-z&])#([0-9A-Fa-f])([0-9A-Fa-f])([0-9A-Fa-f])(?![0-9A-Za-z])',lambda m:'#'+hx(m.group(1)*2+m.group(2)*2+m.group(3)*2),s)
    s=re.sub(r'0x([Ff]{2})([0-9A-Fa-f]{6})\b',lambda m:'0x'+m.group(1)+hx(m.group(2)),s)
    s=re.sub(r'0x([0-9A-Fa-f]{6})\b',lambda m:'0x'+hx(m.group(1)),s)
    def rg(m):
        n=[x.strip() for x in m.group(2).split(',')]
        try: r,g,b=[float(x) for x in n[:3]]
        except: return m.group(0)
        if max(r,g,b)>255: return m.group(0)
        o=shift(np.array([[r/255,g/255,b/255]]))[0]
        return m.group(1)+'('+','.join([str(int(round(v*255))) for v in o]+n[3:])+')'
    s=re.sub(r'\b(rgba?)\(([0-9., ]+)\)',rg,s)
    return s
def png(p):
    from PIL import Image
    im=Image.open(p); mode=im.mode; im=im.convert('RGBA'); a=np.asarray(im).astype(float)/255
    a[...,:3]=shift(a[...,:3].reshape(-1,3)).reshape(a[...,:3].shape)
    Image.fromarray((a*255+.5).astype('uint8'),'RGBA').save(p)
TXT=('.css','.js','.html','.svg','.json','.kt','.xml','.mc','.txt')
for root in sys.argv[1:]:
    paths=[root] if os.path.isfile(root) else [os.path.join(d,f) for d,_,fs in os.walk(root) for f in fs]
    for p in paths:
        if any(x in p for x in ('/build/','/.gradle/','/node_modules/','/fonts/','/dist/','files.json')): continue
        e=os.path.splitext(p)[1].lower()
        if e in TXT:
            try: s=open(p,encoding='utf-8').read()
            except: continue
            n=text(s)
            if n!=s: open(p,'w',encoding='utf-8').write(n); print('txt',p)
        elif e=='.png': png(p); print('png',p)
