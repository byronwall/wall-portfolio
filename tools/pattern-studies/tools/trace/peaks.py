import cv2,numpy as np,json,sys; sys.path.insert(0,"tools/trace"); from cfg import C
P={p["id"]:p for p in json.load(open("tools/trace/plates.json"))}
def flat(id):
    n,q,s=C[id]; im=cv2.imread(f"tmp/orig/{n}.jpg").astype(np.float32); q=np.float32(q)
    if not s: s=(int(q[:,0].max()-q[:,0].min()),int(q[:,1].max()-q[:,1].min()))
    M=cv2.getPerspectiveTransform(q,np.float32([[0,0],[s[0],0],[s[0],s[1]],[0,s[1]]])); return cv2.warpPerspective(im,M,s,flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE),M
if __name__=="__main__":
  for id in C:
    im,_=flat(id); lab=cv2.cvtColor(im/255,cv2.COLOR_BGR2LAB); lab-=cv2.GaussianBlur(lab,(0,0),max(im.shape[:2])/8); H,W=lab.shape[:2]
    F=np.fft.fft2(lab,(2*H,2*W),axes=(0,1)); num=np.fft.ifft2((abs(F)**2).sum(2)).real; m=np.fft.fft2(np.ones((H,W)),(2*H,2*W)); E=np.fft.fft2((lab**2).sum(2),(2*H,2*W))
    e=np.fft.ifft2(E*m.conj()).real; e2=np.fft.ifft2(m*E.conj()).real; ac=np.fft.fftshift(num/np.sqrt(np.maximum(e*e2,1)))
    c=ac[H-int(H*.7):H+1,W-int(W*.7):W+int(W*.7)+1]; oy,ox=int(H*.7),int(W*.7); c=cv2.GaussianBlur(c.astype(np.float32),(0,0),.8)
    d=cv2.dilate(c,np.ones((7,7))); ys,xs=np.where((c==d)&(c>.25)); pk=sorted(((float(c[y,x]),int(-(x-ox)),int(-(y-oy))) for y,x in zip(ys,xs) if abs(x-ox)+abs(y-oy)>6),key=lambda t:np.hypot(t[1],t[2])); best=max([p[0] for p in pk] or [0]); good=[p for p in pk if p[0]>.72*best][:9]
    print(id,(W,H),"plate",P[id].get("lat") or [P[id]["w"],0,0,P[id]["h"]],"|",*(f"{p[1]},{p[2]}:{p[0]:.2f}" for p in good))
