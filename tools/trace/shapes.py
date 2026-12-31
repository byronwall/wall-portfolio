# reads the cut inks of a plate, and draws them on a grid of whole pixels
import re,json,cv2,numpy as np
def plate(id): return json.load(open(f"tmp/trace/{id}.json"))
def subs(d):   # a path as a list of closed outlines, each a list of ("M"|"L"|"Q"|"C", points) in absolute places
    out=[];cur=None;p=(0.,0.)
    for c,a in re.findall(r"([MLlCcQqz])([^MLlCcQqz]*)",d):
        v=[float(x) for x in re.findall(r"-?\d*\.?\d+",a)]
        if c=="z": continue
        n={"M":1,"L":1,"Q":2,"C":3}[c.upper()]
        for k in range(0,len(v),2*n):
            q=[(v[k+2*j]+(p[0] if c.islower() else 0),v[k+2*j+1]+(p[1] if c.islower() else 0)) for j in range(n)]
            if c=="M" and k==0: cur=[("M",q)]; out.append(cur)
            else: cur.append(("L" if c=="M" else c.upper(),q))
            p=q[-1]
    return out
def flat(s,n=6):
    o=[];p=None
    for c,q in s:
        if c in"ML": o.append(q[0])
        else:
            for t in np.linspace(0,1,n+1)[1:]:
                b=[p,*q]
                while len(b)>1: b=[((1-t)*x0+t*x1,(1-t)*y0+t*y1) for (x0,y0),(x1,y1) in zip(b,b[1:])]
                o.append(b[0])
        p=q[-1]
    return np.float64(o)
area=lambda q:float((q[:,0]*np.roll(q[:,1],-1)-q[:,1]*np.roll(q[:,0],-1)).sum()/2)
def fill(im,polys,color=1,at=(0,0),k=1):
    q=[np.int32(np.round((p+at)*k*16)) for p in polys]
    if q: cv2.fillPoly(im,q,color,lineType=cv2.LINE_8,shift=4)
