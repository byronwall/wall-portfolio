# id: photo, corners of the printed area (tl, tr, br, bl), size to flatten it to (0 = as it is)
R=lambda x0,y0,x1,y1:[(x0,y0),(x1,y0),(x1,y1),(x0,y1)]
C={
"garden":("HamqYt5WAAASkwL",R(560,110,1420,1310),0),"urns":("HamqYt4W0AA0JD9",[(82,157),(728,157),(731,878),(86,882)],0),
"coral":("HamqYt8XMAARYuO",R(5,5,995,660),0),"sprigs":("HamqYt4WYAEoOQY",R(690,130,1420,1220),0),
"quilt":("HamqYt4WYAAlMwn",R(660,120,1430,1190),0),"wheels":("HamqYt8W4AAzqfE",R(620,90,1420,1260),0),
"tulips":("HamqYt3WsAE4pdx",[(170,90),(1095,165),(1095,1490),(170,1625)],(900,1400)),"baskets":("HamqYt4WYAEoOQY",R(20,150,520,1200),0),
"mills":("HamqYt4WYAAlMwn",R(20,150,520,1200),0),"squares":("HamqYuDXEAAMAWj",[(268,122),(382,152),(402,1185),(262,1240)],(300,1130)),
"shells":("HamqYt6WgAAPGuw",[(228,508),(448,500),(452,790),(228,800)],0),
"hooks":("HaqFgpFWIAArMLX",R(214,325,510,736),0),"pods":("HaqFgpHXcAAwRy3",R(78,440,284,690),0),"kites":("HaqFgpHXcAAwRy3",R(551,365,724,682),0),
"boats":("HaqFgo7X0AAHeZ_",R(248,128,357,321),0),"heads":("HaqFgpFWIAArMLX",R(213,776,507,1183),0),"scales":("HaqFgpHXcAAwRy3",R(308,545,457,692),0),
"interlock":("HaqFgo7X0AAHeZ_",R(29,130,104,570),0),"roundels":("HaqFgo7X0AAHeZ_",R(121,128,231,321),0),"waves":("HaqFgpFWIAArMLX",R(552,321,731,533),0),
"arrows":("HaqFgpHXcAAwRy3",R(752,364,924,684),0),"silk":("HaqFgo7WMAA9MnQ",R(79,301,275,590),0),"moons":("HaqFgpHXcAAwRy3",R(742,65,800,330),0),
"herring":("HaqFgpHXcAAwRy3",R(318,76,444,190),0),"flames":("HaqFgpFWIAArMLX",R(553,778,727,1190),0),"keys":("HaqFgo7WMAA9MnQ",R(79,610,275,884),0)}
# one repeat, in pixels of the flat photo, and the highest power of the page's curve
B={"garden":((384,0),(191,181),3),"urns":((345,0),(172,343),1),"coral":((125,0),(-1,171),2),"sprigs":((97,0),(0,98),3),"quilt":((96,0),(-1,96),3),"wheels":((134,-23),(52,116),3),"tulips":((159,0),(0,178),3),"baskets":((134,-10),(1,118),3),"mills":((62,0),(0,76),3),"squares":((67,48),(0,204),2),"shells":((76,3),(0,51),2),
"hooks":((91,0),(1,92),1),"pods":((126,0),(63,87),1),"kites":((27,0),(-10,67),1),"boats":((41,11),(10,22),1),"heads":((115,0),(29,148),1),"scales":((62,0),(0,41),1),"interlock":((31,8),(0,39),1),"roundels":((59,0),(0,59),1),"waves":((30,0),(0,212),1),"arrows":((68,0),(0,139),1),"silk":((44,0),(0,44),1),"moons":((44,0),(0,32),1),"herring":((23,0),(0,46),1),"flames":((174,0),(0,260),1),"keys":((44,0),(0,88),1)}
C["waves"]=("HaqFgpFWIAArMLX",R(552,321,731,523),0); C["moons"]=("HaqFgpHXcAAwRy3",R(744,70,804,330),0); C["herring"]=("HaqFgpHXcAAwRy3",R(346,78,446,190),0); C["flames"]=("HaqFgpFWIAArMLX",R(556,781,724,1187),0); C["mills"]=("HamqYt4WYAAlMwn",R(100,220,480,1100),0)
B.update({"mills":((58,8),(0,152),3),"herring":((23,0),(0,47),1),"arrows":((126.5,-4.5),(0,278),1),"kites":((27,0),(-38,270),1),"waves":((30,0),(11,118),1),"moons":((45,0),(0,32),1),"flames":((160,0),(-3,260),1)})
# rows of repeats to use (0 = only the middle one), columns to use, and the middle of the first cell
ONLY={"arrows":(0,0),"kites":(0,9),"waves":(0,9),"flames":(0,0)}; MID={"waves":(90,143)}
FLOW={"garden":.09,"sprigs":.06,"mills":.07,"baskets":.07,"shells":.07,"tulips":.05,"squares":.05,"quilt":.05,"wheels":.04,"hooks":.05,"coral":.03}
B["herring"]=((23,0),(0,94),1); FLOW.update({"urns":.02,"mills":.05}); STIFF={"mills":3}
BEST={"wheels","baskets","sprigs","coral","garden","flames"}
C["squares"]=(C["squares"][0],C["squares"][1],(228,1130)); B["squares"]=((51,49),(0,202),2); B["flames"]=((109,-24),(-3,260),1); FLOW.update({"flames":.03,"arrows":0}); del FLOW["arrows"]; ONLY.pop("flames"); ONLY.pop("waves"); B["waves"]=((30,0),(11,121),1)
# Insel-Buecherei covers from @0xlenore's photos. The corners square the cover up, so the repeat is the same size all over it.
# Her photos are in Display P3: turn them into sRGB before they go to tmp/orig, or the inks come out dull.
# PAGE: the clean paper. HOLE: what lies on it (a label, a hand, writing in pen). Both in pixels of the flat photo.
PAGE={}; HOLE={}
C["hearts"]=("Ha3CLdDXIAAIJ4S",[(399.4, 399.4), (1179.1, 435.7), (1196.0, 1847.4), (383.8, 1838.3)],(865, 1560)); PAGE["hearts"]=[(-30, -5), (877, -24), (866, 1566), (-21, 1548)]; HOLE["hearts"]=[[(75, 235), (675, 227), (673, 659), (77, 661)], [(-112, 1016), (74, 1017), (75, 1390), (-109, 1387)]]
C["spirals"]=("Ha3CLdFWkAA7_Sc",[(845.7, 671.9), (1409.8, 583.9), (1662.1, 1682.3), (880.7, 1702.2)],(769, 1241)); PAGE["spirals"]=[(-14, -9), (771, 10), (771, 646), (647, 1238), (-14, 1255)]; HOLE["spirals"]=[[(82, 182), (610, 191), (610, 524), (82, 522)], [(-49, 517), (751, 520), (751, 746), (-49, 750)]]
C["ikat"]=("Ha3CLdDWEAAYVK8",[(381.3, 462.9), (1257.8, 434.0), (1293.1, 1947.5), (358.4, 1895.5)],(930, 1565)); PAGE["ikat"]=[(-12, -12), (939, -15), (923, 1554), (4, 1550)]; HOLE["ikat"]=[[(152, 236), (734, 235), (731, 662), (155, 662)]]
C["cane"]=("Ha3CLdBWEAAxZN-",[(76.7, 1346.3), (473.9, 1228.4), (551.2, 1871.5), (64.5, 2044.0)],(570, 856)); PAGE["cane"]=[(-37, -46), (581, -2), (571, 375), (539, 631), (428, 674), (344, 937), (-12, 846)]; HOLE["cane"]=[[(61, 114), (466, 134), (462, 411), (66, 406)]]
C["hatch"]=("Ha3CLdBWEAAxZN-",[(582.2, 1185.8), (1004.7, 1182.4), (1100.8, 1829.3), (535.7, 1825.8)],(721, 987)); PAGE["hatch"]=[(20,300),(150,345),(600,300),(600,255),(690,259),(712,760),(600,760),(470,715),(321,700),(232,668),(150,715),(31,720)]; HOLE["hatch"]=[[(141, 15), (583, 167), (590, 333), (155, 333)], [(527, 147), (704, 208), (706, 246), (529, 195)]]
B.update({"hearts":((405,0),(204,200),3),"spirals":((111,-58),(2,159),3),"ikat":((681,0),(0,709),2),"cane":((114,7),(59,46),3),"hatch":((147,-59),(102,125),3)})
MID.update({"hearts":(440,1130),"spirals":(390,1000),"ikat":(465,1110),"cane":(250,560),"hatch":(330,500)}); FLOW.update({"hearts":.03,"spirals":.06,"cane":.04,"hatch":.05}); BEST|={"spirals","hatch"}
EVEN={"ikat":("#d9d0c9","#4b7a70")}; FUSE={"hearts":2,"spirals":3,"ikat":2,"cane":3,"hatch":3}   # paper and ink of a page with sun on it, and how much fuse.py enlarges each page
ONE={"hatch":(477,442)}   # fuse.py keeps one print of these, the one at this place, not the average
CROP={"hearts":(470,1060,780),"spirals":(400,995,480),"ikat":(465,1112,875),"cane":(200,604,380),"hatch":(420,505,340)}   # a clean square of each page, to set beside the print: its middle and its side
STIFF["hatch"]=2.5
