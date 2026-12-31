import cv2,numpy as np,json,sys; sys.path.insert(0,"tools/trace"); from cfg import C
ids=sys.argv[2:] or list(C); r=[]; where={}; lab=lambda q:cv2.cvtColor(cv2.GaussianBlur(q,(0,0),5).astype(np.float32)/255,cv2.COLOR_BGR2LAB)
for i in ids:
    p,t=(cv2.imread(f"tmp/trace/{i}-{k}.png") for k in("photo","tool")); T=lab(t); mid=p[60:-60,60:-60]; best=(-2,)
    for z in np.linspace(.93,1.07,15):
        u=cv2.resize(t,None,fx=z,fy=z,interpolation=cv2.INTER_AREA); m=cv2.matchTemplate(cv2.GaussianBlur(u,(0,0),4),cv2.GaussianBlur(p,(0,0),4),cv2.TM_CCOEFF_NORMED) if min(u.shape[:2])>=640 else None
        _,v,_,xy=cv2.minMaxLoc(m)
        if v>best[0]: best=(v,z,xy,u)
    v,z,(x,y),u=best; w=u[y:y+640,x:x+640]; d=np.linalg.norm(lab(w)-lab(p),axis=2); print(f"{i:10} match {v:.3f} scale {z:.2f} median dE {np.median(d):.1f} worst tenth {np.quantile(d,.9):.1f}")
    where[i]=[float(z),int(x),int(y)]
    J=json.load(open(f"tmp/trace/{i}.json")); q=p[y0:y0+0] if False else p
    if v>.7 and i not in("tulips","squares"):
        w8=cv2.GaussianBlur(w,(0,0),1); real={}
        for j,h_ in enumerate(J["inks"]):
            if str(j) in J.get("speck",{}): continue
            c0=np.float32([int(h_[k:k+2],16) for k in(5,3,1)]); m=(np.abs(w8.astype(np.float32)-c0).max(2)<14).astype(np.uint8); m=cv2.erode(m,np.ones((3,3)))
            dt=cv2.distanceTransform(m,cv2.DIST_L2,3)
            if m.sum()<250 or np.quantile(dt[m>0],.7)<6: continue
            k_=dt>=np.quantile(dt[m>0],.7); P_=lab(p) if False else cv2.cvtColor(cv2.GaussianBlur(p,(0,0),1.2).astype(np.float32)/255,cv2.COLOR_BGR2LAB); med=np.median(P_[k_],0); de=np.linalg.norm(med-cv2.cvtColor(c0.reshape(1,1,3)/255,cv2.COLOR_BGR2LAB)[0,0]); bgr=cv2.cvtColor(np.float32(med).reshape(1,1,3),cv2.COLOR_LAB2BGR)[0,0]*255; real[j]="#%02x%02x%02x"%tuple(int(round(float(np.clip(z,0,255)))) for z in bgr[::-1]); print(f"      ink {j} {h_} photo {real[j]} dE {de:.1f}") if de>5 else None
        R=json.load(open("tmp/trace/real.json")) if __import__("os").path.exists("tmp/trace/real.json") else {}; R.setdefault(i,{}).update({str(k):v_ for k,v_ in real.items() if np.linalg.norm(1)>0}); json.dump(R,open("tmp/trace/real.json","w"))
    c=np.hstack([p,np.full((640,6,3),90,np.uint8),w]); cv2.putText(c,i,(10,34),0,1.1,(0,0,0),6); cv2.putText(c,i,(10,34),0,1.1,(255,255,255),2); r.append(cv2.copyMakeBorder(cv2.resize(c,None,fx=.7,fy=.7,interpolation=cv2.INTER_AREA),5,5,5,5,cv2.BORDER_CONSTANT,value=(90,90,90)))
while len(r)%3: r.append(np.full_like(r[0],90))
cv2.imwrite(sys.argv[1],np.vstack([np.hstack(r[k:k+3]) for k in range(0,len(r),3)]),[1,90])
json.dump(where,open("tmp/trace/where.json","w"))   # where each photo lies on the print, for photos.py
