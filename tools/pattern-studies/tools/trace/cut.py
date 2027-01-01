import re,cv2,numpy as np,json,sys,potrace,warnings; warnings.filterwarnings("ignore"); sys.path.insert(0,"tmp/trace"); from cfg import C
from scipy import ndimage as nd
from multiprocessing import Pool
import hand
P={p["id"]:p for p in json.load(open("tmp/trace/plates.json"))}
hexa=lambda h:np.float32([int(h[k:k+2],16) for k in (5,3,1)]); tohex=lambda c:"#%02x%02x%02x"%tuple(int(round(float(v))) for v in np.clip(c[::-1],0,255))
L=lambda c:cv2.cvtColor(np.float32(c).reshape(1,-1,3)/255,cv2.COLOR_BGR2LAB)[0]
ACROSS={"squares":10.4,"garden":2.3,"mills":7,"quilt":4.6,"tulips":4,"wheels":4.4,"coral":4.6,"sprigs":4.8,"baskets":3,"urns":1.9,"shells":4.6}; SIZE=1000; FINE={"hearts":2}   # papers whose lines need a finer grid
OPT={}   # id: dict(seed={ink:hex}, turd=, soft=, thin=)
try: from opt import OPT
except ImportError: pass
def shape(id,a,b):
    k=SIZE*FINE.get(id,1)/max(np.hypot(*a),np.hypot(*b)); a=a*k;b=b*k; sn=lambda v,w:0 if abs(v)<.035*w else v
    if id=="squares": a=np.float64([250,250]);b=np.float64([0,1000])
    ay=sn(a[1],np.hypot(*a)); bx=sn(b[0],np.hypot(*b)); w,h=a[0],b[1]
    if abs(bx/w-.5)<.03: bx=w/2
    if id in("wheels","boats","spirals","cane","hatch"): bx=b[0];ay=a[1]
    return [float(round(v)) for v in (w,ay,bx,h)]
def run(id):
    n=np.load(f"tmp/trace/{id}.npz"); o=OPT.get(id,{}); t=n["tile"]; w,ay,bx,h=shape(id,n["a"],n["b"]); lat=np.float64([[w,ay],[bx,h]]); skew=ay!=0 and bx!=0
    N=o.get("px",1100); k=N/max(w,h); pad=14; W,H=int(round(w*k)),int(round(h*k)); X,Y=np.meshgrid(np.arange(-pad,W+pad)+.5,np.arange(-pad,H+pad)+.5)
    if skew: u,v=X/W,Y/H
    else: M=np.linalg.inv(lat.T); x,y=X*w/W,Y*h/H; u=M[0,0]*x+M[0,1]*y; v=M[1,0]*x+M[1,1]*y
    q=cv2.copyMakeBorder(t.astype(np.float32),4,4,4,4,cv2.BORDER_WRAP); im=cv2.remap(q,((u%1)*t.shape[1]+3.5).astype(np.float32),((v%1)*t.shape[0]+3.5).astype(np.float32),cv2.INTER_CUBIC)
    src=k*w/np.hypot(*n["a"])   # pixels here to one pixel of the photo
    s=o.get("soft",1.0); raw=im.astype(np.float32); im=im+s*(im-cv2.GaussianBlur(im,(0,0),max(1.2,src*.9))); im=np.clip(im,0,255); flat0=np.clip(raw+min(s,.5)*(raw-cv2.GaussianBlur(raw,(0,0),max(1.2,src*.9))),0,255).astype(np.float32)
    if "local" in o:   # fine hatching: even out the tone around each line before choosing the ink
        g=im@np.float32([.2,.4,.4]); R=o["local"]*src; mn=cv2.GaussianBlur(cv2.erode(g,np.ones((int(R)*2+1,)*2)),(0,0),R/2); mx=cv2.GaussianBlur(cv2.dilate(g,np.ones((int(R)*2+1,)*2)),(0,0),R/2); lo,hi=np.quantile(g,[.04,.96]); gain=np.where(mx-mn>o.get("gate",.3)*(hi-lo),(hi-lo)/np.maximum(mx-mn,1),0); to=np.where(gain>0,lo+(g-mn)*gain,g); im=np.clip(im+o.get("lift",.8)*(to-g)[...,None],0,255).astype(np.float32)
    lab=cv2.cvtColor(im/255,cv2.COLOR_BGR2LAB)
    p=P[id]; inks=o.get("inks",p["inks"]); sp={int(a):b for a,b in (p.get("speck") or {}).items()}; paper=hexa(inks[0]); seed=[hexa(c)*(sp.get(i,1))+paper*(1-sp.get(i,1)) for i,c in enumerate(inks)]
    for i,c in o.get("seed",{}).items(): seed[i]=hexa(c)
    mix=o.get("mix",[]); tone=seed+[hexa(c) for _,_,c in mix]; tone=L(np.stack(tone))
    wt=np.float32([.8,1,1])
    for it in range(8):   # settle each ink on the color it has in the photo
        d=np.stack([(((lab-c)*wt)**2).sum(2) for c in tone],-1); lb=d.argmin(2)
        for i in range(len(tone)):
            m=lb==i; e=nd.binary_erosion(m,iterations=max(1,int(src*.5))); m=e if e.sum()>60 else m
            if m.sum()>40: tone[i]=.5*tone[i]+.5*np.median(lab[m],0)
    d=np.stack([cv2.GaussianBlur((((lab-c)*wt)**2).sum(2),(0,0),max(.8,src*o.get("blur",.22))) for c in tone],-1); lb=d.argmin(2)
    for i,b_ in o.get("bias",{}).items(): d[...,i]*=b_
    lb=d.argmin(2)
    if "cover" in o:   # line weight: the block must carry as much ink as the photo does
        k_=o["cover"]; Gm=lambda q:q@np.float32([.2,.5,.3]); want=Gm(raw).mean(); lab1=cv2.cvtColor(flat0/255,cv2.COLOR_BGR2LAB); lum=[]
        for i in range(len(tone)): m=(lb==i).astype(np.uint8); dt=cv2.distanceTransform(m,cv2.DIST_L2,5); lum.append(float(np.median(Gm(flat0)[(m>0)&(dt>=np.quantile(dt[m>0],.8))])))
        lo,hi=.2,6.
        for _ in range(12):
            b_=(lo*hi)**.5; e=d.copy(); e[...,k_]*=b_; l2=e.argmin(2); got=sum(lum[i]*(l2==i).mean() for i in range(len(tone))); lo,hi=(b_,hi) if got<want else (lo,b_)
        lb=l2; d=e; print("  weight",id,round(b_,2),flush=True)
    # a rim between two inks can pass through the color of a third
    r=max(1,int(round(src*o.get("thin",.8)))); ball=cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(2*r+1,2*r+1))
    for i in range(len(tone)):
        if i in o.get("keep",[]): continue
        ends=[(a,b) for a in range(len(tone)) for b in range(a) if i not in(a,b)]; near=[]
        for a,b in ends:
            ab=tone[b]-tone[a]; f=float(np.dot(tone[i]-tone[a],ab)/max(np.dot(ab,ab),1)); g=float(np.linalg.norm(tone[a]+f*ab-tone[i]))
            if .12<f<.88 and g<o.get("rim",26): near.append((a,b))
        if not near: continue
        m=(lb==i).astype(np.uint8); core=cv2.morphologyEx(m,cv2.MORPH_OPEN,ball); core=cv2.dilate(core,ball)&m; rim=(m-core)>0; d2=d.copy(); d2[...,i]=1e9; lb=np.where(rim,d2.argmin(2),lb)
    # the ink's real color is the one deep inside its shapes, away from the soft edges
    lab0=cv2.cvtColor(flat0/255,cv2.COLOR_BGR2LAB)
    for i in range(len(tone)):
        m=(lb==i).astype(np.uint8)
        if m.sum()<60: continue
        dt=cv2.distanceTransform(m,cv2.DIST_L2,5); tone[i]=np.median(lab0[(m>0)&(dt>=np.quantile(dt[m>0],.8))],0)
    try: real=json.load(open("tmp/trace/real.json")).get(id,{})
    except FileNotFoundError: real={}
    for i,c in list(real.items())+list(o.get("ink",{}).items()):
        if int(i) not in sp: tone[int(i)]=L(hexa(c))[0]
    nk=len(inks); area=[(lb==i).sum() for i in range(len(tone))]; ground=o.get("ground",p.get("ground") or 0)
    turd=int(o.get("turd",.9)*src*src); marks=[]; col=[tohex(cv2.cvtColor(np.float32(c).reshape(1,1,3),cv2.COLOR_LAB2BGR)[0,0]*255) for c in tone]
    def tr(m,i,over=False):
        lab_,c=nd.label(m,np.ones((3,3)) if o.get("eight",False) else None)
        if not c: return
        sz=nd.sum_labels(m,lab_,range(1,c+1)); big=[j+1 for j in np.argsort(-sz)[:14] if sz[j]>.004*m.size]; groups=[lab_==j for j in big]; rest=m&~np.isin(lab_,big)
        if rest.any(): groups.append(rest)
        for g in groups:
            pl=potrace.Bitmap(~g).trace(turdsize=max(1,turd),turnpolicy=potrace.POTRACE_TURNPOLICY_MINORITY,alphamax=o.get("alpha",1.0),opticurve=True,opttolerance=.5); ds=[]
            f=lambda q:((q.x-pad)*w/W,(q.y-pad)*h/H) if not skew else (((q.x-pad)/W)*lat[0,0]+((q.y-pad)/H)*lat[1,0],((q.x-pad)/W)*lat[0,1]+((q.y-pad)/H)*lat[1,1])
            for cv in pl:
                R=lambda z:(round(z[0]),round(z[1])); c0=R(f(cv.start_point)); dd="M%d %d"%c0; last=""
                num=lambda vs:"".join((" " if j and v>=0 else "")+str(v) for j,v in enumerate(vs))
                for sg in cv.segments:
                    if sg.is_corner: a_=R(f(sg.c)); e_=R(f(sg.end_point)); dd+="l"+num([a_[0]-c0[0],a_[1]-c0[1],e_[0]-a_[0],e_[1]-a_[1]])
                    else: a_=R(f(sg.c1)); b_=R(f(sg.c2)); e_=R(f(sg.end_point)); dd+="c"+num([a_[0]-c0[0],a_[1]-c0[1],b_[0]-c0[0],b_[1]-c0[1],e_[0]-c0[0],e_[1]-c0[1]])
                    c0=e_
                ds.append(dd+"z")
            if ds: marks.append([i,"".join(ds)]+([1] if over else []))
    if id in hand.H or id=="herring":
        bg=[np.float32([int(c[k:k+2],16) for k in (5,3,1)]) for c in col]
        if id=="herring": base,sh=2,hand.herring(t); e0=e1=0
        else: base,sh=hand.H[id]; sh,e0,e1=hand.fit(t,base,sh,bg,t.shape[1]/np.hypot(*n["a"])*.55); sh=hand.square(id,sh)
        print("  fit",id,round(e0,1),"->",round(e1,1),flush=True); G=lambda x,y:"%d %d"%tuple(np.round((x*lat[0]+y*lat[1])/100)); full=lambda q:"M"+"L".join(G(*z) for z in q)+"z"
        if base!=ground: marks.append([base,full([(-2,-2),(102,-2),(102,102),(-2,102)])])
        for i,kk,v in sh:
            if kk=="h": cx,cy,rx,ry=v; d_=f"M{G(cx-rx,cy)}C{G(cx-.65*rx,cy+1.333*ry)} {G(cx+.65*rx,cy+1.333*ry)} {G(cx+rx,cy)}z"
            elif id in("silk","roundels") and kk=="p":
                d_="".join(("L"+G(*z[1])) if z[0]=="L" else f"L{G(*z[1])}Q{G(*z[2])} {G(*z[3])}" for z in hand.soft(hand.outline(kk,v))); d_="M"+d_[1:]+"z"
            elif kk in"prs": d_=full(hand.outline(kk,v))
            else:
                cx,cy,rx,ry=v; c_=.5523; arc=lambda sx,sy:f"C{G(cx+sx*rx,cy+sy*c_*ry)} {G(cx+sx*c_*rx,cy+sy*ry)} {G(cx,cy+sy*ry)}C{G(cx-sx*c_*rx,cy+sy*ry)} {G(cx-sx*rx,cy+sy*c_*ry)} {G(cx-sx*rx,cy)}"; d_=f"M{G(cx+rx,cy)}"+arc(1,1)+(arc(-1,-1) if kk=="e" else "")+"z"
            marks.append([i,d_])
        vis=hand.draw(base,sh,bg,W,H,0); 
    elif id=="boats":   # drawn from places measured on the enlarged photo; q is 3.05 units to one pixel there
        q=lambda s_:re.sub(r"-?[\d.]+",lambda m:"%d "%round(float(m[0])*3.05),s_).replace(" z","z")
        marks+=[[1,"M0 0L%d %dL%d %dL%d %dz"%(w,ay,w+bx,ay+h,bx,h)]]
        for ox,oy in((60,40),):
            T=lambda s_:re.sub(r"(-?[\d.]+),(-?[\d.]+)",lambda m:"%d %d"%(round((float(m[1])+ox)*3.05),round((float(m[2])+oy)*3.05)),s_)
            marks+=[[2,T("M-158,0L0,0L2,92C-28,96 -62,92 -92,76C-128,58 -148,30 -158,0z")],[2,T("M0,80L-1,170"),0,27],[2,T("M4,60C26,98 74,122 80,178"),0,27],[2,T("M2,80C10,34 38,2 84,-9"),0,27],[2,T("M80,-33L107,-7L70,2z")]]
        vis=pal0=None
    elif mix:
        up=sorted({b for _,b,_ in mix}); un={i:(lb==i) for i in range(nk)}
        for j,(lo,hi,_) in enumerate(mix): m=lb==nk+j; un[lo]=un[lo]|m; un[hi]=un[hi]|m
        for i in range(1,nk):
            if i not in up: tr(un[i],i)
        for i in up: tr(un[i],i,True)
    else:
        order=[i for i in range(nk) if i!=ground and area[i]>0]; order.sort(key=lambda i:-area[i])
        for j,i in enumerate(order): tr(np.isin(lb,order[j:]),i)
    out={"w":w,"h":h,"inks":[inks[i] if i in sp or i in o.get("own",[]) else col[i] for i in range(nk)],"marks":marks,"across":ACROSS.get(id,p["across"])}
    if ay or bx: out["lat"]=[w,ay,bx,h]
    if ground: out["ground"]=ground
    if sp: out["speck"]=sp; out["_tone"]={i:col[i] for i in sp}
    for i in sp:   # how much of the spatter ink gives the tone in the photo
        pp,kk=hexa(out["inks"][0]),hexa(inks[i]); c_=np.float32([int(col[i][k:k+2],16) for k in (5,3,1)])
        if sp[i]>=.7: out["inks"][i]=tohex((c_-(1-(q_:=1-.35*(1-sp[i])))*pp)/q_); continue
        out["speck"][i]=round(float(np.clip(((c_-pp)@(kk-pp))/((kk-pp)@(kk-pp)),.05,1)),2)
    pal=np.float32([[int(c[k:k+2],16) for k in (5,3,1)] for c in col]); cv2.imwrite(f"tmp/trace/{id}-cut.png",(vis if id!="boats" and id in hand.H or id=="herring" else pal[lb][pad:-pad,pad:-pad]).astype(np.uint8)); cv2.imwrite(f"tmp/trace/{id}-src.png",flat0[pad:-pad,pad:-pad].astype(np.uint8))
    json.dump(out,open(f"tmp/trace/{id}.json","w"),separators=(",",":")); return id,(w,ay,bx,h),len(marks),sum(len(m[1]) for m in marks)//1000,"kB",col
if __name__=="__main__":
    ids=sys.argv[1:] or list(C)
    with Pool(7) as p:
        for r in p.imap_unordered(run,ids): print(*r,flush=True)
