"""시험용 도면(sample-plan.svg)과 정답표(answer-key.md)를 같은 치수로 만든다."""
import math
F=50; OX,OY=300,270          # 1/2" = 1'-0", 도면 1인치 = 100
W,D,H=24,20,8; TE,TI=5.5/12,3.5/12; PX,PY=14,12
o=[]; a=o.append
X=lambda f:round(OX+f*F,2); Y=lambda f:round(OY+f*F,2)
def rect(x,y,w,h,s): a(f'<rect x="{x:.2f}" y="{y:.2f}" width="{w:.2f}" height="{h:.2f}" {s}/>')
def line(x1,y1,x2,y2,s='class="t"'): a(f'<line x1="{x1:.2f}" y1="{y1:.2f}" x2="{x2:.2f}" y2="{y2:.2f}" {s}/>')
def text(x,y,t,size=20,anchor='start',extra=''): a(f'<text x="{x:.2f}" y="{y:.2f}" font-size="{size}" text-anchor="{anchor}" {extra}>{t}</text>')
def ft(v): i=round(v*12); return f"{i//12}'-{i%12}\""
def dimh(y,pts):
    line(X(pts[0]),y,X(pts[-1]),y)
    for p in pts: line(X(p),y-14,X(p),y+14); line(X(p)-8,y+8,X(p)+8,y-8,'class="m"')
    for p,q in zip(pts,pts[1:]): text((X(p)+X(q))/2,y-9,ft(q-p),20,'middle')
def dimv(x,pts):
    line(x,Y(pts[0]),x,Y(pts[-1]))
    for p in pts: line(x-14,Y(p),x+14,Y(p)); line(x-8,Y(p)+8,x+8,Y(p)-8,'class="m"')
    for p,q in zip(pts,pts[1:]):
        m=(Y(p)+Y(q))/2; text(x-9,m,ft(q-p),20,'middle',f'transform="rotate(-90 {x-9:.2f} {m:.2f})"')
def tag(x,y,t): a(f'<circle cx="{x:.2f}" cy="{y:.2f}" r="21" class="m" fill="#fff"/>'); text(x,y+6,t,17,'middle','font-weight="700"')
a('<svg xmlns="http://www.w3.org/2000/svg" xml:space="preserve" viewBox="0 0 2400 1800" font-family="Liberation Sans, Arial, sans-serif" fill="#111"><style>.t{stroke:#111;stroke-width:1.6;fill:none}.m{stroke:#111;stroke-width:3}.k{stroke:#111;stroke-width:5;fill:none}</style>')
rect(0,0,2400,1800,'fill="#fff"'); rect(40,40,2320,1720,'class="k"')
# walls
wall='fill="#444"'
rect(X(0),Y(0),W*F,D*F,wall); rect(X(TE),Y(TE),(W-2*TE)*F,(D-2*TE)*F,'fill="#fff"')
rect(X(PX-TI/2),Y(TE),TI*F,(D-2*TE)*F,'fill="#999" class="t" style="fill:#999"')
rect(X(PX+TI/2),Y(PY-TI/2),(W-TE-PX-TI/2)*F,TI*F,'class="t" style="fill:#999"')
# openings
def win(side,c,w,t):
    if side=='N': x,y,ww,hh=X(c-w/2),Y(0),w*F,TE*F
    if side=='W': x,y,ww,hh=X(0),Y(c-w/2),TE*F,w*F
    if side=='E': x,y,ww,hh=X(W-TE),Y(c-w/2),TE*F,w*F
    rect(x,y,ww,hh,'fill="#fff" class="t" style="fill:#fff"')
    if side=='N': line(x,y+hh/2,x+ww,y+hh/2); tag(x+ww/2,y+hh+34,t)
    else:
        line(x+ww/2,y,x+ww/2,y+hh); tag(x+ww+34 if side=='W' else x-34,y+hh/2,t)
win('N',7,4,'W1'); win('W',10,4,'W1'); win('E',6,4,'W1'); win('E',16,2,'W2')
rect(X(5.5),Y(D-TE)-1,3*F,TE*F+2,'fill="#fff"')
a(f'<path d="M{X(5.5)} {Y(D-TE)} V{Y(D-TE-3)} A{3*F} {3*F} 0 0 1 {X(8.5)} {Y(D-TE)}" class="t"/>'); tag(X(7),Y(D-TE-1),'D1')
for c,w,t in((9.5,32/12,'D2'),(14.5,2.5,'D3')):
    y0=c-w/2; xr=PX+TI/2
    rect(X(PX-TI/2)-1,Y(y0),TI*F+2,w*F,'fill="#fff"')
    a(f'<path d="M{X(xr)} {Y(y0)} H{X(xr+w)} A{w*F:.2f} {w*F:.2f} 0 0 1 {X(xr)} {Y(y0+w)}" class="t"/>'); tag(X(PX)-42,Y(c),t)
# fixtures
rect(X(18.5),Y(17),5*F,2.5*F,'class="t"'); a(f'<rect x="{X(18.7)}" y="{Y(17.2)}" width="{4.6*F}" height="{2.1*F}" rx="40" class="t"/>'); text(X(21),Y(18.4),'TUB',17,'middle')
rect(X(16.2),Y(18.75),1.7*F,.75*F,'class="t"'); a(f'<ellipse cx="{X(17.05)}" cy="{Y(18.1)}" rx="{.6*F}" ry="{.68*F}" class="t"/>'); text(X(17.05),Y(17.15),'WC',17,'middle')
rect(X(19),Y(PY+TI/2),2*F,1.6*F,'class="t"'); a(f'<ellipse cx="{X(20)}" cy="{Y(13)}" rx="32" ry="22" class="t"/>'); text(X(20),Y(14.2),'LAV',17,'middle')
for x,y,n in((6.8,8.2,'LIVING'),(19.6,5,'BEDROOM'),(20.6,15.6,'BATH')):
    text(X(x),Y(y),n,28,'middle','font-weight="700"'); text(X(x),Y(y)+26,"CLG 8'-0\"",18,'middle')
# dims
dimh(OY-120,[0,W]); dimh(OY-60,[0,7,PX,W]); dimh(OY+D*F+60,[0,7,W])
dimv(OX-120,[0,D]); dimv(OX-60,[0,10,D]); dimv(OX+W*F+70,[0,6,PY,16,D])
text(OX,OY+D*F+118,'1',30,'middle','font-weight="700"'); a(f'<circle cx="{OX}" cy="{OY+D*F+108}" r="26" class="t"/>')
text(OX+42,OY+D*F+110,'FLOOR PLAN',26,extra='font-weight="700"'); text(OX+42,OY+D*F+134,"SCALE: 1/2\" = 1'-0\"",18)
nx,ny=1420,1455; a(f'<circle cx="{nx}" cy="{ny}" r="30" class="t"/><path d="M{nx} {ny-30} L{nx-13} {ny+14} L{nx} {ny+4} L{nx+13} {ny+14} Z"/>'); text(nx,ny-38,'N',22,'middle','font-weight="700"')
# slab detail, 1" = 1'-0"
sx,sy=480,1580
a(f'<path d="M{sx} {sy} H{sx+420} V{sy+33.3} H{sx+100} V{sy+100} H{sx} Z" class="m" fill="#ddd"/>')
rect(sx,sy-90,45.8,90,'class="m" fill="#fff"'); line(sx,sy-90,sx+45.8,sy); line(sx+45.8,sy-90,sx,sy); text(sx+62,sy-52,'2x6 STUD WALL (TYPE A)',17)
line(sx-150,sy+33,sx,sy+33); text(sx-150,sy+26,'GRADE',16)
line(sx,sy+122,sx+100,sy+122); line(sx,sy+112,sx,sy+132); line(sx+100,sy+112,sx+100,sy+132); text(sx+50,sy+146,"1'-0\"",18,'middle')
line(sx-30,sy,sx-30,sy+100); line(sx-40,sy,sx-20,sy); line(sx-40,sy+100,sx-20,sy+100); text(sx-40,sy+72,"1'-0\"",18,'end')
line(sx+440,sy,sx+440,sy+33.3); line(sx+430,sy,sx+450,sy); line(sx+430,sy+33.3,sx+450,sy+33.3); text(sx+458,sy+23,'4" CONCRETE SLAB',18)
text(sx+130,sy+70,'THICKENED EDGE, CONTINUOUS AT PERIMETER',17)
text(sx+640,sy+90,'2',30,'middle','font-weight="700"'); a(f'<circle cx="{sx+640}" cy="{sy+80}" r="26" class="t"/>'); text(sx+682,sy+82,'SLAB EDGE',26,extra='font-weight="700"'); text(sx+682,sy+106,"SCALE: 1\" = 1'-0\"",18)
# right column
R=1690; RW=640
def head(y,t): text(R,y,t,24,extra='font-weight="700"'); line(R,y+10,R+RW,y+10,'class="m"')
head(110,'DOOR &amp; WINDOW SCHEDULE')
cols=[0,70,130,300,640]
rows=[('MARK','QTY','SIZE (W x H)','TYPE'),('D1','1',"3'-0\" x 6'-8\"",'EXTERIOR, INSULATED STEEL'),('D2','1',"2'-8\" x 6'-8\"",'INTERIOR, HOLLOW CORE'),('D3','1',"2'-6\" x 6'-8\"",'INTERIOR, HOLLOW CORE'),('W1','3',"4'-0\" x 3'-0\"",'VINYL SLIDER, DOUBLE GLAZED'),('W2','1',"2'-0\" x 2'-0\"",'VINYL AWNING, OBSCURE')]
for i,r in enumerate(rows):
    y=128+i*38; rect(R,y,RW,38,'class="t"')
    for c,t in zip(cols,r): text(R+c+8,y+25,t,17,extra='font-weight="700"' if i==0 else '')
for c in cols[1:4]: line(R+c,128,R+c,128+6*38)
head(420,'WALL TYPES')
def para(y,ls,s=18,g=27):
    for i,l in enumerate(ls): text(R,y+i*g,l,s,extra='font-weight="700"' if l.startswith('TYPE') else '')
rect(R+540,428+14,60,18,wall); rect(R+540,575,60,14,'class="t" style="fill:#999"')
para(458,['TYPE A - EXTERIOR','2x6 SPF STUDS @ 16" O.C., SINGLE BOTTOM PLATE,','DOUBLE TOP PLATE. 7/16" OSB SHEATHING OUTSIDE.','R-21 BATT INSULATION. 1/2" GYPSUM BOARD INSIDE.','TYPE B - INTERIOR PARTITION','2x4 SPF STUDS @ 16" O.C., SINGLE BOTTOM PLATE,','DOUBLE TOP PLATE. 1/2" GYPSUM BOARD BOTH SIDES.'])
head(690,'GENERAL NOTES')
para(728,['1. EXTERIOR DIMENSIONS ARE TO OUTSIDE FACE OF STUD.','2. INTERIOR PARTITIONS ARE DIMENSIONED TO CENTERLINE.','3. ALL WALLS ARE 8\'-0" HIGH. FLAT CEILING THROUGHOUT.','4. CEILINGS: 1/2" GYPSUM BOARD, ALL ROOMS.','5. BATH WALLS AND CEILING: MOISTURE-RESISTANT','    1/2" GYPSUM BOARD.','6. SLAB: 4" THICK, 3,000 PSI, WITH 12" WIDE x 12" DEEP','    THICKENED EDGE AT PERIMETER. SEE DETAIL 2.','7. OPENINGS ARE LOCATED TO CENTERLINE.','    D2: 9\'-6" FROM NORTH FACE. D3: 14\'-6" FROM NORTH FACE.','8. ROOF, SIDING, REINFORCEMENT, ELECTRICAL AND','    MECHANICAL WORK ARE NOT IN THIS SHEET\'S SCOPE.'])
rect(R,1250,RW,470,'class="k"')
text(R+24,1302,'SAMPLE CABIN',38,extra='font-weight="700"'); text(R+24,1336,"24'-0\" x 20'-0\" / ONE STORY / LIGHT WOOD FRAME",19)
line(R,1360,R+RW,1360); text(R+24,1402,'SAMPLE DRAWING',28,extra='font-weight="700" fill="#b00020"'); text(R+24,1434,'NOT FOR CONSTRUCTION OR PERMIT',22,extra='font-weight="700" fill="#b00020"')
line(R,1460,R+RW,1460); text(R+24,1498,'DRAWN BY: MOON &amp; CALM',20); text(R+24,1530,'SHEET SIZE: 24" x 18" (ARCH C)',20); text(R+24,1562,'FICTIONAL BUILDING FOR SOFTWARE TESTING',20)
line(R,1586,R+RW,1586); text(R+24,1624,'SHEET',18); text(R+24,1690,'A-1',62,extra='font-weight="700"'); text(R+200,1680,'FLOOR PLAN, SLAB DETAIL, SCHEDULE',21)
a('</svg>'); open('sample-plan.svg','w').write('\n'.join(o))
# ---- answer key ----
h68=80/12; d1,d2,d3=3*h68,32/12*h68,2.5*h68; w1,w2=12,4
per=2*(W+D); ext=per*H; openE=d1+3*w1+w2
iw,ih=W-2*TE,D-2*TE; lx=PX-TI/2-TE; rx=W-TE-PX-TI/2; by=PY-TI/2-TE; hy=D-TE-PY-TI/2
rooms={'Living':(lx,ih,d1+2*w1+d2+d3),'Bedroom':(rx,by,w1+d2),'Bath':(rx,hy,w2+d3)}
wal={k:2*(x+y)*H-op for k,(x,y,op) in rooms.items()}; ceil={k:x*y for k,(x,y,_) in rooms.items()}
reg=sum(wal[k]+ceil[k] for k in('Living','Bedroom')); mr=wal['Bath']+ceil['Bath']
LB=ih+rx
slab=W*D*4/12; edge=(per-4)*1*8/12; cy=(slab+edge)/27
sh=lambda v:math.ceil(v*1.1/32)
stE=sum(math.ceil(L*12/16)+1 for L in(W,W,D,D)); stI=sum(math.ceil(L*12/16)+1 for L in(ih,rx))
r=lambda v:f'{v:,.0f}'
key=f'''# 시험용 도면 정답표

`make_plan.py`가 도면과 같은 치수로 계산한 값입니다. 앱 결과를 이 표와 비교합니다.

## 치수만으로 정해지는 값

앱 결과와 차이가 5% 안이면 잘 읽은 것으로 봅니다(5%는 시험용으로 정한 기준).

| 항목 | 정답(할증 전) | 계산 |
|---|---|---|
| 바닥 면적(바깥 기준) | {W*D} sq ft | 24 × 20 |
| 외벽 길이 | {per} ft | 2 × (24 + 20) |
| 칸막이벽 길이 | {LB:.1f} ft | {ih:.2f} + {rx:.2f} |
| 콘크리트 | **{cy:.1f} cu yd** | 슬래브 {r(slab)} + 두꺼운 가장자리 {r(edge)} = {r(slab+edge)} cu ft |
| 외벽 면적(개구부 포함) | {ext} sq ft | 88 × 8 |
| 외벽 개구부 | {r(openE)} sq ft | D1 20 + W1 36 + W2 4 |
| 단열재 | {r(ext-openE)} sq ft | {ext} − {r(openE)} |
| 일반 석고보드 | **{r(reg)} sq ft** | 거실·침실의 벽(개구부 뺌) + 천장 |
| 방습 석고보드 | **{r(mr)} sq ft** | 욕실의 벽(개구부 뺌) + 천장 |
| 문 / 창문 | 3개 / 4개 | 일람표 |
| 욕조 / 변기 / 세면대 | 1 / 1 / 1 | 평면도 |

## 계산 방식에 따라 달라지는 참고값

| 항목 | 참고값 | 기준 |
|---|---|---|
| 석고보드 4×8 | 일반 {sh(reg)}장 + 방습 {sh(mr)}장 | 할증 10%, 올림 |
| OSB 4×8 | {sh(ext-openE)}~{sh(ext)}장 | 개구부를 빼거나 포함, 할증 10%, 올림 |
| 2x6 스터드 | 최소 {stE}개 | 16인치 간격 + 벽마다 1개. 모서리·개구부 보강은 별도 |
| 2x4 스터드 | 최소 {stI}개 | 위와 같음 |
| 2x6 깔도리(plate) | {per*3} ft | 아래 1겹 + 위 2겹, 할증 전 |
| 2x4 깔도리(plate) | {LB*3:.0f} ft | 위와 같음 |
'''
open('answer-key.md','w').write(key); print(key)
