# Compares the prints of the tool with a folder of earlier prints, so that a change to the cuts shows. Use: same.py tmp/before/tool
import sys,glob,os,cv2,numpy as np
bad=0
for f in sorted(glob.glob(f"{sys.argv[1]}/*-tool.png")):
    n=os.path.basename(f); a,b=cv2.imread(f),cv2.imread(f"tmp/trace/{n}"); d=np.abs(a.astype(np.int16)-b).max(2); big=cv2.erode(np.uint8(d>40),np.ones((3,3))); bad+=big.sum()>0
    print(f"{n[:-9]:10} edge pixels {100*(d>40).mean():.3f}%  thick {int(big.sum())}",*[(int(x),int(y)) for y,x in np.argwhere(big)[:300:120]])
print(bad,"differ")
