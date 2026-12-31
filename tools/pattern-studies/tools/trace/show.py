# Draws the parts of each plate in their own colors with their names, and compares the print of the parts with the print of the cut inks.
import sys,json,cv2,numpy as np; sys.path.insert(0,"tools/trace"); from shapes import *; from look import cells,ground
from multiprocessing import Pool
def draw(ms,cell,box,k,base,val):
    x0,y0,x1,y1=box; W,H=int((x1-x0)*k),int((y1-y0)*k); im=np.full((H,W),base,np.int32)
    for m in ms:
        ps=[flat(s) for s in subs(m[1])]
        for _,_,x,y in cell:
            if len(m)>3 and m[3]: [cv2.polylines(im,[np.int32(np.round((q+[x-x0,y-y0])*k*16))],False,val(m),max(1,round(m[3]*k)),cv2.LINE_8,4) for q in ps]
            else:
                q=[np.int32(np.round((p+[x-x0,y-y0])*k*16)) for p in ps]; t=np.zeros((H,W),np.uint8); cv2.fillPoly(t,q,1,cv2.LINE_8,4); im[t>0]=val(m)
    return im
def run(id):
    A=plate(id); B=json.load(open(f"tmp/trace/{id}-parts.json")); w,h=A["w"],A["h"]; box=(-.25*w,-.25*h,1.25*w,1.25*h) if min(w,h)>300 else (-w,-.05*h,2*w,1.05*h); k=700/max(box[2]-box[0],box[3]-box[1]); c=[q for q in cells(A,3) if abs(q[2])<2.3*w and abs(q[3])<2.3*h]
    ga,ma=ground(A); K=k*2.5; a=draw(ma,c,box,K,ga,lambda m:m[0]); b=draw(B["marks"],c,box,K,B.get("ground") or 0,lambda m:m[0]); d=a!=b; thick=cv2.erode(np.uint8(d),np.ones((3,3))).sum()
    p=draw(B["marks"],c,box,k,-1,lambda m:m[4]); rng=np.random.default_rng(3); col=rng.integers(70,250,(len(B["parts"])+1,3)).astype(np.uint8); col[-1]=25; o=col[p]; pal=np.uint8([[int(q[z:z+2],16) for z in(5,3,1)] for q in A["inks"]]); pic=cv2.resize(pal[b],(p.shape[1],p.shape[0]),interpolation=cv2.INTER_AREA)
    for g,n in enumerate(B["parts"]):
        q=np.vstack([flat(s) for m in B["marks"] if m[4]==g for s in subs(m[1])]); x,y=(q.min(0)+q.max(0))/2; at=(int((x-box[0])*k)-20,int((y-box[1])*k)); [cv2.putText(o,n,at,0,.4,f,t) for f,t in(((0,0,0),3),((255,255,255),1))]
    cv2.putText(o,id,(6,16),0,.6,(0,0,255),2); t=np.full((700,1410 if p.shape[1]>600 else 2*p.shape[1]+10,3),255,np.uint8); t[:p.shape[0],:p.shape[1]]=pic; t[:p.shape[0],p.shape[1]+4:2*p.shape[1]+4]=o; cv2.imwrite(f"tmp/parts/{id}-parts.png",t); return id,"%.3f%%"%(100*d.mean()),int(thick),*[(int(x/K+box[0]),int(y/K+box[1])) for y,x in np.argwhere(cv2.erode(np.uint8(d),np.ones((4,4))))[:400:90]]
if __name__=="__main__":
    from names import N
    with Pool(8) as q:
        for r in q.imap_unordered(run,sys.argv[1:] or list(N)): print(*r,flush=True)
