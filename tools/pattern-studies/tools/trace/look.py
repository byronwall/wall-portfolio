# shows what hangs together in each plate, with the number and place of every piece, to choose the parts from
import sys,cv2,numpy as np; sys.path.insert(0,"tools/trace"); from shapes import *; from scipy import ndimage as nd
hexa=lambda h:[int(h[k:k+2],16) for k in(5,3,1)]
def cells(p,r=2):
    w,h=p["w"],p["h"];lat=p.get("lat") or [w,0,0,h]; return [(m,n,m*lat[0]+n*lat[2],m*lat[1]+n*lat[3]) for n in range(-r,r+1) for m in range(-r-2,r+3)]
def ground(p):   # a mark that covers the whole block is the ground
    base=p.get("ground") or 0; ms=[]
    for m in p["marks"]:
        q=np.vstack([flat(s) for s in subs(m[1])]); a=abs(sum(area(flat(s)) for s in subs(m[1])))
        if len(m)<4 and a>=.98*abs(np.linalg.det(np.float64(p.get("lat") or [p["w"],0,0,p["h"]]).reshape(2,2))) and sum(len(s) for s in subs(m[1]))<=6: base=m[0]
        else: ms.append(m)
    return base,ms
def paint(p,box,k):
    x0,y0,x1,y1=box; W,H=int((x1-x0)*k),int((y1-y0)*k); base,ms=ground(p); im=np.full((H,W),base,np.uint8)
    for m in ms:
        ps=[flat(s) for s in subs(m[1])]
        for _,_,x,y in cells(p):
            if len(m)>3 and m[3]: 
                for q in ps: cv2.polylines(im,[np.int32(np.round((q+[x-x0,y-y0])*k*16))],False,m[0],max(1,round(m[3]*k)),cv2.LINE_8,4)
            else: fill(im,ps,m[0],(x-x0,y-y0),k)
    return base,im
if __name__=="__main__":
    out=sys.argv[1]; tiles=[]
    for id in sys.argv[2:]:
        p=plate(id); w,h=p["w"],p["h"]; m=.18*max(w,h); m=min(m,.5*min(w,h)); box=(-m,-m,w+m,h+m); k=900/max(w+2*m,h+2*m); base,im=paint(p,box,k)
        pal=np.uint8([hexa(c) for c in p["inks"]]); c=pal[im]; lb,n=nd.label(im!=base,np.ones((3,3))); sz=np.bincount(lb.ravel()); 
        big=cv2.resize(c,None,fx=1,fy=1)
        a,b=[(int((v+m)*k)) for v in(0,0)]; cv2.rectangle(big,(a,b),(int((w+m)*k),int((h+m)*k)),(255,0,255),1)
        for g in range(0,int(max(w,h))+1,100):
            if g<=w: x=int((g+m)*k); cv2.putText(big,str(g),(x,10),0,.35,(255,0,255),1); cv2.line(big,(x,12),(x,20),(255,0,255),1)
            if g<=h: y=int((g+m)*k); cv2.putText(big,str(g),(0,y+4),0,.35,(255,0,255),1)
        rng=np.random.default_rng(4); col=rng.integers(60,255,(n+1,3)).astype(np.uint8); col[0]=(20,20,20); cc=col[lb]
        cen=nd.center_of_mass(lb>0,lb,range(1,n+1)); tot=0
        for i,(y,x) in enumerate(cen):
            if sz[i+1]<.0006*im.size: continue
            X,Y=x/k-m,y/k-m
            if -.02*w<=X<=w*1.02 and -.02*h<=Y<=h*1.02: cv2.putText(cc,f"{X:.0f},{Y:.0f}",(int(x)-22,int(y)+4),0,.36,(255,255,255),2); cv2.putText(cc,f"{X:.0f},{Y:.0f}",(int(x)-22,int(y)+4),0,.36,(0,0,0),1); tot+=1
        t=np.hstack([big,cc]) if h>=w else np.vstack([big,cc]); cv2.putText(t,f"{id} {w}x{h} ground {base} big {tot}",(24,34),0,.8,(255,255,255),4); cv2.putText(t,f"{id} {w:.0f}x{h:.0f} ground {base} big {tot}",(24,34),0,.8,(0,0,200),2); cv2.imwrite(f"{out}/{id}.png",t); print(id,t.shape,tot,n,p.get("lat"),[ (x[0],len(x[1])) for x in p["marks"]][:12])
