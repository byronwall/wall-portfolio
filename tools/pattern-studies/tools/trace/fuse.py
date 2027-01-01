# For a paper with fine lines or few repeats, after avg.py: bend the whole page onto its own repeat, and average what lies at the same place in the block. The page is never cut into cells, so the block has no edge to mend.
import sys; sys.path.insert(0,"tmp/trace")
import cv2,numpy as np; from cfg import PAGE,HOLE,EVEN,FUSE,ONE,STIFF,CROP; from peaks import flat
from multiprocessing import Pool
def even(im,paper,ink):   # sun on two-ink paper: the hue of a place tells paper from ink, and so how bright it should be
    hx=lambda h:np.float32([int(h[k:k+2],16) for k in(5,3,1)]); r=lambda q:np.log(np.maximum(q[...,1],1)/np.maximum(q[...,2],1)); q=cv2.GaussianBlur(im,(0,0),2.5); p,i=hx(paper),hx(ink)
    t=np.clip((r(q)-r(p[None,:]))/(r(i[None,:])-r(p[None,:])),0,1)[...,None]; want=p*(1-t)+i*t; g=cv2.GaussianBlur(q,(0,0),7)/cv2.GaussianBlur(want,(0,0),7); return im/np.maximum(g,.2)
def run(id):
    z=dict(np.load(f"tmp/trace/{id}.npz")); im,_=flat(id); H,W=im.shape[:2]; K=FUSE[id]; im=even(im,*EVEN[id]) if id in EVEN else im
    page=np.zeros((H,W),np.uint8); cv2.fillPoly(page,[np.int32(PAGE[id])],1); [cv2.fillPoly(page,[np.int32(q)],0) for q in HOLE[id]]; page[:2]=page[-2:]=0; page[:,:2]=page[:,-2:]=0
    fit=z["fit"]; d=int(z["d"]); pos=lambda i,j:np.stack([i**p*j**q for p in range(d+1) for q in range(d+1-p)],-1)@fit
    a0,b0=z["a"],z["b"]; R=int(2+max(W,H)/min(np.hypot(*a0),np.hypot(*b0))); ij=np.float64([(i,j) for i in range(-R,R+1) for j in range(-R,R+1)]); ok=lambda p:(p[:,0]>0)&(p[:,0]<W-1)&(p[:,1]>0)&(p[:,1]<H-1)&(page[np.clip(p[:,1],0,H-1).astype(int),np.clip(p[:,0],0,W-1).astype(int)]>0)
    near=fit[0]+ij@np.array([a0,b0]); ij=ij[ok(near)]; p=pos(ij[:,0],ij[:,1]); ij=ij[ok(p)]; p=p[ok(p)]; cx,cy,side=CROP[id]; k=np.abs(p-[cx,cy]).max(1)<.7*side; ij,p=(ij[k],p[k]) if k.sum()>5 else (ij,p)   # the slant is the one in the clean square

    L=np.linalg.lstsq(np.c_[np.ones(len(ij)),ij],p,rcond=None)[0] if len(ij)>3 else np.array([fit[0],a0,b0]); o,a,b=L   # the plain grid closest to the page
    w,h=int(W*K),int(H*K); X,Y=np.meshgrid((np.arange(w)+.5)/K,(np.arange(h)+.5)/K); M=np.linalg.inv(np.array([a,b])); U=(X-o[0])*M[0,0]+(Y-o[1])*M[1,0]; V=(X-o[0])*M[0,1]+(Y-o[1])*M[1,1]
    f=(pos(U,V)-np.stack([X,Y],-1)).astype(np.float32); f*=np.minimum(1,25/np.maximum(np.hypot(f[...,0],f[...,1]),1e-3))[...,None]
    lab=cv2.cvtColor(np.clip(im,0,255)/255,cv2.COLOR_BGR2LAB); T=cv2.cvtColor(z["tile"].astype(np.float32)/255,cv2.COLOR_BGR2LAB); n=int(round(np.hypot(*a)*K)),int(round(np.hypot(*b)*K)); T=cv2.resize(T,n,interpolation=cv2.INTER_AREA); per=min(np.hypot(*a),np.hypot(*b))*K
    u,v=np.meshgrid((np.arange(n[0])+.5)/n[0],(np.arange(n[1])+.5)/n[1]); wrap=lambda q,e=3:cv2.copyMakeBorder(q,e,e,e,e,cv2.BORDER_WRAP); g=lambda q:np.clip(q@np.float32([1.6,.8,.8])+20,0,255).astype(np.uint8)
    for it in range(7):
        ideal=cv2.remap(wrap(T),((U+.5)%1*n[0]+2.5).astype(np.float32),((V+.5)%1*n[1]+2.5).astype(np.float32),cv2.INTER_LINEAR)
        at=lambda q,f,m=cv2.INTER_CUBIC:cv2.remap(q,(X+f[...,0]-.5).astype(np.float32),(Y+f[...,1]-.5).astype(np.float32),m,borderMode=cv2.BORDER_REPLICATE)
        now,on=at(lab,f),at(page,f,cv2.INTER_NEAREST)>0; now[~on]=ideal[~on]; D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); e=D.calc(g(ideal),g(now),None)
        s=(.12,.08,.06,.045,.035,.03,.03)[it]*per*STIFF.get(id,1); m=on.astype(np.float32); e=cv2.GaussianBlur(e*m[...,None],(0,0),s)/np.maximum(cv2.GaussianBlur(m,(0,0),s),.05)[...,None]; f=f+e/K
        now,on=at(lab,f),at(page,f,cv2.INTER_NEAREST)>0; now[~on]=np.nan; st=[]; mid=[]
        iR=range(int(np.floor(U.min()))-1,int(np.ceil(U.max()))+2); jR=range(int(np.floor(V.min()))-1,int(np.ceil(V.max()))+2)
        for i in iR:
            for j in jR:
                x=((o[0]+(u-.5+i)*a[0]+(v-.5+j)*b[0])*K-.5).astype(np.float32); y=((o[1]+(u-.5+i)*a[1]+(v-.5+j)*b[1])*K-.5).astype(np.float32)
                if x.max()<0 or y.max()<0 or x.min()>w or y.min()>h: continue
                q=cv2.remap(now,x,y,cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=(np.nan,)*3)
                if np.isfinite(q[...,0]).mean()>.04: st.append(q); mid.append(o+i*a+j*b)
        st=np.stack(st); ref=np.nanmedian(st,0); ref=np.where(np.isnan(ref),T,ref); st+=np.nanmedian(ref-st,(1,2),keepdims=True); T=np.nanmedian(st,0); hole=np.isnan(T[...,0]); T=np.where(np.isnan(T),ref,T).astype(np.float32)
        if it<6: q=wrap(T,20); T=(q+.5*(q-cv2.GaussianBlur(q,(0,0),1.2*K)))[20:-20,20:-20]
    cc=[np.corrcoef(q[np.isfinite(q[...,0])][:,0],T[np.isfinite(q[...,0])][:,0])[0,1] for q in st]
    if id in ONE:   # dry brush: the whole print nearest the place in cfg.py keeps its grain, and only its rim eases into the average
        k=max((k for k in range(len(st)) if np.isfinite(st[k][...,0]).mean()>.995),key=lambda k:-np.hypot(*(mid[k]-ONE[id]))); q=np.minimum(np.minimum(u,1-u),np.minimum(v,1-v)); m=np.clip(q/.04,0,1)[...,None]; T=np.where(np.isnan(st[k]),T,st[k])*m+T*(1-m); T=T.astype(np.float32); print(id,"print",k,round(float(cc[k]),2))
    rgb=np.clip(cv2.cvtColor(T,cv2.COLOR_LAB2BGR)*255,0,255); z.update(tile=rgb,a=a,b=b); np.savez(f"tmp/trace/{id}.npz",**z); cv2.imwrite(f"tmp/trace/{id}.png",rgb.astype(np.uint8)); return id,n,len(st),"copies, match",np.round(sorted(cc),2).tolist(),"unseen",int(hole.sum()),a.round(1).tolist(),b.round(1).tolist()
if __name__=="__main__":
    with Pool(5) as p:
        for r in p.imap_unordered(run,sys.argv[1:] or list(FUSE)): print(*r,flush=True)
