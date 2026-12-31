# the small swatches, as clean shapes in % of the block (across, down). fit() then moves every number to where the photo has it.
import cv2,numpy as np
P=lambda i,*q:[i,"p",[float(v) for a in q for v in a]]
def sq(i,x0,y0,x1,y1): return [i,"r",[x0,y0,x1,y1]]
H={
"interlock":(2,[P(1,(30,21.6),(83,11),(83,33),(112,27.2),(112,64.2),(80,71),(80,60),(48,78),(38,80),(33,82),(33,58),(30,58)),P(0,(-12,29),(33,4),(33,43),(58,38),(58,56),(8,65),(8,27)),P(0,(38,79),(83,54),(83,93),(108,88),(108,106),(58,115),(58,77))]),
"silk":(2,[P(0,(27,52),(27,40),(40,34),(50,24),(60,12),(72,-3),(80,-3),(72,10),(66,20),(61,30),(59,43),(58.5,52)),P(1,(26,49),(59,49),(59,79),(87,79),(88,83),(77,100),(60,120),(50,131),(42,138),(34,142),(26,142)),sq(1,90,98,120,128),sq(3,72,37,104,68)]),
"keys":(1,[P(2,(112,7),(122,7),(122,38),(63,38),(63,24),(112,24)),P(2,(95,56),(107,56),(107,74),(158,74),(158,89),(95,89)),sq(3,95,39,123,55),sq(3,93,90,123,105),sq(0,125,39,139,55),sq(0,79,91,92,105)]),
"roundels":(1,[sq(2,21,80,86,146),P(3,(58,102),(86,102),(86,145),(78,138),(66,126)),sq(3,87,47,120,79),[4,"e",[70,96,16.5,16.5]],[4,"e",[103,63,16.5,16.5]],[5,"s",[70,96,11,5]],[5,"s",[103,63,11,5]]]),
"moons":(3,[[1,"h",[61,45,25.5,-20]],[2,"h",[61,45,25.5,21]],[1,"h",[13,94,25,-20]],[0,"h",[13,94,25,21]]]),
}
def outline(k,v,n=40):
    if k=="p": return np.float64(v).reshape(-1,2)
    if k=="s": x,y,t,n_=v; return np.float64([(x,y-t),(x+n_,y-n_),(x+t,y),(x+n_,y+n_),(x,y+t),(x-n_,y+n_),(x-t,y),(x-n_,y-n_)])
    if k=="r": x0,y0,x1,y1=v; return np.float64([(x0,y0),(x1,y0),(x1,y1),(x0,y1)])
    if k=="h": t=np.linspace(0,1,n); return np.stack([v[0]+v[2]*(-(1-t)**3-1.95*(1-t)**2*t+1.95*(1-t)*t*t+t**3),v[1]+v[3]*4*t*(1-t)],1)
    t=np.linspace(0,2*np.pi,n); return np.stack([v[0]+v[2]*np.cos(t),v[1]+v[3]*np.sin(t)],1)
def draw(base,shapes,cols,w,h,blur,ss=2):
    im=np.empty((h*ss,w*ss,3),np.float32); im[:]=cols[base]
    for i,k,v in shapes:
        o=outline(k,v)/100
        for a in(-1,0,1):
            for b in(-2,-1,0,1):
                q=(o+[a,b])*[w*ss,h*ss]
                if q[:,0].max()<0 or q[:,1].max()<0 or q[:,0].min()>w*ss or q[:,1].min()>h*ss: continue
                cv2.fillPoly(im,[np.int32(np.round((q-.5)*16))],[float(c) for c in cols[i]],lineType=cv2.LINE_8,shift=4)
    im=cv2.resize(im,(w,h),interpolation=cv2.INTER_AREA); return cv2.GaussianBlur(im,(0,0),blur,borderType=cv2.BORDER_REPLICATE) if blur else im
def fit(tile,base,shapes,cols,blur):
    k=min(1,150/max(tile.shape[:2])); w,h=max(24,int(tile.shape[1]*k)),max(24,int(tile.shape[0]*k)); t=cv2.resize(tile.astype(np.float32),(w,h),interpolation=cv2.INTER_AREA); sh=[[i,kk,list(map(float,v))] for i,kk,v in shapes]; cols=[np.float32(c) for c in cols]
    err=lambda:float(((draw(base,sh,cols,w,h,blur*k)-t)**2).mean()); e0=e=err()
    for step in(3,1.5,.8,.4):
        for _ in range(3):
            was=e
            for s in sh:
                for j in range(len(s[2])):
                    for d in(step,-step):
                        s[2][j]+=d; n=err()
                        if n<e-1e-4: e=n;break
                        s[2][j]-=d
            if was-e<.05: break
    return sh,e0**.5,e**.5
def herring(tile):   # rows of slanted bars, and rows of triangles: pick what fits
    t=cv2.resize(tile.astype(np.float32),(60,240),interpolation=cv2.INTER_AREA); red=(t[...,2]-t[...,1]); red=(red-np.median(red)); 
    off=max(np.arange(0,12.5,.25),key=lambda o:sum(abs(np.diff(red,axis=0)[int((o+12.5*r)*2.4)%239]).mean() for r in range(8))); out=[]
    m=lambda q:(lambda a:(sum(cv2.fillPoly(a,[np.int32(np.round((np.float64(q)+[dx,dy])*[.6,2.4]))],1) is None for dx in(-100,0,100) for dy in(-100,0,100)),a)[1])(np.zeros((240,60),np.uint8))
    for r in range(8):
        y0=off+12.5*r; y1=y0+12.5; best=(-1e9,)
        for x in range(0,100,2):
            for sl in(-50,50):
                q=[(x,y0),(x+50,y0),(x+50+sl,y1),(x+sl,y1)]; b=m(q)>0; s=red[b].mean()
                if s>best[0]: best=(s,[q])
            for A in range(4):
                for Bq in range(4):
                    T=lambda x,c:[p for j,p in enumerate([(x,y0),(x+50,y0),(x+50,y1),(x,y1)]) if j!=c]
                    b=(m(T(x,A))|m(T(x+50,Bq)))>0; s=red[b].mean()
                    if s>best[0]: best=(s,[T(x,A),T(x+50,Bq)])
        out+=[P(1,*q) for q in best[1]]
    return out

def square(id,sh):   # straight cuts are straight: line up points that all but share an edge
    if id=="moons":
        for a,b in((0,1),(2,3)): c=sh[a][2]; d=sh[b][2]; rx=.94*max(c[2],d[2]); y=(c[1]+d[1])/2; bot=d[1]+d[3]; top=c[1]+c[3]; sh[a][2]=[c[0],y,rx,top-y]; sh[b][2]=[c[0],y,rx,bot-y]
    if id not in("silk","keys","interlock"): return sh
    k=.2 if id=="interlock" else 0
    for s in sh:
        if s[1]!="p": continue
        q=np.float64(s[2]).reshape(-1,2); q[:,1]+=k*q[:,0]
        for _ in range(6):
            for a in range(len(q)):
                b=(a+1)%len(q); d=abs(q[a]-q[b])
                for ax in(0,1):
                    if d[ax]<3.5 and d[ax]<.2*d[1-ax]: q[a,ax]=q[b,ax]=(q[a,ax]+q[b,ax])/2
        q[:,1]-=k*q[:,0]; s[2]=q.ravel().tolist()
    if id=="silk": sh[0][2][:6]=[25.6,52,25.6,34,40,30]
    if id=="interlock": w=sh[2][2]; sh[0][2][12:16]=[w[2]-2,w[3]+7,w[0]+9,w[1]-1.5]
    return sh

def soft(q):   # corners stay sharp; a gentle turn becomes a curve
    q=np.float64(q); n=len(q); out=[]
    for a in range(n):
        p,c,e=q[a-1],q[a],q[(a+1)%n]; u,v=c-p,e-c; ang=abs(np.degrees(np.arctan2(u[0]*v[1]-u[1]*v[0],u@v))); out.append(("L",c) if ang>38 else ("Q",(p+c)/2,c,(c+e)/2))
    return out
