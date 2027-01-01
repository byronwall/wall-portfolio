import cv2,numpy as np,json,sys; sys.path.insert(0,"tools/trace"); from cfg import C,MID,CROP; from peaks import flat
o={}
for i in sys.argv[1:] or C:
    im,_=flat(i); im=np.clip(im,0,255); H,W=im.shape[:2]; n=np.load(f"tmp/trace/{i}.npz"); a=n["a"]; per=max(np.hypot(*a),np.hypot(*n["b"])); s=min(W-6,H-6,max(per*1.9,60)); f=n["fit"][0]; cx=np.clip(W/2,s/2+3,W-s/2-3); cy=np.clip(H/2,s/2+3,H-s/2-3); cx,cy,s=CROP.get(i,(cx,cy,s))
    q=cv2.warpAffine(im.astype(np.float32),np.float32([[640/s,0,320-cx*640/s],[0,640/s,320-cy*640/s]]),(640,640),flags=cv2.INTER_CUBIC); cv2.imwrite(f"tmp/trace/{i}-photo.png",np.clip(q,0,255).astype(np.uint8)); p=json.load(open(f"tmp/trace/{i}.json")); o[i]=(1900/640*s)/a[0]
json.dump(o,open("tmp/trace/across.json","w"))
