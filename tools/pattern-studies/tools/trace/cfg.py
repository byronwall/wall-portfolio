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
