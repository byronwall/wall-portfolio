# a swatch with little more than one repeat on it: morph the block into the start of its own next repeat, so nothing is cut
import cv2,numpy as np,sys; sys.path.insert(0,"tmp/trace"); from peaks import flat
id,a,b,o,pu,pv="flames",np.float64((109,-24)),np.float64((-2,258)),np.float64((8,42)),.38,.26
im=cv2.cvtColor(flat(id)[0]/255,cv2.COLOR_BGR2LAB); im+=np.median(im,(0,1))*.5-cv2.GaussianBlur(im,(0,0),90)*.5; K=640/np.hypot(*b); nu,nv=int(round(np.hypot(*a)*K)),640
U,V=np.meshgrid((np.arange(int(nu*(1+pu)))+.5)/nu,(np.arange(int(nv*(1+pv)))+.5)/nv); p=(o+U[...,None]*a+V[...,None]*b).astype(np.float32)
print("inside",p[...,0].min(),p[...,0].max(),p[...,1].min(),p[...,1].max(),im.shape); E=cv2.remap(im,p[...,0],p[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
g=lambda q:np.clip(q@np.float32([1.6,.8,.8])+20,0,255).astype(np.uint8)
def close(E,n):   # along the rows (down); n is one repeat
    k=len(E)-n; A,B=E[n:].copy(),E[:k].copy(); D=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); s=.03*n
    f=cv2.GaussianBlur(D.calc(g(A),g(B),None),(0,0),s); h=cv2.GaussianBlur(D.calc(g(B),g(A),None),(0,0),s); print("moved up to",round(float(np.percentile(np.hypot(*f.transpose(2,0,1)),98)),1),"px of",n)
    x,y=np.meshgrid(np.arange(E.shape[1],dtype=np.float32),np.arange(k,dtype=np.float32)); t=((np.arange(k)+.5)/k)[:,None].astype(np.float32); t=t*t*(3-2*t)
    w=lambda q,f,c:cv2.remap(q,x+f[...,0]*c,y+f[...,1]*c,cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    c=np.clip((t-.5)/.3+.5,0,1)[...,None]; R=E[:n].copy(); R[:k]=w(A,h,t)*(1-c)+w(B,f,1-t)*c; return R
R=close(E,nv); T=close(np.concatenate([R[-160:],R,R[:160]]).transpose(1,0,2).copy(),nu).transpose(1,0,2)[160:-160].astype(np.float32)   # wrapped, so the first join stays closed
from avg import miss; print("join",round(float(miss(T)),2)); z=dict(np.load(f"tmp/trace/{id}.npz")); fit=np.zeros((3,2)); fit[0]=o+a/2+b/2; fit[1]=b; fit[2]=a
rgb=np.clip(cv2.cvtColor(T,cv2.COLOR_LAB2BGR)*255,0,255); z.update(tile=rgb,fit=fit,d=1,a=a,b=b); np.savez(f"tmp/trace/{id}.npz",**z); cv2.imwrite(f"tmp/trace/{id}.png",rgb.astype(np.uint8))
