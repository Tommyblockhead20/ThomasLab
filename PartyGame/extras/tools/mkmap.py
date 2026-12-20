import json,sys,math
src,out,TOL=sys.argv[1],sys.argv[2],float(sys.argv[3])
t=json.load(open(src,encoding='utf8'))
sx,sy=t['transform']['scale'];tx,ty=t['transform']['translate']
arcs=[]
for a in t['arcs']:
    x=y=0;pts=[]
    for dx,dy in a:
        x+=dx;y+=dy;pts.append((x*sx+tx,y*sy+ty))
    arcs.append(pts)
def dp(p,tol):
    if len(p)<3: return p
    keep=[False]*len(p);keep[0]=keep[-1]=True;st=[(0,len(p)-1)]
    while st:
        a,b=st.pop();ax,ay=p[a];bx,by=p[b];best=-1;bi=-1
        L=math.hypot(bx-ax,by-ay) or 1e-9
        for i in range(a+1,b):
            d=abs((bx-ax)*(ay-p[i][1])-(ax-p[i][0])*(by-ay))/L
            if d>best:best,bi=d,i
        if best>tol: keep[bi]=True;st+=[(a,bi),(bi,b)]
    return [q for q,k in zip(p,keep) if k]
sarcs=[dp(a,TOL) for a in arcs]
def arc(i): return sarcs[i] if i>=0 else sarcs[~i][::-1]
def ring(r):
    pts=[]
    for i in r:
        s=arc(i); pts+= s if not pts else s[1:]
    return pts
def area(p): return abs(sum(p[i][0]*p[(i+1)%len(p)][1]-p[(i+1)%len(p)][0]*p[i][1] for i in range(len(p))))/2
geoms=t['objects']['countries']['geometries']
use={} ;land=[]
for gi,g in enumerate(geoms):
    polys=g.get('arcs') or []
    if g['type']=='Polygon': polys=[polys]
    for poly in polys:
        for ri,r in enumerate(poly):
            for i in r: use.setdefault(i if i>=0 else ~i,set()).add(gi)
        p=ring(poly[0])
        if len(p)>=4 and area(p)>=0.25: land.append((gi,p))
# neighbours + greedy colouring (5 colours)
nb={i:set() for i in range(len(geoms))}
for s in use.values():
    for a in s:
        nb[a]|=s-{a}
col={}
for i in sorted(nb,key=lambda i:-len(nb[i])):
    used={col[j] for j in nb[i] if j in col}
    col[i]=next(c for c in range(5) if c not in used) if len(used)<5 else 0
borders=[sarcs[i] for i,s in use.items() if len(s)==2 and len(sarcs[i])>=2]
f=lambda v: ('%.1f'%v).rstrip('0').rstrip('.').replace('-0','-0') if v else '0'
P=lambda pts:'['+','.join('[%s,%s]'%(f(x),f(y)) for x,y in pts)+']'
with open(out,'w',encoding='utf8',newline='\n') as o:
    o.write("// World outlines from Natural Earth (public domain) via the world-atlas package (1:50m), simplified by\n// extras/tools/mkmap.py so the map stays chunky and cartoony. [lon, lat] pairs. c = colour index (neighbours differ).\n")
    o.write("export const LAND: { name: string; c: number; pts: [number, number][] }[] = [\n")
    for gi,p in land: o.write("{name:%s,c:%d,pts:%s},\n"%(json.dumps(geoms[gi].get('properties',{}).get('name','?')),col[gi],P(p)))
    o.write("];\nexport const BORDERS: [number, number][][] = [\n")
    for b in borders: o.write(P(b)+",\n")
    o.write("];\n")
print(len(land),'shapes',len(borders),'borders')
