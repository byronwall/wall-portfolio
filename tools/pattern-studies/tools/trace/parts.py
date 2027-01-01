# Groups the cut inks of a traced plate into parts that a person can name, and keeps the print the same.
# A part is a name and some places on it. Shapes that hang together at those places are one part. Where one shape holds several parts, it is cut at its necks, and the pieces lap a little so that no gap shows.
# A motif that lies over the edge of the block becomes whole: the piece from the other side moves one step of the pattern.
import sys,json,cv2,numpy as np,pathops; sys.path.insert(0,"tools/trace"); from shapes import *; from look import cells,ground; from names import N; from scipy import ndimage as nd
from multiprocessing import Pool
LAP=2.5
def topath(ss):
    p=pathops.Path()
    for s in ss:
        for c,q in s:
            if c=="M": p.moveTo(*q[0])
            elif c=="L": p.lineTo(*q[0])
            elif c=="Q": p.quadTo(*q[0],*q[1])
            else: p.cubicTo(*q[0],*q[1],*q[2])
        p.close()
    return p
def frompath(p):
    o=[]
    for v,q in p.segments:
        if v=="moveTo": o.append([("M",[q[0]])])
        elif v=="lineTo": o[-1].append(("L",[q[0]]))
        elif v=="curveTo": o[-1].append(("C",list(q)))
        elif v=="qCurveTo":
            for a in range(len(q)-1):
                e=q[a+1] if a==len(q)-2 else ((q[a][0]+q[a+1][0])/2,(q[a][1]+q[a+1][1])/2); o[-1].append(("Q",[q[a],e]))
    return o
def shift(ss,x,y): return [[(c,[(a+x,b+y) for a,b in q]) for c,q in s] for s in ss]
def rings(ss):   # each outline with its own holes
    f=[flat(s) for s in ss]; ar=[area(q) for q in f]; ok=[i for i in range(len(ss)) if abs(ar[i])>.4]
    if not ok: return []
    sg=np.sign(ar[max(ok,key=lambda i:abs(ar[i]))]); out=[i for i in ok if np.sign(ar[i])==sg]; r={i:[ss[i]] for i in out}
    for i in ok:
        if i in r: continue
        x,y=map(float,f[i].mean(0) if len(f[i])<4 else f[i][0]); best=[j for j in out if abs(ar[j])>abs(ar[i]) and cv2.pointPolygonTest(np.float32(f[j]),(x,y),False)>=0]
        if best: r[min(best,key=lambda j:abs(ar[j]))].append(ss[i])
    return list(r.values())
def join(ls):   # skia now and then loses a piece, so the result is compared with the pieces
    pts=np.vstack([flat(s) for l in ls for s in l]); a=pts.min(0)-4; W,H=np.int32((pts.max(0)-a+8)*2)
    def im(l): m=np.zeros((H,W),np.uint8); fill(m,[flat(s) for s in l],1,-a,2); return m
    want=np.max([im(r) for l in ls for r in rings(l)],0); best=None
    for t in range(6):
        p=pathops.Path()
        for j,l in enumerate(ls):
            q=topath([[(c,[(round(x,3-t%3)+t*.013*j,round(y,3-t%3)+t*.017*j) for x,y in v]) for c,v in s] for s in l]); q.simplify(fix_winding=True,keep_starting_points=False)
            p=pathops.op(p,q,pathops.PathOp.UNION) if j else q
        o=frompath(p); bad=int(cv2.erode(im(o)^want,np.ones((3,3))).sum()) if o else 1<<30
        if best is None or bad<best[0]: best=(bad,o)
        if bad==0: break
    if best[0]>4: print("join",best[0])
    return best[1]
def meet(r,clip):   # skia gives up on some outlines, so a cut that fails is tried again with every point a hair to the side
    for t in range(12):
        try:
            rnd=np.random.default_rng(t); q=topath([[(c,[tuple(np.add(v,rnd.uniform(-.03,.03,2)*t)) for v in vs]) for c,vs in s] for s in r]); return frompath(pathops.op(q,clip,pathops.PathOp.INTERSECTION))
        except pathops.PathOpsError: pass
    raise ValueError("no cut")
def num(v): v=round(v,1); return str(int(v)) if v==int(v) else str(v).replace("0.",".",1) if abs(v)<1 else str(v)
def text(ss):
    d=""
    for s in ss:
        if len(s)<2: continue
        p=(0.,0.)
        for c,q in s:
            q=[(round(a,1),round(b,1)) for a,b in q]
            if c=="M": d+="M"+num(q[0][0])+" "+num(q[0][1])
            else:
                vs=[t for a,b in q for t in (num(a-p[0]),num(b-p[1]))]; d+=c.lower()+"".join((" " if j and v[0]!="-" else "")+v for j,v in enumerate(vs))
            p=q[-1]
        d+="z"
    return d
def flood(mk,dt,U):   # the parts grow from their places through the widest ink first, so two parts meet at a neck
    L=np.uint16(mk); L[U==0]=0; top=float(dt.max()); ker=np.ones((3,3),np.uint8); lv=top
    while True:
        may=(dt>=lv) if lv>.6 else U>0
        while True:
            new=may&(L==0)&(cv2.dilate(L,ker)>0)
            if not new.any(): break
            L[new]=cv2.dilate(L,ker)[new]
        if lv<=.6: return np.int32(L)
        lv=lv*.86-.1
def run(id):
    P=plate(id); S=N[id]; w,h=P["w"],P["h"]; lat=np.float64(P.get("lat") or [w,0,0,h]).reshape(2,2); base,ms=ground(P); names=[]; got={}   # got[(part,layer)] = outlines
    def part(n): names.append(n); return len(names)-1
    if "marks" in S:   # shapes that were fitted one by one
        out=[]
        for n,ks in S["marks"]:
            g=part(n)
            to=[0]*len(ks)
            if n=="Bar":   # two triangles that share a side, one of them maybe a step away
                a,b=(np.float64([q[0] for c,q in subs(ms[k][1])[0]]) for k in ks); to[1]=max((0,w,-w),key=lambda s:sum(np.hypot(*(p-q-[s,0]))<9 for p in a for q in b))
            for k,s in zip(ks,to): out.append([ms[k][0],text(shift(subs(ms[k][1]),s,0)) if s else ms[k][1],0,ms[k][3] if len(ms[k])>3 else 0,g])
        assert sorted(k for _,ks in S["marks"] for k in ks)==list(range(len(ms))),(id,len(ms))
    else:
        layers=[]   # one after another: the ink, and its shapes
        for m in ms:
            ov=int(len(m)>2 and bool(m[2])); assert len(m)<4,id
            if not layers or (layers[-1][0],layers[-1][2])!=(m[0],ov): layers.append([m[0],[],ov])
            layers[-1][1]+=subs(m[1])
        if S.get("flip"):   # the first ink lies under everything, so it is the ground, and what it leaves open is cut from it
            pad=16; i,ss,_=layers[0]; c=[(-pad,-pad),(w+pad,-pad),(w+pad,h+pad),(-pad,h+pad)]
            if lat[0,1] and lat[1,0]: raise ValueError(id)
            box=topath([[("M",[c[0]])]+[("L",[q]) for q in c[1:]]]); edge=topath([[("M",[(-1,-1)]),("L",[(w+1,-1)]),("L",[(w+1,h+1)]),("L",[(-1,h+1)])]]); o=box
            for m,n,x,y in cells(P,1):   # the blocks beside it print over this one too
                if abs(x)<w+pad and abs(y)<h+pad: o=pathops.op(o,topath(shift(ss,x,y)),pathops.PathOp.DIFFERENCE)
            o=pathops.op(o,edge,pathops.PathOp.INTERSECTION)
            layers[0]=[base,frompath(o),0]; base=i
        shapes=[(k,i,r) for k,(i,ss,_) in enumerate(layers) for r in rings(ss)]
        K=max(1.,900/max(w,h)) if min(w,h)>300 else 2.; R=max(260,.62*max(w,h))+max(abs(lat[0,1]),h)*bool(lat[0,1] and lat[1,0]); x0,y0=-R,-R; W,H=int((w+2*R)*K),int((h+2*R)*K); far=[(m,n,m*lat[0,0]+n*lat[1,0],m*lat[0,1]+n*lat[1,1]) for m in range(-12,13) for n in range(-4,5)]; sx,sy=abs(lat[1,0]),abs(lat[0,1]); far=[c for c in far if c[2]>-w-R-60-sx and c[2]<w+R+60+sx and c[3]>-h-R-60-sy and c[3]<h+R+60+sy]   # a slanted block reaches past its own width and height
        def mask(r,all=False,lap=0):
            im=np.zeros((H,W),np.uint8); q=[flat(s) for s in r]
            for _,_,x,y in (far if all else [(0,0,0,0)]): fill(im,q,1,(x-x0,y-y0),K)
            return im
        field=S.get("field"); first=1 if field else 0; U=np.zeros((H,W),np.uint8)
        tops=[]
        for n,i,*xy in S.get("tops",[]):
            g=part(n); mine=[]
            for x,y in xy:
                for k,r in [(k,r) for k,j,r in shapes if j==i]:
                    for m_,n_,X,Y in far:
                        if cv2.pointPolygonTest(np.float32(flat(r[0])),(x-X,y-Y),False)>=0: mine.append((id_:=next(z for z,s in enumerate(shapes) if s[2] is r),X,Y))
            assert mine,(id,n,xy); tops+=[(z,g,X,Y) for z,X,Y in dict.fromkeys(mine)]
        topped={z for z,*_ in tops}
        for z,(k,i,r) in enumerate(shapes):
            if k>=first and z not in topped: U|=mask(r,True)
        top=np.zeros((H,W),np.int8)-1   # the layer that shows
        for k,i,r in shapes: top[mask(r,True)>0]=k
        if S.get("apart"):   # two inks that only touch do not hang together
            U[(cv2.dilate(np.uint8(top+1),np.ones((3,3)))!=cv2.erode(np.uint8(top+1),np.ones((3,3))))]=0
        lb,n=nd.label(U,np.ones((3,3))); dt=cv2.distanceTransform(U,cv2.DIST_L2,5); size=np.bincount(lb.ravel()); small=S.get("small",120)*K*K; at=lambda x,y:(int(round((y-y0)*K)),int(round((x-x0)*K))); inn=lambda q:3<=q[0]<H-3 and 3<=q[1]<W-3
        mk=np.zeros((H,W),np.int32); keys=[None]; taken=set(); dots=[]
        def seed(g,pts,snap=True):
            for m,n_,X,Y in far:
                key=None
                for x,y in pts:
                    q=at(x+X,y+Y)
                    if not inn(q): continue
                    if key is None: keys.append((g,X,Y)); key=len(keys)-1
                    if not U[q]:   # the nearest ink to the place
                        a=slice(max(0,q[0]-40),q[0]+41),slice(max(0,q[1]-40),q[1]+41); v=np.argwhere(U[a]); 
                        if not len(v): 
                            if m==n_==0 and snap: raise ValueError((id,names[g],x,y))
                            continue
                        v=v[np.hypot(*(v-[q[0]-a[0].start,q[1]-a[1].start]).T).argmin()]; q=(a[0].start+v[0],a[1].start+v[1])
                    cv2.circle(mk,(int(q[1]),int(q[0])),1,key,-1) if U[max(0,q[0]-1):q[0]+2,max(0,q[1]-1):q[1]+2].all() else mk.__setitem__(q,key); taken.add(lb[q])
                    if S.get("disk"): cv2.circle(mk,(int(q[1]),int(q[0])),max(1,int(dt[q]*.8)),key,-1)
        for n_,*xy in S.get("parts",[]): seed(part(n_),xy)
        for n_,*xy in S.get("dots",[]):
            for c in xy: dots.append((part(n_),c))
        inv=np.linalg.inv(lat)
        for c,o in enumerate(nd.find_objects(lb),1):   # what no place names is a part of its own, if it is large enough
            if c in taken or size[c]<small or o[0].start==0 or o[1].start==0 or o[0].stop==H or o[1].stop==W: continue
            v=np.where(lb[o]==c,dt[o],0); q=np.unravel_index(v.argmax(),v.shape); x,y=(q[1]+o[1].start)/K+x0,(q[0]+o[0].start)/K+y0; cx,cy=(o[1].start+o[1].stop)/2/K+x0,(o[0].start+o[0].stop)/2/K+y0; u=np.float64([cx,cy])@inv
            if not(-1e-3<=u[0]<1-1e-3 and -1e-3<=u[1]<1-1e-3): continue
            i=[j for k,j,r in shapes if k>=first and any(cv2.pointPolygonTest(np.float32(flat(r[0])),(x-X,y-Y),False)>=0 for _,_,X,Y in far)]; seed(part(S["other"] if isinstance(S["other"],str) else S["other"].get(i[-1] if i else 0,S["other"]["*"])),[(x,y)])
        # each place in the ink goes to the part it hangs on, through the widest way
        L=flood(mk,dt,U)
        seen=set(np.unique(mk))-{0}; ok=np.zeros(n+1,bool); ok[np.unique(lb[mk>0])]=True; ok[0]=False; L[~ok[lb]]=0
        if dots:   # small loose bits go to the nearest heap of dots
            for c,o in enumerate(nd.find_objects(lb),1):
                if ok[c]: continue
                cx,cy=(o[1].start+o[1].stop)/2/K+x0,(o[0].start+o[0].stop)/2/K+y0; g,X,Y=min(((g,X,Y) for g,(a,b) in dots for _,_,X,Y in far),key=lambda q:np.hypot(cx-q[1]-dict(dots)[q[0]][0],cy-q[2]-dict(dots)[q[0]][1])); key=(g,X,Y)
                if key not in keys: keys.append(key)
                L[o][lb[o]==c]=keys.index(key)
        _,ix=nd.distance_transform_edt(L==0,return_indices=True); L=L[ix[0],ix[1]]
        if field: g0=names.index(field) if field in names else part(field)
        order={}
        def add(g,k,ss,X,Y): got.setdefault((g,k),{}).setdefault((X,Y),[]).extend(shift(ss,-X,-Y))
        for z,g,X,Y in tops: add(g,shapes[z][0],shapes[z][2],-X,-Y)
        ker=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*int(np.ceil(LAP*K))+1,)*2)
        for z,(k,i,r) in enumerate(shapes):
            if z in topped: continue
            if k<first: add(g0,k,r,0,0); continue
            M=mask(r)>0
            if not M.any(): x,y=flat(r[0]).mean(0); q=at(x,y); ls,cs=np.array([L[q]]),np.array([1])
            else: ls,cs=np.unique(L[M],return_counts=True)
            big=[l for l,c in zip(ls,cs) if c>12*K*K]
            if len(big)<2: l=ls[cs.argmax()]; g,X,Y=keys[l]; add(g,k,r,X,Y); continue
            ys,xs=np.where(M); a=slice(max(0,ys.min()-9),ys.max()+10),slice(max(0,xs.min()-9),xs.max()+10)
            for l in big:
                own=np.uint8(L[a]==l); lap=ker if k==first else cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*int(np.ceil((LAP+1.5)*K))+1,)*2); near=cv2.dilate(np.uint8((L[a]==l)&M[a]),lap)&np.uint8(cv2.dilate(own,lap))&np.uint8((own>0)|(top[a]<=k)); cs_,_=cv2.findContours(near,cv2.RETR_CCOMP,cv2.CHAIN_APPROX_NONE); clip=pathops.Path()
                for c in cs_:
                    c=cv2.approxPolyDP(c,.6*K,True)[:,0].astype(float)
                    if len(c)<3: continue
                    q=[((x+a[1].start+.5)/K+x0,(y+a[0].start+.5)/K+y0) for x,y in c]; clip.moveTo(*q[0]); [clip.lineTo(*v) for v in q[1:]]; clip.close()
                cutp=meet(r,clip); g,X,Y=keys[l]
                keep=[t for t in rings(cutp) if ((mask(t)>0)&(L==l)).sum()>3*K*K]; add(g,k,[s for t in keep for s in t],X,Y)
        out=[]; seq=([g0] if field else [])+[g for g in range(len(names)) if not(field and g==g0) and g not in {t[1] for t in tops}]+sorted({t[1] for t in tops}); new={g:j for j,g in enumerate(seq)}; names=[names[g] for g in seq]
        for (g,k),ss in sorted(got.items(),key=lambda q:(new[q[0][0]],q[0][1])):
            if len(ss)>1: ss=join(list(ss.values()))   # both sides of the edge as one outline
            else: ss=[q for l in ss.values() for q in l]
            d=text(ss)
            if d: out.append([layers[k][0],d,layers[k][2],0,new[g]])
        used=sorted({m[4] for m in out}); names=[names[g] for g in used]; out=[[*m[:4],used.index(m[4])] for m in out]
    P={**P,"marks":out,"parts":names}
    if base: P["ground"]=base
    else: P.pop("ground",None)
    json.dump(P,open(f"tmp/trace/{id}-parts.json","w"),separators=(",",":")); return id,len(names),len(out),sum(len(m[1]) for m in out)//1000,"kB",", ".join(f"{names.count(n)} {n}" for n in dict.fromkeys(names))
if __name__=="__main__":
    with Pool(8) as p:
        for r in p.imap_unordered(run,sys.argv[1:] or list(N)): print(*r,flush=True)
