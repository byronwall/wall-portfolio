import cv2,numpy as np,sys,os; sys.path.insert(0,"tmp/trace"); from cfg import C,B,ONLY,MID,FLOW,STIFF,BEST,PAGE,HOLE; from peaks import flat
from multiprocessing import Pool
mon=lambda i,j,d:np.stack([i**p*j**q for p in range(d+1) for q in range(d+1-p)],-1)
def miss(T):   # how much harder the block jumps at its own edges than it does next to them
    f=lambda a:np.abs(a[0]-a[-1]).mean()/max(1e-6,np.mean([np.abs(a[k+1]-a[k]).mean() for k in(0,1,2,-4,-3,-2)])); return max(f(T),f(T.transpose(1,0,2)))
def join(T,V):   # V is the same block cut half a repeat over, so it is whole where T has its edges: bend T onto V there
    if np.isnan(V).any(): V=np.where(np.isnan(V),T,V).astype(np.float32)   # the photo stops short there
    h,w=T.shape[:2]; m=min(h,w); e=int(.25*m); wr=lambda q:cv2.copyMakeBorder(q,e,e,e,e,cv2.BORDER_WRAP); g=lambda q:np.clip(wr(q)@np.float32([1.6,.8,.8])+20,0,255).astype(np.uint8)
    fl=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(g(V),g(T),None); fl=cv2.GaussianBlur(fl,(0,0),.02*m)[e:-e,e:-e]; x,y=np.meshgrid(np.arange(w,dtype=np.float32),np.arange(h,dtype=np.float32))
    q=np.minimum(np.minimum(x+.5,w-x-.5)/w,np.minimum(y+.5,h-y-.5)/h); a=np.clip((.2-q)/.18,0,1)[...,None]; a=a*a*(3-2*a); b=np.clip((.05-q)/.04,0,1)[...,None]
    f=fl*a; A=cv2.remap(wr(T),x+f[...,0]+e,y+f[...,1]+e,cv2.INTER_LINEAR); R=(A*(1-b)+V*b).astype(np.float32); u,v=miss(T),miss(R); print(f"   join {u:.2f} -> {v:.2f}",flush=True); return R if v<u*.9 and u>1.5 else T
def run(id,save=True,ph=0):
    im,_=flat(id); H,W=im.shape[:2]; a,b,D=B[id]; a=np.float64(a);b=np.float64(b); K=min(8,max(2,640/max(np.hypot(*a),np.hypot(*b)))); nu,nv=int(round(np.hypot(*a)*K)),int(round(np.hypot(*b)*K))
    page=np.uint8(id not in PAGE)*np.ones((H,W),np.uint8); cv2.fillPoly(page,[np.int32(PAGE.get(id,[(0,0)]))],1); [cv2.fillPoly(page,[np.int32(q)],0) for q in HOLE.get(id,[])]
    def on(p): x,y=p[...,0],p[...,1]; return (x>=1)&(x<W-2)&(y>=1)&(y<H-2)&(page[np.clip(y,0,H-1).astype(int),np.clip(x,0,W-1).astype(int)]>0)   # on clean paper
    lab=cv2.cvtColor(im/255,cv2.COLOR_BGR2LAB); o=np.float64(MID.get(id,(W/2,H/2))); N=int(max(W,H)/min(np.hypot(*a),np.hypot(*b)))+3
    J,I=ONLY.get(id,(N,N)); cells=[(i,j) for i in range(-N,N) for j in range(-N,N) if abs(i)<=I and abs(j)<=J]
    fit=np.zeros((len(mon(np.float64(0),np.float64(0),1)),2)); fit[0]=o; fit[1]=b; fit[2]=a; d=1   # order: 1, j, i
    # keep the powers in a stable order for every degree
    pos=lambda i,j,fit,d:mon(np.float64(i),np.float64(j),d)@fit
    m=0.15; gu,gv=np.meshgrid(np.arange(-m,1+m,1/ (nu/K*2)),np.arange(-m,1+m,1/(nv/K*2)))
    def patch(i,j,fit,d,src,off=(0,0),g=(gu,gv)):
        p=pos(i+g[0],j+g[1],fit,d).astype(np.float32); return cv2.remap(src,p[...,0]+np.float32(off[0]),p[...,1]+np.float32(off[1]),cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    def share(i,j,fit,d):
        g=np.meshgrid(np.linspace(0,1,9),np.linspace(0,1,9)); p=pos(i+g[0],j+g[1],fit,d); return on(p).mean()
    T=patch(-.5,-.5,fit,d,lab); 
    # the cell in hand is centred on the middle of the photo
    reach=1.6; res=9; few=.8 if sum(share(i-.5,j-.5,fit,1)>.8 for i,j in cells)>=16 else .45
    for it in range(9):
        d=1 if it<3 else min(D,2) if it<5 else D
        if fit.shape[0]!=mon(np.float64(0),np.float64(0),d).shape[-1]:
            g=np.float64([(i,j) for i in np.linspace(-3,3,7) for j in np.linspace(-3,3,7)]); old={6:2,3:1,10:3}[fit.shape[0]]; fit=np.linalg.lstsq(mon(g[:,0],g[:,1],d),mon(g[:,0],g[:,1],old)@fit,rcond=None)[0]
        ij=[];xy=[];ws=[];ps=[]
        for i,j in cells:
            if np.hypot(i,j)>reach or share(i-.5,j-.5,fit,d)<few: continue
            P=patch(i-.5,j-.5,fit,d,lab); t=T; q=P-P.mean((0,1)); r=t-t.mean((0,1)); R=cv2.createHanningWindow(q.shape[1::-1],cv2.CV_32F); sx=sy=rs=0
            c=sum(np.fft.fft2(q[...,k]*R)*np.fft.fft2(r[...,k]*R).conj() for k in range(3)); c=np.fft.fftshift(np.fft.ifft2(c).real); h,w=c.shape; L=max(3,int(.16*min(h,w))); s=c[h//2-L:h//2+L+1,w//2-L:w//2+L+1]; y,x=np.unravel_index(s.argmax(),s.shape)
            if 0<y<2*L and 0<x<2*L: sx=x-L+.5*(s[y,x-1]-s[y,x+1])/(s[y,x-1]-2*s[y,x]+s[y,x+1]); sy=y-L+.5*(s[y-1,x]-s[y+1,x])/(s[y-1,x]-2*s[y,x]+s[y+1,x])
            else: continue
            cc=s.max()/np.sqrt((abs(q*R[...,None])**2).sum()*(abs(r*R[...,None])**2).sum()); du,dv=sx*(gu[0,1]-gu[0,0]),sy*(gv[1,0]-gv[0,0]); ij.append((i,j)); xy.append(pos(np.float64(i+du),np.float64(j+dv),fit,d)); ws.append(max(cc,0)**2); ps.append(P)
        ij=np.float64(ij).reshape(-1,2);xy=np.float64(xy).reshape(-1,2);ws=np.float64(ws)
        need=mon(np.float64(0),np.float64(0),d).shape[-1]
        if len(ij)>=(2 if d==1 else need+4):
            w=ws.copy()
            for _ in range(4):
                A=mon(ij[:,0],ij[:,1],d); Aw=A*w[:,None]; f=fit+np.linalg.solve(Aw.T@Aw+.02*w.max()**2*np.eye(A.shape[1]),Aw.T@((xy-A@fit)*w[:,None])); e=np.hypot(*(A@f-xy).T); w=ws/(1+(e/(np.median(e)+.15))**2)
            fit=f; res=float(np.median(e))
        reach=min(reach*1.7,2*N)
        ps=[patch(i-.5,j-.5,fit,d,lab) for (i,j),k in zip(ij,ws) if k>.3*ws.max()]
        if len(ps): ps=np.stack(ps); g0=ps.mean((1,2),keepdims=True); T=np.median(ps-g0+np.median(g0,0),0).astype(np.float32)
    # the clean block, from every whole cell and each part of a cell on the page
    pad=.06; U=np.meshgrid((np.arange(int(nu*(1+2*pad)))+.5)/nu-pad,(np.arange(int(nv*(1+2*pad)))+.5)/nv-pad); Us=np.meshgrid((np.arange(nu)+.5)/nu,(np.arange(nv)+.5)/nv)
    S=[];Mk=[]
    for i,j in cells:
        if np.hypot(i,j)>2*N or share(i-.5+ph,j-.5+ph,fit,d)<.25: continue
        p=pos(i-.5+ph+Us[0],j-.5+ph+Us[1],fit,d).astype(np.float32); S.append(cv2.remap(lab,p[...,0],p[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)); Mk.append(on(p))
    S=np.stack(S);Mk=np.stack(Mk); ref=np.nanmedian(np.where(Mk[...,None],S,np.nan),0)
    for k in range(len(S)):
        q=Mk[k]; S[k]+=np.median((ref-S[k])[q],0)   # even out the light on the page
    cc=np.array([np.corrcoef((S[k][Mk[k]]-ref[Mk[k]].mean(0)).ravel(),(ref[Mk[k]]-ref[Mk[k]].mean(0)).ravel())[0,1] for k in range(len(S))]); ok=cc>=max(.3,np.median(cc)-.15)
    T=np.nanmedian(np.where((Mk&ok[:,None,None])[...,None],S,np.nan),0).astype(np.float32); T=np.where(np.isnan(T),ref,T).astype(np.float32)
    if id in FLOW:   # bend each print onto the others, so hand-stamped edges stay sharp
        h,w=T.shape[:2]; gx,gy=np.meshgrid(np.arange(w,dtype=np.float32),np.arange(h,dtype=np.float32)); e=int(.18*min(h,w)); wrap=lambda q:cv2.copyMakeBorder(q,e,e,e,e,cv2.BORDER_WRAP); best=np.argsort(-cc*(Mk.mean((1,2))>.999))[:1][0]
        gray=lambda q:np.clip(wrap(q)@np.float32([1.6,.8,.8])*1+20,0,255).astype(np.uint8); lim=FLOW[id]*min(h,w); full=[k for k in range(len(S)) if ok[k] and Mk[k].mean()>.97]; ref2=T
        if ph and not full: return np.full_like(T,np.nan)   # no whole print half a block over
        for rnd in range(4):
            out=[]
            for k in full:
                di=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); fl=di.calc(gray(ref2),gray(S[k]),None); fl=cv2.GaussianBlur(fl,(0,0),(.05 if rnd<2 else .025)*STIFF.get(id,1)*min(h,w)); m=np.hypot(fl[...,0],fl[...,1]); fl*=np.minimum(1,lim/np.maximum(m,1e-3))[...,None]
                H2,W2=fl.shape[:2]; x,y=np.meshgrid(np.arange(W2,dtype=np.float32),np.arange(H2,dtype=np.float32)); out.append(cv2.remap(wrap(S[k]),x+fl[...,0],y+fl[...,1],cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)[e:-e,e:-e])
            ref2=np.median(np.stack(out),0).astype(np.float32); ref2=ref2+.6*(ref2-cv2.GaussianBlur(ref2,(0,0),.006*min(h,w)*2))
        T=np.median(np.stack(out),0).astype(np.float32)
        if id in BEST:   # the sharpest single print on the page, eased into the others only at its edges
            h,w=T.shape[:2]; hp=lambda q:(q-cv2.GaussianBlur(q,(0,0),.02*min(h,w)))[...,0]; t_=hp(T); sc=[]
            for q in out: z=hp(q); sc.append(np.corrcoef(z.ravel(),t_.ravel())[0,1])
            z=int(np.argsort(sc)[-1]); xx,yy=np.meshgrid(np.arange(w),np.arange(h)); e_=np.minimum(np.minimum(xx+.5,w-xx-.5)/w,np.minimum(yy+.5,h-yy-.5)/h); m_=np.clip((e_-.01)/.05,0,1).astype(np.float32)[...,None]; m_=m_*m_*(3-2*m_); one_=cv2.bilateralFilter(out[z].astype(np.float32),0,5,1.2*w/np.hypot(*a)/2); T=m_*one_+(1-m_)*T
    if ph: return np.roll(T,(T.shape[0]//2,T.shape[1]//2),(0,1))
    T=join(T,run(id,ph=.5))
    rgb=np.clip(cv2.cvtColor(T,cv2.COLOR_LAB2BGR)*255,0,255); J=fit[[1,1+d]] if d>1 else fit[[1,2]]
    np.savez(f"tmp/trace/{id}.npz",tile=rgb,fit=fit,d=d,b=fit[1],a=fit[1+d] if d>1 else fit[2])
    cv2.imwrite(f"tmp/trace/{id}.png",rgb.astype(np.uint8)); return id,(nu,nv),int(ok.sum()),len(S),round(res,2),np.round(fit[1+d] if d>1 else fit[2],1).tolist(),np.round(fit[1],1).tolist(),round(float(np.median(cc)),2)
if __name__=="__main__":
    ids=sys.argv[1:] or list(C)
    with Pool(6) as p:
        for r in p.imap_unordered(run,ids): print(*r,flush=True)
