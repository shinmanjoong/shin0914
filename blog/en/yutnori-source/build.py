import math
NP='npm/'
CSS='''@import url(npm/fontsource-noto-serif-kr-6.0.2/package/900.css);
@font-face{font-family:PF;src:url(npm/fontsource-variable-playfair-display-6.0.2/package/files/playfair-display-latin-wght-normal.woff2);font-weight:400 900}
@font-face{font-family:RB;src:url(npm/fontsource-variable-roboto-6.0.1/package/files/roboto-latin-wght-normal.woff2);font-weight:100 900}
*{box-sizing:border-box;margin:0;padding:0}:root{--ink:#1f1b16;--sub:#5b5347;--red:#b5352b;--blue:#23527c;--gold:#d8981f;--green:#2f6b4f;--cream:#f6efe2}
body{font-family:RB,sans-serif;color:var(--ink);-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1,h2,h3{font-family:PF,serif;font-weight:850;letter-spacing:-.01em}.ko{font-family:"Noto Serif KR",serif;font-weight:900}
.bar{display:flex;height:.07in;width:1.1in}.bar i{flex:1}svg{display:block}'''
BAR='<div class=bar><i style="background:#23527c"></i><i style="background:#b5352b"></i><i style="background:#d8981f"></i><i style="background:#fff"></i><i style="background:#1f1b16"></i></div>'
def stick(x,y,L=120,W=24,flat=True,rot=0,dot=False):
    f='#f3dcae' if flat else '#9a5b2c'; g=f'<g transform="translate({x} {y}) rotate({rot})"><rect x="{-W/2}" y="{-L/2}" width="{W}" height="{L}" rx="{W*.42}" fill="{f}" stroke="#4a2c14" stroke-width="2.5"/>'
    if not flat:
        for k in(-.26,0,.26):
            a=W*.24; c=k*L; g+=f'<path d="M{-a} {c-a}L{a} {c+a}M{a} {c-a}L{-a} {c+a}" stroke="#f6e3c3" stroke-width="3" stroke-linecap="round"/>'
    if dot: g+=f'<circle r="{W*.2}" fill="#b5352b"/>'
    return g+'</g>'
def svg(b,vb='0 0 240 170'): return f'<svg viewBox="{vb}" xmlns="http://www.w3.org/2000/svg">{b}</svg>'
I={}
I['yut']=svg(stick(62,90,128,27,True,-24)+stick(103,84,128,27,False,-7)+stick(145,88,128,27,True,11)+stick(184,90,128,27,False,27))
fr=''.join(f'<path d="M120 128Q{120+dx*.35} 75 {120+dx} {28+abs(dx)*.34}" stroke="{c}" stroke-width="11" fill="none" stroke-linecap="round"/>' for dx,c in((-68,'#23527c'),(68,'#23527c'),(-46,'#d8981f'),(46,'#d8981f'),(-23,'#b5352b'),(23,'#b5352b'),(0,'#fff')))
I['jegi']=svg(fr+'<ellipse cx="120" cy="138" rx="34" ry="15" fill="#c9a24a" stroke="#4a2c14" stroke-width="3"/><rect x="113" y="132" width="14" height="10" fill="#4a2c14"/>')
def arrow(x1,y1,x2,y2,c):
    dx,dy=x1-x2,y1-y2;n=math.hypot(dx,dy);ux,uy=dx/n,dy/n;px,py=-uy,ux;q=''
    for t in(0,10,20): q+=f'<path d="M{x1-ux*t} {y1-uy*t}l{px*9+ux*9} {py*9+uy*9}M{x1-ux*t} {y1-uy*t}l{-px*9+ux*9} {-py*9+uy*9}" stroke="{c}" stroke-width="4" stroke-linecap="round"/>'
    return f'<path d="M{x1} {y1}L{x2} {y2}" stroke="#6b4423" stroke-width="5" stroke-linecap="round"/>'+q
I['tuho']=svg(arrow(88,18,112,90,'#b5352b')+arrow(122,12,120,90,'#fff')+arrow(158,20,128,90,'#d8981f')+arrow(206,40,172,112,'#b5352b')+'<path d="M103 72H137V92Q168 104 168 132Q168 160 140 162H100Q72 160 72 132Q72 104 103 92Z" fill="#23527c" stroke="#13324d" stroke-width="3"/><path d="M100 72H140" stroke="#13324d" stroke-width="9" stroke-linecap="round"/><path d="M76 122H164M77 142H163" stroke="#f6efe2" stroke-width="3.5"/>')
def stone(x,y,c,r=17): 
    p=' '.join(f'{x+r*math.cos(a*math.pi/3+.3):.1f},{y+r*.9*math.sin(a*math.pi/3+.3):.1f}' for a in range(6)); return f'<polygon points="{p}" fill="{c}" stroke="#1f1b16" stroke-width="3" stroke-linejoin="round"/><circle cx="{x-4}" cy="{y-5}" r="3.5" fill="#fff" opacity=".75"/>'
I['gonggi']=svg('<path d="M58 118Q118 -18 176 104" fill="none" stroke="#1f1b16" stroke-width="3" stroke-dasharray="2 10" stroke-linecap="round"/>'+stone(117,36,'#b5352b',20)+stone(58,140,'#d8981f')+stone(101,146,'#2f6b4f')+stone(143,140,'#23527c')+stone(186,136,'#e9dcc2'))
def ttakji(x,y,s,a,b,rot):
    h=s/2; return f'<g transform="translate({x} {y}) rotate({rot})" stroke="#1f1b16" stroke-width="3" stroke-linejoin="round"><path d="M{-h} {-h}H{h}L0 0Z" fill="{a}"/><path d="M{h} {-h}V{h}L0 0Z" fill="{b}"/><path d="M{h} {h}H{-h}L0 0Z" fill="{a}"/><path d="M{-h} {h}V{-h}L0 0Z" fill="{b}"/></g>'
I['ttakji']=svg(ttakji(90,112,86,'#23527c','#8fb0cc',-9)+ttakji(160,66,84,'#b5352b','#eab4a4',20)+'<path d="M40 52l-14-12M58 38l-6-18M196 128l16 10M178 142l8 16" stroke="#1f1b16" stroke-width="4" stroke-linecap="round"/>')
I['paengi']=svg('<path d="M66 74L112 160L158 74Z" fill="#c98b4b" stroke="#4a2c14" stroke-width="3" stroke-linejoin="round"/><ellipse cx="112" cy="70" rx="58" ry="23" fill="#b5352b" stroke="#4a2c14" stroke-width="3"/><ellipse cx="112" cy="69" rx="40" ry="15" fill="#d8981f"/><ellipse cx="112" cy="68" rx="22" ry="8" fill="#23527c"/><circle cx="112" cy="68" r="3.5" fill="#fff"/><path d="M52 150Q40 156 30 150M172 150Q186 158 198 150" stroke="#1f1b16" stroke-width="3" fill="none" stroke-linecap="round"/><path d="M214 26L192 92" stroke="#6b4423" stroke-width="7" stroke-linecap="round"/><path d="M214 26Q176 10 168 44T150 96" stroke="#f6efe2" stroke-width="4" fill="none" stroke-linecap="round"/>')
G=[('yut','Yutnori','윷놀이','yoon-no-ree','Throw four wooden sticks and race your four pieces home. Catch a rival and send them back to the start.','2+ players or teams','Use craft sticks and our free printable board.','#2f6b4f'),
('jegi','Jegichagi','제기차기','jeh-ghee-cha-ghee','Kick the jegi with the inside of your foot and keep it off the ground. Most kicks in a row wins.','1+ players','Wrap a coin in tissue and fringe the ends.','#8a9a3b'),
('tuho','Tuho','투호','too-ho','Stand a few steps back and toss arrows into a tall jar. Most arrows in the jar wins.','2+ players','Toss chopsticks into a tall container.','#c4684a'),
('gonggi','Gonggi','공기놀이','gong-ghee-no-ree','Toss one stone, grab another, and catch it on the way down. Next rounds: grab 2, then 3, then all 4.','2+ players','Use five pebbles or dice. Not for toddlers.','#6d8fae'),
('ttakji','Ttakji','딱지치기','ttak-jee-chee-ghee','Slam your folded paper tile onto your rival’s. If it flips over, you win the tile.','2+ players','Fold one tile from two sheets of thick paper.','#d8b04a'),
('paengi','Paengi','팽이치기','peng-ee-chee-ghee','Set your top spinning and keep it going. The last top still spinning wins.','2+ players','Any spinning top works on a smooth floor.','#4f7f6c')]
def poster(w,h,out,s):
    cards=''.join(f'<div class=c><div class=p style="background:{col}">{I[k]}</div><div class=t><h2>{n} <span class=ko>{ko}</span></h2><div class=say>{say}</div><p>{d}</p><p class=at><b>At home:</b> {home}</p><div class=pl>{pl}</div></div></div>' for k,n,ko,say,d,pl,home,col in G)
    open(out,'w').write(f'''<!doctype html><html lang=en><meta charset=utf-8><title>6 Korean Games to Play on Seollal</title><style>{CSS}
@page{{size:{w}in {h}in;margin:0}}body{{width:{w}in;height:{h}in;background:var(--cream);padding:.42in .45in .34in;display:flex;flex-direction:column;overflow:hidden}}
.top{{display:flex;justify-content:space-between;align-items:flex-start}}.b{{font-family:PF;font-weight:850;font-size:{15*s}pt}}.date{{font-size:{9.5*s}pt;text-align:right;color:var(--sub);line-height:1.35}}.date b{{color:var(--ink)}}
h1{{font-size:{40*s}pt;line-height:1;margin:{.16*s}in 0 {.07*s}in}}h1 em{{font-style:normal;color:var(--red)}}.lead{{font-size:{12.5*s}pt;color:var(--sub);margin-bottom:{.17*s}in}}
.g{{flex:1;display:grid;grid-template-columns:1fr 1fr;grid-template-rows:repeat(3,1fr);gap:.15in;min-height:0}}.c{{background:#fffdf8;border-radius:.13in;overflow:hidden;display:flex;flex-direction:column;min-height:0}}
.p{{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;padding:.06in}}.p svg{{height:100%;max-width:100%}}.t{{padding:.1in .15in .12in;position:relative}}
h2{{font-size:{16.5*s}pt;line-height:1.15}}h2 .ko{{font-size:{12.5*s}pt;color:var(--red);margin-left:.04in}}.say{{font-size:{8.5*s}pt;color:var(--sub);margin:.01in 0 .05in}}.t p{{font-size:{9.6*s}pt;line-height:1.34}}.t .at{{margin-top:.045in;color:#3d372e}}.pl{{position:absolute;right:.15in;top:.34in;font-size:{8.5*s}pt;color:var(--sub);font-weight:600}}
.f{{display:flex;justify-content:space-between;align-items:center;margin-top:{.15*s}in;font-size:{10*s}pt}}.f b{{color:var(--green)}}</style><body>
<div class=top><div><div class=b>Korea Plus</div>{BAR}</div><div class=date><b>Seollal, Korean Lunar New Year</b><br>Sunday, February 7, 2027</div></div>
<h1>6 Korean Games<br>to Play on <em>Seollal</em></h1><div class=lead>Easy classics for the whole family, with things you already have at home.</div><div class=g>{cards}</div>
<div class=f><span>House rule: the losing team does the dishes.</span><b>thekoreaplus.blogspot.com</b></div></body></html>''')
poster(8.5,11,'poster.html',1); poster(10,15,'pin.html',1.27)

# ---------- yutnori kit
def row(n): return svg(''.join(stick(18+i*30,40,66,20,i<n) for i in range(4)),'0 0 126 80')
T=[('Do','도',1,'1',''),('Gae','개',2,'2',''),('Geol','걸',3,'3',''),('Yut','윷',4,'4','Throw again'),('Mo','모',0,'5','Throw again')]
th=''.join(f'<div class=th>{row(k)}<h3>{n} <span class=ko>{ko}</span></h3><div class=up>{"no" if k==0 else k} flat side{"" if k==1 else "s"} up</div><div class=mv>Move {m}</div><div class=ag>{a or "&nbsp;"}</div></div>' for n,ko,k,m,a in T)
# board geometry (inches)
L,c0=6.5,0.5; P=lambda i,j:(c0+L*i,c0+L*j)
st=[]
for i in range(5): st.append((c0+L,c0+L-L*i/5))
for i in range(5): st.append((c0+L-L*i/5,c0))
for i in range(5): st.append((c0,c0+L*i/5))
for i in range(5): st.append((c0+L*i/5,c0+L))
cen=(c0+L/2,c0+L/2); inner=[]
for cx,cy in(P(1,0),P(0,0),P(0,1),P(1,1)):
    for t in(1/3,2/3): inner.append((cx+(cen[0]-cx)*t,cy+(cen[1]-cy)*t))
assert len(st)+len(inner)+1==29
b=f'<rect x="{c0}" y="{c0}" width="{L}" height="{L}" fill="none" stroke="#1f1b16" stroke-width=".035"/><path d="M{c0} {c0}L{c0+L} {c0+L}M{c0+L} {c0}L{c0} {c0+L}" stroke="#1f1b16" stroke-width=".035"/>'
def ar(x,y,a,c='#1f1b16',z=.13): return f'<path transform="translate({x} {y}) rotate({a})" d="M{-z} {-z*.8}L{z} 0L{-z} {z*.8}Z" fill="{c}"/>'
mid=lambda p,q:((p[0]+q[0])/2,(p[1]+q[1])/2)
for i in range(20):
    x,y=mid(st[i],st[(i+1)%20]); b+=ar(x,y,(-90,180,90,0)[i//5])
D='#b5352b'
for k,(a,ang) in enumerate(((P(1,0),135),(P(0,0),45))):
    for t in(1/6,1/2,5/6): b+=ar(a[0]+(cen[0]-a[0])*t,a[1]+(cen[1]-a[1])*t,ang,D)
for t in(1/6,1/2,5/6):
    b+=ar(cen[0]+(P(1,1)[0]-cen[0])*t,cen[1]+(P(1,1)[1]-cen[1])*t,45,D); b+=ar(cen[0]+(P(0,1)[0]-cen[0])*t,cen[1]+(P(0,1)[1]-cen[1])*t,135,D)
corner={0,5,10,15}
for i,(x,y) in enumerate(st):
    if i in corner: continue
    b+=f'<circle cx="{x}" cy="{y}" r=".36" fill="#fff" stroke="#1f1b16" stroke-width=".035"/>'
for x,y in inner: b+=f'<circle cx="{x}" cy="{y}" r=".36" fill="#fff" stroke="#b5352b" stroke-width=".035"/>'
def big(p,col,l1,l2=''):
    x,y=p; s=f'<circle cx="{x}" cy="{y}" r=".48" fill="{col}" stroke="#1f1b16" stroke-width=".035"/><circle cx="{x}" cy="{y}" r=".405" fill="none" stroke="#fff" stroke-width=".02"/>'
    dy=-.03 if l2 else .05
    return s+f'<text x="{x}" y="{y+dy}" text-anchor="middle" font-family="RB" font-weight="800" font-size="{.118 if len(l1)>6 else .16}" fill="#fff">{l1}</text>'+(f'<text x="{x}" y="{y+.15}" text-anchor="middle" font-family="RB" font-weight="800" font-size=".145" fill="#fff">{l2}</text>' if l2 else '')
b+=big(st[0],'#2f6b4f','START')+big(st[5],'#b5352b','SHORTCUT')+big(st[10],'#b5352b','SHORTCUT')+big(st[15],'#23527c','')+big(cen,'#b5352b','SHORTCUT')
board=f'<svg viewBox="0 0 7.5 7.5" style="width:7.5in;height:7.5in">{b}</svg>'
# tokens
sym={'sun':('#b5352b','<circle r="15" fill="#fff"/>'+''.join(f'<path transform="rotate({a})" d="M0 -20V-28" stroke="#fff" stroke-width="5" stroke-linecap="round"/>' for a in range(0,360,45))),
'moon':('#23527c','<path d="M8 -25A26 26 0 1 0 25 10A21 21 0 0 1 8 -25Z" fill="#fff"/>'),
'mountain':('#2f6b4f','<path d="M-29 20L-9 -14L2 4L11 -8L29 20Z" fill="#fff"/>'),
'flower':('#d8981f',''.join(f'<ellipse transform="rotate({a})" cx="0" cy="-15" rx="9" ry="13" fill="#fff"/>' for a in range(0,360,72))+'<circle r="6.5" fill="#1f1b16"/>')}
tok=''.join(f'<div class=tr><span>{n.title()}</span>'+''.join(f'<svg viewBox="-50 -50 100 100"><circle r="48" fill="none" stroke="#999" stroke-width="1.2" stroke-dasharray="4 3"/><circle r="43" fill="{c}"/>{g}</svg>' for _ in range(4))+'</div>' for n,(c,g) in sym.items())
strip='<svg viewBox="0 0 420 34.65" preserveAspectRatio="none" class=st><rect x="1" y="1" width="418" height="34" fill="#9a5b2c" stroke="#999" stroke-dasharray="5 4"/>'+''.join(f'<path d="M{x-9} 9L{x+9} 27M{x+9} 9L{x-9} 27" stroke="#fff" stroke-width="4" stroke-linecap="round"/>' for x in(105,210,315))+'</svg>'
HD=lambda t,n:f'<header><div><div class=b>Korea Plus</div>{BAR}</div><div class=pg>{t}</div></header>'
FT=lambda n:f'<footer><span>Free for home and classroom use. Please don’t resell.</span><span>thekoreaplus.blogspot.com · {n} of 3</span></footer>'
open('kit.html','w').write(f'''<!doctype html><html lang=en><meta charset=utf-8><title>Yutnori: Printable Korean Board Game</title><style>{CSS}
@page{{size:8.5in 11in;margin:0}}section{{width:8.5in;height:11in;padding:.5in .5in .45in;display:flex;flex-direction:column;page-break-after:always;overflow:hidden;background:#fff}}section:last-child{{page-break-after:auto}}
header{{display:flex;justify-content:space-between;align-items:flex-start}}.bar i:nth-child(4){{box-shadow:inset 0 0 0 .5pt #999}}.b{{font-family:PF;font-weight:850;font-size:14pt}}.pg{{font-size:10pt;color:var(--sub)}}footer{{margin-top:auto;display:flex;justify-content:space-between;font-size:8.5pt;color:var(--sub);padding-top:.1in}}
h1{{font-size:36pt;line-height:1.05;margin:.16in 0 .04in}}h1 .ko{{font-size:25pt;color:var(--red)}}.lead{{font-size:12.5pt;line-height:1.4;color:var(--sub);margin-bottom:.16in}}h2{{font-size:19pt;margin-bottom:.09in}}p,li{{font-size:12pt;line-height:1.4}}
.ths{{display:grid;grid-template-columns:repeat(5,1fr);gap:.1in;margin-bottom:.27in}}.th{{border:1.2pt solid #cfc5b2;border-radius:.1in;padding:.12in .04in .12in;text-align:center}}.th svg{{height:.84in;margin:0 auto .03in}}.th h3{{font-size:14pt;line-height:1.2}}.th .ko{{font-size:12pt;color:var(--red)}}.up{{font-size:9pt;color:var(--sub)}}.mv{{font-weight:800;font-size:12pt;margin-top:.03in}}.ag{{font-size:9.5pt;font-weight:700;color:var(--green)}}
.two{{display:grid;grid-template-columns:1fr 1fr;gap:.34in}}ol,ul{{padding-left:.22in}}li{{margin-bottom:.075in}}.opt{{margin-top:.13in;border-top:1.2pt solid #cfc5b2;padding-top:.1in}}
.bd{{margin:.42in auto .2in}}.key{{font-size:11.5pt;text-align:center;line-height:1.5}}.rd{{color:var(--red);font-weight:700}}
.tr{{display:flex;align-items:center;gap:.34in;margin-bottom:.2in}}.tr span{{width:1.3in;font-weight:700;font-size:11pt}}.tr svg{{width:.74in;height:.74in}}.st{{width:4in;height:.33in;margin-bottom:.12in}}.cut{{display:grid;grid-template-columns:4.25in 1fr;gap:.3in;margin-top:.04in}}</style><body>
<section>{HD('How to play',1)}<h1>Yutnori <span class=ko>윷놀이</span></h1><p class=lead>Korea’s favorite Lunar New Year board game. Throw four sticks, race four pieces around the board, and send your rivals back to the start. For 2 to 4 players or teams.</p>
<h2>Read your throw</h2><div class=ths>{th}</div>
<div class=two><div><h2>Play</h2><ol><li>Each team takes four matching pieces. Everyone starts off the board.</li><li>Throw all four sticks at once. Count the flat sides facing up.</li><li>Put a new piece on the board or move one you already have. Start from <b>START</b> and follow the arrows.</li><li>Threw Yut or Mo? Throw again, then use your throws one at a time on any of your pieces.</li><li>A piece is home once it moves <b>past</b> START. You don’t need an exact number. If it stops right on START, it isn’t home yet: any forward move finishes it.</li><li>First team to bring all four pieces home wins.</li></ol></div>
<div><h2>Make it fun</h2><ul><li><b>Catch:</b> Land on a rival’s piece and it goes back off the board. You throw again.</li><li><b>Stack:</b> Land on your own piece and the two travel together. If they get caught, both go back.</li><li><b>Shortcut:</b> Stop exactly on a SHORTCUT circle and take the diagonal path on your next move. Just passing over doesn’t count.</li></ul>
<div class=opt><h2>Optional: Back-do <span class=ko style="font-size:12pt;color:var(--red)">빽도</span></h2><p>Mark a dot on the flat side of one stick. If that is the only flat side up, move one piece <b>back</b> one space, the way it came. You can catch a rival this way. No pieces on the board? Skip the move. From the first space, you back up onto START, and your next forward move takes that piece home.</p></div></div></div>
<p style="margin-top:.15in;color:var(--sub);font-size:11pt">House rules vary, so agree first. For example: does catching with a Yut or Mo give one extra throw or two?</p>{FT(1)}</section>
<section>{HD('Game board',2)}<div class=bd>{board}</div><div class=key><b>Outside arrows:</b> the long way around. <b>Diagonal arrows:</b> shortcuts.<br>Stop exactly on a SHORTCUT circle to use one.<br>Passing over the center? Keep going straight. Stopping on it? Turn toward START on your next move.<br>Home is one step past START. You don’t need an exact number.</div>{FT(2)}</section>
<section>{HD('Cut-out pieces',3)}<h1 style="font-size:28pt">Cut, glue and play</h1><p class=lead style="margin-bottom:.14in">Print this page on thick paper if you can. An adult should help young children with scissors. Keep small pieces and coins away from toddlers.</p>
<h2>Game pieces: four per team</h2>{tok}
<h2 style="margin-top:.2in">Yut sticks</h2><div class=cut><div>{strip*4}</div><div><p>Glue each strip onto one side of a standard craft stick (4.5 x 3/8 inch). That is the <b>round</b> side. Leave the other side plain: that is the <b>flat</b> side. No glue? Draw three X marks on one side.</p></div></div>
<p style="margin-top:.03in"><b>No craft sticks?</b> Toss four coins. Heads counts as a flat side.</p>{FT(3)}</section></body></html>''')
