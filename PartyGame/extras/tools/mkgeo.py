# Builds game/src/ui/geo-data.ts, the map the games draw: coasts, countries, states and provinces, lakes and rivers.
#   python -I extras/tools/mkgeo.py <folder with the Natural Earth files> game/src/ui/geo-data.ts
# From Natural Earth 1:10m (public domain), github.com/nvkelso/natural-earth-vector, folder geojson:
#   ne_10m_admin_0_countries, ne_10m_admin_1_states_provinces_lines, ne_10m_lakes, ne_10m_rivers_lake_centerlines
import collections, json, math, sys

SRC, OUT = sys.argv[1], sys.argv[2]
UNIT = 100  # steps per degree
LAND_TOL, LINE_TOL = 0.022, 0.03


def load(name):
    out = []
    for f in json.load(open(f'{SRC}/{name}.geojson', encoding='utf8'))['features']:
        if f['geometry']:
            out.append(({k.lower(): v for k, v in f['properties'].items()}, f['geometry']))
    return out


def simplify(p, tol):
    """Douglas-Peucker. Longitude counts for less towards the poles, as it does on the ground."""
    if len(p) < 3:
        return p
    k = math.cos(math.radians(max(-80, min(80, p[len(p) // 2][1]))))
    keep = [False] * len(p)
    keep[0] = keep[-1] = True
    todo = [(0, len(p) - 1)]
    while todo:
        a, b = todo.pop()
        ax, ay, bx, by = p[a][0] * k, p[a][1], p[b][0] * k, p[b][1]
        dx, dy = bx - ax, by - ay
        L2 = dx * dx + dy * dy
        best, at = -1, -1
        for i in range(a + 1, b):
            x, y = p[i][0] * k - ax, p[i][1] - ay
            t = max(0, min(1, (x * dx + y * dy) / L2)) if L2 else 0
            d = (x - t * dx) ** 2 + (y - t * dy) ** 2
            if d > best:
                best, at = d, i
        if best > tol * tol:
            keep[at] = True
            todo += [(a, at), (at, b)]
    return [q for q, yes in zip(p, keep) if yes]


def encode(pts):
    """Google's polyline scheme: whole steps, each as the change from the last."""
    out, px, py, last = [], 0, 0, None
    for lon, lat in pts:
        x, y = round(lon * UNIT), round(lat * UNIT)
        if (x, y) == last:
            continue
        last = (x, y)
        for v in (x - px, y - py):
            v = ~(v << 1) if v < 0 else v << 1
            while v >= 32:
                out.append(chr((32 | (v & 31)) + 63))
                v >>= 5
            out.append(chr(v + 63))
        px, py = x, y
    return ''.join(out)


def area(p):
    k = math.cos(math.radians(p[0][1]))
    return abs(sum(p[i - 1][0] * p[i][1] - p[i][0] * p[i - 1][1] for i in range(len(p)))) / 2 * k


def polys(g):
    return [g['coordinates']] if g['type'] == 'Polygon' else g['coordinates']


def lines(g):
    return [g['coordinates']] if g['type'] == 'LineString' else g['coordinates']


key = lambda q: (round(q[0], 5), round(q[1], 5))

# ---- countries. A border is simplified once, so both sides of it still meet.
countries = [(p, g) for p, g in load('ne_10m_admin_0_countries') if p['name'] != 'Antarctica']
rings = []  # (country, hole?, points)
for c, (p, g) in enumerate(countries):
    for poly in polys(g):
        for r, ring in enumerate(poly):
            pts = [key(q) for q in ring]
            if len(pts) > 3 and (area(pts) >= 0.004 or p['pop_est'] < 2e6 and area(pts) >= 0.0012):
                rings.append((c, r > 0, pts[:-1] if pts[0] == pts[-1] else pts))
owners = collections.defaultdict(set)
for c, _, pts in rings:
    for i in range(len(pts)):
        a, b = pts[i - 1], pts[i]
        owners[(a, b) if a < b else (b, a)].add(c)
done = {}


def arc(pts):
    back = pts[0] > pts[-1] or (pts[0] == pts[-1] and pts[1] > pts[-2])
    k = tuple(pts[::-1] if back else pts)
    if k not in done:
        done[k] = simplify(list(k), LAND_TOL)
    return done[k][::-1] if back else done[k]


land, borders, near = [], {}, collections.defaultdict(set)
for c, hole, pts in rings:
    n = len(pts)
    own = [frozenset(owners[(pts[i], pts[(i + 1) % n]) if pts[i] < pts[(i + 1) % n] else (pts[(i + 1) % n], pts[i])]) for i in range(n)]
    cuts = [i for i in range(n) if own[i] != own[i - 1]]
    if not cuts:
        at = pts.index(min(pts))
        whole = pts[at:] + pts[:at + 1]
        mid = n // 2
        arcs = [(own[0], whole[:mid + 1]), (own[0], whole[mid:])]
    else:
        arcs = [(own[a], [pts[(a + j) % n] for j in range((b - a) % n + 1 if (b - a) % n else n + 1)]) for a, b in zip(cuts, cuts[1:] + cuts[:1])]
    ring = []
    for o, a in arcs:
        s = arc(a)
        ring += s[:-1]
        if len(o) == 2:
            borders[tuple(s) if s[0] <= s[-1] else tuple(s[::-1])] = 1
            x, y = o
            near[x].add(y)
            near[y].add(x)
    if len(ring) >= 3:
        land.append((c, ring))
# Neighbours get different colours, the best connected choosing first.
colour = {}
for c in sorted(range(len(countries)), key=lambda c: -len(near[c])):
    used = collections.Counter(colour[x] for x in near[c] if x in colour)
    colour[c] = min(range(5), key=lambda k: (used[k], (k + c) % 5))
by = collections.defaultdict(list)
for c, ring in land:
    by[c].append(ring)

# ---- states and provinces: 0 = shown from far out, 1 = closer, 2 = only close up
BIG = {'United States of America', 'Canada', 'Australia', 'Brazil', 'Mexico', 'India', 'China', 'Russia', 'Argentina'}
states = [[], [], []]
for p, g in load('ne_10m_admin_1_states_provinces_lines'):
    z = p.get('min_zoom') or 10
    tier = 0 if p['adm0_name'] in {'United States of America', 'Canada', 'Australia', 'Brazil', 'Mexico'} else 1 if p['adm0_name'] in BIG or z <= 5.5 else 2 if z <= 7.8 else None
    if tier is None:
        continue
    for l in lines(g):
        states[tier].append([key(q) for q in l])


def join(ls):
    """Ends that meet become one line, so there is less to store and dashes run on."""
    ends = collections.defaultdict(list)
    live = {i: l for i, l in enumerate(ls)}
    for i, l in live.items():
        ends[l[0]].append(i)
        ends[l[-1]].append(i)
    for q in list(ends):
        a = [i for i in ends[q] if i in live]
        if len(a) != 2 or a[0] == a[1]:
            continue
        x, y = live[a[0]], live[a[1]]
        if x[-1] != q:
            x = x[::-1]
        if y[0] != q:
            y = y[::-1]
        if x[0] == y[-1]:
            continue
        live[a[0]] = x + y[1:]
        del live[a[1]]
        ends[y[-1]] = [a[0] if i == a[1] else i for i in ends[y[-1]]]
    return list(live.values())


states = [[s for s in (simplify(l, LINE_TOL * (1 if t < 2 else 1.3)) for l in join(ls)) if len(s) > 1] for t, ls in enumerate(states)]

# ---- water
lakes = []
for p, g in load('ne_10m_lakes'):
    for poly in polys(g):
        a = area(poly[0])
        if a >= 0.03:
            lakes.append((a, [simplify([key(q) for q in r], LAND_TOL) for r in poly if area(r) >= 0.03]))
lakes = [[r for r in rs if len(r) > 3] for _, rs in sorted(lakes, key=lambda x: -x[0])]
rivers = [[], []]
for p, g in load('ne_10m_rivers_lake_centerlines'):
    if 'Lake' in (p['featurecla'] or '') or (p['scalerank'] or 12) > 7:
        continue
    for l in lines(g):
        rivers[0 if p['scalerank'] <= 4 else 1].append([key(q) for q in l])
rivers = [[s for s in (simplify(l, LINE_TOL * 1.3) for l in join(ls)) if len(s) > 1] for ls in rivers]

# ---- names
STATES = '''AL 32.8 -86.8|AK 64.5 -152|AZ 34.3 -111.7|AR 34.8 -92.4|CA 37.2 -119.6|CO 39 -105.5|CT 41.6 -72.7|DE 39 -75.5|FL 28.4 -81.7|GA 32.7 -83.4|HI 20.4 -156.5|ID 43.8 -114.6|IL 40 -89.2|IN 39.9 -86.3|IA 42 -93.5|KS 38.5 -98.4|KY 37.5 -85.3|LA 31 -92.3|ME 45.3 -69.2|MD 39.2 -76.8|MA 42.3 -71.9|MI 43.8 -84.7|MN 46.3 -94.3|MS 32.7 -89.7|MO 38.4 -92.5|MT 47 -109.6|NE 41.5 -99.8|NV 39.4 -116.7|NH 43.7 -71.6|NJ 40.1 -74.6|NM 34.4 -106.1|NY 42.9 -75.6|NC 35.5 -79.2|ND 47.4 -100.5|OH 40.3 -82.8|OK 35.5 -97.4|OR 43.9 -120.6|PA 40.9 -77.8|RI 41.7 -71.6|SC 33.9 -80.9|SD 44.4 -100.2|TN 35.8 -86.4|TX 31.4 -99.3|UT 39.3 -111.7|VT 44.1 -72.7|VA 37.5 -78.7|WA 47.4 -120.4|WV 38.7 -80.7|WI 44.6 -89.8|WY 43 -107.5|BC 54.5 -125|AB 55 -115|SK 54.5 -106|MB 55 -97.5|ON 50.5 -86.5|QC 52.5 -72|NB 46.6 -66.4|NS 45 -63.3|NL 53 -60|YT 63.5 -135.5|NT 64.5 -119|NU 66 -94|WA -26 122|NT -19.8 133.5|SA -30 135|QLD -23 144.5|NSW -32.3 146.5|VIC -36.9 144.4|TAS -42.1 146.6'''
places = [[p['name'], round(p['label_y'], 1), round(p['label_x'], 1), round(p['min_label'], 1)] for p, _ in countries]
places.sort(key=lambda p: p[3])  # the best known first, so they get the room

q = lambda s: json.dumps(s, ensure_ascii=True)
arr = lambda ls: '[' + ',\n'.join(q(encode(l)) for l in ls) + ']'
with open(OUT, 'w', encoding='utf8', newline='\n') as o:
    o.write('// Made by extras/tools/mkgeo.py from Natural Earth 1:10m (public domain). Lines are in Google\'s polyline scheme, 1/100 degree.\n')
    o.write('/** Each country: its colour (neighbours differ), then its outlines. */\nexport const LAND: [number, string[]][] = [\n')
    for c, rs in by.items():
        o.write(f'[{colour[c]},{arr(rs)}],\n')
    o.write('];\n')
    o.write(f'export const BORDERS: string[] = {arr(list(borders))};\n')
    o.write('/** State and province lines: seen from far out, closer, and only close up. */\nexport const STATES: string[][] = [' + ',\n'.join(arr(x) for x in states) + '];\n')
    o.write('/** Biggest first. The first outline of each is the shore, the rest are islands. */\nexport const LAKES: string[][] = [' + ',\n'.join(arr(x) for x in lakes) + '];\n')
    o.write('export const RIVERS: string[][] = [' + ',\n'.join(arr(x) for x in rivers) + '];\n')
    o.write('/** Name, latitude, longitude, and how close to be before it shows. */\nexport const COUNTRY_NAMES: [string, number, number, number][] = ' + json.dumps(places, ensure_ascii=False, separators=(',', ':')) + ';\n')
    o.write('export const STATE_NAMES: [string, number, number][] = ' + json.dumps([[a, float(b), float(c)] for a, b, c in (s.split() for s in STATES.split('|'))], separators=(',', ':')) + ';\n')
count = lambda ls: sum(map(len, ls))
print('land', len(land), count(r for _, r in land), 'borders', len(borders), count(borders), 'states', [(len(s), count(s)) for s in states], 'lakes', len(lakes), sum(count(l) for l in lakes), 'rivers', [(len(s), count(s)) for s in rivers])
