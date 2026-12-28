"""Makes the small museum pictures: statues are cut out of their studio backdrops and set on black, paintings are cropped.
Run:  python tools/pictures.py [names]   The originals (48 MB, all CC0 or public domain) go in assets/museum/more; www/js/pics.js says where each is from."""
import cv2,numpy as np,os,sys
from concurrent.futures import ProcessPoolExecutor
SRC,OUT,MASK='assets/museum/more','www/img/m',{}
S={'akshobhya':'1970.10_print','abhaya':'DP-15581-036','varada':'1972.364_print','vitarka':'1989.49_print','anjali':'DP-38770-001','ganesha':'1970.62_print','ganga':'1966.119_print','agni':'1955.51_print','hanuman':'1980.26_print','ardha':'1969.117_print','linga':'1973.73_print','uma':'1961.94_print','conch':'DP-20133-001','bell':'mi89.4.154.R','cobra':'159471','skyflyer':'1991.155_print','lamp':'1999.261_print','tara':'DP310497','surya':'1965.557_print'}
# paintings: the part to keep, as fractions left, right, top, bottom
PAINT={'tanpura':('DT243',.03,.97,.02,.98),'krishna':('2018.157_print',.235,.81,.15,.86),'bhairav':('1924.972_print',.235,.79,.225,.83),'malkauns':('2001.111_print',.12,.88,.12,.89),'manuscript':('1983.1047_print',.02,.98,.09,.93),'ascetics':('1971.79_print',.305,.81,.25,.79)}
HANDS={'akshobhya':(.27,.73,.20,.585),'abhaya':(.21,.55,.24,.50),'varada':(.285,.565,.43,.665),'vitarka':(.255,.60,.385,.60),'anjali':(.20,.84,.28,.60)}
# list pictures: a square, as centre x, centre y and width, in fractions of the finished picture's width
THUMB={'ganesha':(.5,.42,.95),'ganga':(.5,.62,1),'agni':(.52,.72,.62),'hanuman':(.5,.42,1),'ardha':(.5,.5,1.02),'linga':(.62,.62,.9),'uma':(.42,.40,.75),'conch':(.5,.32,1),'bell':(.5,1.0,1.15),'cobra':(.5,.75,1.25),'skyflyer':(.5,.5,.8),'lamp':(.62,.25,.62),'tara':(.55,.40,.75),'surya':(.5,.38,.95),'tanpura':(.45,.6,.9),'krishna':(.55,.55,.8),'bhairav':(.5,.9,.75),'malkauns':(.5,.62,.75),'manuscript':(.835,.21,.33),'ascetics':(.5,1.0,.85)}
def box(H,W,x0,x1,y0,y1): return np.s_[int(y0*H):int(y1*H),int(x0*W):int(x1*W)]
R={ # (kind, x0,x1,y0,y1): all = remove everything, grey = neutral pixels, bright = pale wall seen through a gap, blue = reflection
'varada':[('bright',.39,.44,.70,.78),('bright',.52,.60,.43,.53),('pale',.375,.425,.42,.465)],'vitarka':[('all',.683,1,.74,1),('all',.30,.352,.897,1),('all',.46,.555,.90,1),('all',.635,1,.897,1)],
'anjali':[('bright',.25,.425,.50,.57)],'ganga':[('all',0,1,.978,1)],'agni':[('all',0,.135,.945,1),('all',.865,1,.945,1),('all',0,1,.972,1)],
'ardha':[('all',0,1,.848,1),('grey',.2,.8,.79,.85)],'uma':[('all',.906,1,.78,1),('all',0,1,.974,1),('bright',.64,.68,.58,.70)],
'conch':[('grey',.66,1,.46,.60),('flat',.44,1,.69,1),('flat',.10,.46,.80,.9)],'lamp':[('all',0,.50,.742,1),('all',.5,1,.772,1),('blue',.5,1,.735,1)],
'tara':[('grey',.745,1,.74,.90),('all',.80,1,.70,.84),('bright',.53,.62,.57,.62)],'surya':[('all',.606,1,.935,1)]}
FADE={'abhaya':(.845,.905),'anjali':(.84,.905),'linga':(.80,.98),'agni':(.90,.972),'ganga':(.90,.978)}
def alpha(n,im):
    H,W=im.shape[:2]; a=MASK[n]; a=cv2.resize(a,(W,H),interpolation=cv2.INTER_CUBIC).astype(np.float32)/255
    lab=cv2.cvtColor(im,cv2.COLOR_BGR2LAB).astype(np.float32); c=np.hypot(lab[...,1]-128,lab[...,2]-128); L=lab[...,0]
    for k,*b in R.get(n,[]):
        q=box(H,W,*b); m={'all':lambda:np.ones_like(c[q],bool),'grey':lambda:c[q]<9,'flat':lambda:c[q]<16,'bright':lambda:(L[q]>150)&(c[q]<12),'pale':lambda:(L[q]>118)&(c[q]<12),'blue':lambda:lab[...,2][q]<121}[k]().astype(np.uint8)
        if k!='all': m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5))); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3))); m=cv2.dilate(m,np.ones((5,5)))
        a[q]*=1-cv2.GaussianBlur(m.astype(np.float32),(0,0),1.2) if k!='all' else 0
    k,lb,st,_=cv2.connectedComponentsWithStats((a>.3).astype(np.uint8)); keep=np.isin(lb,[i for i in range(1,k) if st[i,4]>.012*st[1:,4].max()]); a*=cv2.dilate(keep.astype(np.uint8),np.ones((5,5)))
    if n in FADE: y0,y1=FADE[n]; a*=np.clip((y1-np.arange(H)/H)/(y1-y0),0,1)[:,None]**1.2
    return a

def cut(n):
    cv2.setNumThreads(2); im=cv2.imread(f'{SRC}/{S[n]}.jpg'); H=1500; im=cv2.resize(im,(round(im.shape[1]*H/im.shape[0]),H),interpolation=cv2.INTER_AREA)
    sm=cv2.resize(im,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA); h,w=sm.shape[:2]; lab=cv2.cvtColor(sm,cv2.COLOR_BGR2LAB).astype(np.float32); Lm=lab[...,0]
    tex=cv2.GaussianBlur(np.abs(Lm-cv2.GaussianBlur(Lm,(0,0),2)),(0,0),2); y,x=np.mgrid[0:h,0:w]; X=(x/w-.5)*2; Y=(y/h-.5)*2; A=np.stack([X**i*Y**j for i in range(6) for j in range(6-i)],-1).reshape(h*w,-1)
    ok=np.zeros((h,w),bool); m=int(w*.06); ok[:,:m]=ok[:,-m:]=True; ok[:int(h*.05)]=True; ok&=tex<2.5; bg=np.zeros_like(lab)
    for _ in range(7):
        for c in range(3): bg[...,c]=(A@np.linalg.lstsq(A[ok.ravel()],lab[...,c][ok],rcond=None)[0]).reshape(h,w)
        df=np.sqrt(((lab-bg)**2*np.array([.6,1.6,1.6])).sum(-1)); ok=(df<11)&(tex<1.6)
    g=np.full((h,w),cv2.GC_PR_FGD,np.uint8); like=df<13; g[like]=cv2.GC_PR_BGD; g[like&(tex<1.0)]=cv2.GC_BGD; core=cv2.erode((df>38).astype(np.uint8),np.ones((3,3))); g[core>0]=cv2.GC_FGD
    cv2.grabCut(sm,g,None,np.zeros((1,65)),np.zeros((1,65)),5,cv2.GC_INIT_WITH_MASK); a=((g==1)|(g==3)).astype(np.uint8)
    k,lb,st,_=cv2.connectedComponentsWithStats(a); big=st[1:,4].max(); a=np.isin(lb,[i for i in range(1,k) if st[i,4]>.04*big]).astype(np.uint8)
    k,lb,st,_=cv2.connectedComponentsWithStats(1-a); a|=np.isin(lb,[i for i in range(1,k) if st[i,4]<250]).astype(np.uint8)
    a=cv2.resize(a.astype(np.float32),(im.shape[1],H),interpolation=cv2.INTER_CUBIC); I=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype(np.float32)/255; b=lambda v:cv2.blur(v,(13,13))
    mi,ma=b(I),b(a); q=(b(I*a)-mi*ma)/(b(I*I)-mi*mi+4e-4); p=ma-q*mi; a=np.clip(b(q)*I+b(p),0,1); a=cv2.erode(np.clip((a-.45)/.5,0,1),np.ones((3,3)))
    return a

def save(name,f,w,h,q=80):
    s=min(1,w/f.shape[1],h/f.shape[0]); f=cv2.resize(f,None,fx=s,fy=s,interpolation=cv2.INTER_AREA); cv2.imwrite(f'{OUT}/{name}.webp',f,[cv2.IMWRITE_WEBP_QUALITY,q]); return f'{f.shape[1]}x{f.shape[0]}'
def small(name,f,t):
    H,W=f.shape[:2]; r=t[2]*W/2; x,y=t[0]*W,t[1]*W; M=np.float32([[176/(2*r),0,88-x*88/r],[0,176/(2*r),88-y*88/r]]); k=max(1,int(2*r/176)); cv2.imwrite(f'{OUT}/{name}-s.webp',cv2.warpAffine(cv2.blur(f,(k,k)),M,(176,176),flags=cv2.INTER_LINEAR),[cv2.IMWRITE_WEBP_QUALITY,80])
def statue(n):
    MASK[n]=(cut(n)*255).astype(np.uint8); im=cv2.imread(f'{SRC}/{S[n]}.jpg'); s=min(1,3000/im.shape[0]); im=cv2.resize(im,None,fx=s,fy=s,interpolation=cv2.INTER_AREA); a=alpha(n,im)[...,None]
    f=im.astype(np.float32)/255*a; lum=f.mean(-1,keepdims=True); f=np.clip(f*(.42+.85*np.clip(lum,0,1)**.45),0,1)*np.array([.9,.98,1.04],np.float32); f=np.clip(f*255,0,255).astype(np.uint8)      # deeper shadows, warmer light, like the two large bronzes
    ys,xs=np.where(a[...,0]>.25); H,W=f.shape[:2]; m=int(.012*H); g=f[max(0,ys.min()-m):ys.max()+m,max(0,xs.min()-m):xs.max()+m]; out=[save(n,g,820,900)]
    if n in HANDS: x0,x1,y0,y1=HANDS[n]; c=f[int(y0*H):int(y1*H),int(x0*W):int(x1*W)]; h,w=c.shape[:2]; e=lambda k: np.clip(np.minimum(np.arange(k),np.arange(k)[::-1])/(.09*max(h,w)),0,1)**.8; c=(c*(e(h)[:,None]*e(w))[...,None]).astype(np.uint8); out.append(save(n+'-hand',c,820,900)); small(n,c,(.5,c.shape[0]/c.shape[1]/2,1.0) if n in('akshobhya','anjali') else {'abhaya':(.36,.42,.72),'varada':(.36,.72,.8),'vitarka':(.30,.42,.75)}[n])
    else: small(n,g,THUMB[n])
    return n,*out
def painting(n):
    p,x0,x1,y0,y1=PAINT[n]; im=cv2.imread(f'{SRC}/{p}.jpg'); H,W=im.shape[:2]; f=im[int(y0*H):int(y1*H),int(x0*W):int(x1*W)]; small(n,f,THUMB[n]); return n,save(n,f,820,900,78)
if __name__=='__main__':
    os.makedirs(OUT,exist_ok=True)
    # the two large bronzes, for lists: the seated figure, his lap, the dancer
    for n,src,t in (('seated','jina',(.497,.42,.9)),('lap','jina',(.497,None,.62)),('dancer','nataraja',(.49,.5,1.0))):
        f=cv2.imread(f'www/img/{src}.webp',cv2.IMREAD_UNCHANGED); f=(f[...,:3]*(f[...,3:]/255.)).astype('uint8'); H,W=f.shape[:2]; small(n,f,(t[0],t[1] if t[1] is not None else .675*H/W,t[2]))
    with ProcessPoolExecutor(3) as p:
        want=lambda d:[n for n in d if n in sys.argv[1:] or not sys.argv[1:]]
        for r in [*p.map(statue,want(S)),*p.map(painting,want(PAINT))]: print(*r,flush=True)
