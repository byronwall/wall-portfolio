# Saves the photo of each paper that may be shown, and where it lies on the print, for the view that sets them side by side. Run print.mjs and parity.py first.
# Only work with a proven date goes in. The Curwen papers are pages of the specimen book dated 1928, whose title page is in the thread, and the Vienna papers are pages of Die Flaeche I, 1903. Both are in the public domain in the US.
# Left out: shells (a photo of a sketch in a book of 1987), urns (a sample in the same book) and coral (nothing in the photo dates it).
import json,cv2,os,sys; sys.path.insert(0,"tools/trace"); from cfg import C
OUT={"shells","urns","coral"}; where=json.load(open("tmp/trace/where.json")); across=json.load(open("tmp/trace/across.json")); os.makedirs("public/photos",exist_ok=True); rows=[]
for i in C:
    if i in OUT: continue
    w=json.load(open(f"tmp/trace/{i}.json"))["w"]; z,x,y=where[i]; k=1900/(across[i]*w)   # the size of the print that parity.py looked at, 1900 wide
    cv2.imwrite(f"public/photos/{i}.webp",cv2.imread(f"tmp/trace/{i}-photo.png"),[cv2.IMWRITE_WEBP_QUALITY,82]); rows.append(f"  {i}: {{ across: {640/(k*z*w):.4f}, at: [{((x+320)/z-950)/k:.1f}, {((y+320)/z-950)/k:.1f}] }},")
open("src/plates/photos.ts","w").write("// Written by tools/trace/photos.py. How many blocks cross each photo, and the place in the block at its middle.\nexport const PHOTOS: Record<string, { across: number; at: [number, number] }> = {\n"+"\n".join(rows)+"\n};\n"); print(len(rows),"photos",sum(os.path.getsize(f"public/photos/{f}") for f in os.listdir("public/photos"))//1000,"kB")
