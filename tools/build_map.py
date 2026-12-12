"""Build chongzhen/mapdata.js from Natural Earth data, adjusted toward late-Ming borders.
(Yellow River on its 1495-1855 course through 徐州/淮安; 陕西 ends at 嘉峪关; 北直隶 ends at the Great Wall;
 west 四川 and 遵义 as in the Ming; 朝鲜 as a tributary with its own regions.)

Usage:  python build_map.py <data_dir>
<data_dir> must contain:
  admin1.geojson                       (ne_10m_admin_1_states_provinces)
  ne_50m_land.geojson, ne_50m_lakes.geojson, ne_10m_rivers_lake_centerlines.geojson
Needs shapely >= 2.1.
"""
import json, math, sys, os, random
import shapely
from shapely.geometry import shape, box, Polygon, MultiPolygon, LineString, Point, MultiPoint
from shapely.ops import unary_union, voronoi_diagram, linemerge, polylabel

D = sys.argv[1] if len(sys.argv) > 1 else '.'
OUT = os.environ.get('OUT') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'mapdata.js')
OLD = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'mapdata.js')

# ---------------- projection (Lambert conformal conic) ----------------
p1, p2, p0, l0 = map(math.radians, (25, 47, 33, 112))
n = math.log(math.cos(p1) / math.cos(p2)) / math.log(math.tan(math.pi/4 + p2/2) / math.tan(math.pi/4 + p1/2))
F = math.cos(p1) * math.tan(math.pi/4 + p1/2) ** n / n
rho0 = F / math.tan(math.pi/4 + p0/2) ** n
def lcc(lon, lat):
    rho = F / math.tan(math.pi/4 + math.radians(lat)/2) ** n
    t = n * (math.radians(lon) - l0)
    return rho * math.sin(t), rho0 - rho * math.cos(t)
X0 = lcc(93, 30)[0]; X1 = lcc(133, 30)[0]; Y0 = lcc(112, 16.5)[1]; Y1 = lcc(112, 48.5)[1]
W = 1600; S = W / (X1 - X0); H = round((Y1 - Y0) * S)
def P(lon, lat):
    x, y = lcc(lon, lat); return (x - X0) * S, H - (y - Y0) * S
def proj(g): return shapely.transform(g, lambda a: [P(*q) for q in a])
WIN = box(70, 5, 150, 58)
FRAME = box(-60, -60, W + 60, H + 60)
def prep(g): return proj(g.intersection(WIN)).intersection(FRAME)

def coords(line, prec=0):
    r = [[round(x, prec) if prec else int(round(x)), round(y, prec) if prec else int(round(y))] for x, y in line.coords]
    return [p for k, p in enumerate(r) if k == 0 or p != r[k - 1]] if len(r) > 2 else r
def path(g, prec=1):
    if g is None or g.is_empty: return ''
    out = []
    t = g.geom_type
    if t == 'Polygon':
        for ring in [g.exterior, *g.interiors]:
            c = list(ring.coords)
            if len(c) >= 4: out.append('M' + 'L'.join(f'{x:.{prec}f},{y:.{prec}f}' for x, y in c) + 'Z')
    elif t == 'LineString':
        c = list(g.coords)
        if len(c) >= 2: out.append('M' + 'L'.join(f'{x:.{prec}f},{y:.{prec}f}' for x, y in c))
    else:
        for q in g.geoms: out.append(path(q, prec))
    return ''.join(out)
def largest(g):
    if g.geom_type == 'Polygon': return g
    ps = [q for q in getattr(g, 'geoms', []) if q.geom_type == 'Polygon']
    return max(ps, key=lambda q: q.area) if ps else None

# ---------------- source data ----------------
adm = json.load(open(os.path.join(D, 'admin1.geojson')))['features']
cn = {}
for f in adm:
    p = f['properties']
    if p.get('adm0_a3') in ('CHN', 'TWN', 'MNG', 'KOR', 'PRK', 'JPN'):
        k = p['adm0_a3'] if p['adm0_a3'] != 'CHN' else (p.get('name_zh') or p['name'])
        cn.setdefault(k, []).append(shape(f['geometry']).buffer(0))
cn = {k: unary_union(v) for k, v in cn.items()}
def U(*ks): return unary_union([cn[k] for k in ks])

liao = cn['辽宁省']
LIAOXI = Polygon([(118, 38), (121.3, 38), (121.3, 40.6), (121.55, 41.2), (121.2, 41.6), (120.6, 42.3), (118, 43)])
NM = cn['内蒙古自治区'].intersection(box(105.5, 37, 125.5, 45.6))
# 明长城（宣府镇外边，北至独石口）以北不属北直隶
ZWALL = [(113.4,40.6),(114.0,40.72),(114.88,40.85),(115.4,41.1),(115.68,41.3),(116.1,41.0),(116.4,40.7),(117.15,40.72),(117.8,40.6),(118.2,40.45),(119.0,40.25),(119.8,40.05)]
ZCUT = Polygon(ZWALL + [(120.6,40.6),(120.6,44.5),(113.4,44.5)])
ZHILI = U('北京市', '天津市', '河北省')
NM0 = NM   # 漠南原地：格子中心按它算，免得边外新划的地把行军距离缩短
if not os.environ.get('NOZHILI'):
    NM = NM.union(ZHILI.intersection(ZCUT))
    ZHILI = ZHILI.difference(ZCUT)
# 嘉峪关以西非明土
JIAYU = box(80, 30, 98.05, 46)
SHAANXI = U('陕西省', '甘肃省', '宁夏回族自治区')
WEST_GS = SHAANXI.intersection(JIAYU); SHAANXI = SHAANXI.difference(JIAYU)
# 川西高原是朵甘土司之地；遵义府明代隶四川
SCUT = Polygon([(102.9,34.5),(103.1,33.0),(102.9,32.2),(102.6,31.3),(102.4,30.4),(102.1,29.6),(101.8,28.8),(101.5,28.0),(101.2,27.0),(100.8,25.8),(96,25.8),(96,34.5)])
ZUNYI = Polygon([(105.6,28.4),(106.3,28.85),(107.0,29.2),(107.6,29.1),(107.9,28.4),(107.6,27.6),(107.0,27.25),(106.3,27.3),(105.9,27.6)])
SICHUAN = U('四川省', '重庆市'); WEST_SC = SICHUAN.intersection(SCUT)
SICHUAN = SICHUAN.difference(SCUT).union(cn['贵州省'].intersection(ZUNYI)).buffer(0)
GUIZHOU = cn['贵州省'].difference(ZUNYI).buffer(0)
ZONES = {   # zone: geometry (lon/lat)
  '北直隶': ZHILI, '南直隶': U('江苏省', '安徽省', '上海市'),
  '山东': cn['山东省'], '山西': cn['山西省'], '河南': cn['河南省'], '陕西': SHAANXI,
  '四川': SICHUAN, '湖广': U('湖北省', '湖南省'), '江西': cn['江西省'], '浙江': cn['浙江省'],
  '福建': cn['福建省'], '广东': U('广东省', '海南省'), '广西': cn['广西壮族自治区'], '云南': cn['云南省'],
  '贵州': GUIZHOU, '辽西': liao.intersection(LIAOXI),
  '辽东': liao.difference(LIAOXI), '海西': cn['吉林省'], '漠南': NM, '朝鲜': U('KOR', 'PRK'),
}
MING_ZONES = [z for z in ZONES if z not in ('辽东', '海西', '漠南', '朝鲜')]

# ---------------- seeds: (name, lon, lat, type)  type: f=府 z=镇 c=京 ----------------
SEEDS = {
 '北直隶': [('京师',116.4,39.9,'c'),('保定',115.47,38.87,'f'),('真定',114.5,38.15,'f'),('河间',116.1,38.45,'f'),('大名',115.15,36.28,'f'),
          ('顺德',114.5,37.07,'f'),('天津',117.2,39.12,'f'),('永平',118.88,39.95,'f'),('山海关',119.75,40.05,'z'),('蓟州',117.4,40.1,'z'),
          ('宣府',115.03,40.6,'z'),('延庆',115.9,40.7,'f')],
 '山西': [('太原',112.55,37.87,'f'),('大同',113.3,40.08,'z'),('平阳',111.52,36.08,'f'),('潞安',113.1,36.2,'f'),('汾州',111.78,37.27,'f'),('偏关',111.6,39.2,'z')],
 '陕西': [('西安',108.94,34.26,'f'),('同州',109.93,34.85,'f'),('延安',109.49,36.6,'f'),('榆林',109.74,38.29,'z'),('凤翔',107.4,34.52,'f'),
          ('汉中',107.03,33.07,'f'),('平凉',106.67,35.54,'f'),('庆阳',107.64,35.73,'f'),('巩昌',104.63,35.0,'f'),('临洮',103.86,35.37,'f'),
          ('宁夏',106.27,38.47,'z'),('固原',106.28,36.0,'z'),('甘州',100.45,38.93,'z'),('凉州',102.64,37.93,'f'),('肃州',98.5,39.74,'f'),('兰州',103.8,36.1,'f')],
 '河南': [('开封',114.31,34.8,'f'),('洛阳',112.45,34.62,'f'),('归德',115.65,34.44,'f'),('彰德',114.35,36.1,'f'),('卫辉',114.07,35.4,'f'),
          ('南阳',112.53,33.0,'f'),('汝宁',114.02,32.98,'f'),('怀庆',113.1,35.1,'f')],
 '山东': [('济南',117.0,36.67,'f'),('兖州',116.6,35.55,'f'),('东昌',115.98,36.45,'f'),('青州',118.48,36.69,'f'),('登州',120.75,37.8,'z'),('莱州',119.94,37.18,'f')],
 '南直隶': [('南京',118.8,32.06,'c'),('凤阳',117.5,32.87,'f'),('扬州',119.4,32.4,'f'),('淮安',119.0,33.5,'f'),('徐州',117.18,34.26,'f'),
          ('苏州',120.6,31.3,'f'),('松江',121.23,31.03,'f'),('常州',119.95,31.78,'f'),('安庆',117.05,30.53,'f'),('徽州',118.4,29.87,'f'),('庐州',117.27,31.86,'f')],
 '浙江': [('杭州',120.16,30.27,'f'),('宁波',121.55,29.87,'f'),('绍兴',120.58,30.0,'f'),('温州',120.7,28.0,'f'),('金华',119.65,29.08,'f'),('衢州',118.87,28.97,'f')],
 '江西': [('南昌',115.9,28.68,'f'),('九江',116.0,29.7,'f'),('赣州',114.93,25.83,'f'),('吉安',114.99,27.11,'f'),('广信',117.95,28.45,'f')],
 '福建': [('福州',119.3,26.08,'f'),('泉州',118.6,24.9,'f'),('建宁',118.32,27.03,'f'),('漳州',117.65,24.51,'f'),('汀州',116.37,25.82,'f')],
 '湖广': [('武昌',114.3,30.55,'f'),('襄阳',112.14,32.04,'f'),('荆州',112.24,30.33,'f'),('长沙',112.94,28.23,'f'),('岳州',113.13,29.36,'f'),
          ('衡州',112.6,26.9,'f'),('常德',111.69,29.03,'f'),('郧阳',110.8,32.65,'f'),('辰州',110.4,28.45,'f'),('承天',112.2,31.04,'f'),
          ('黄州',114.87,30.45,'f'),('宝庆',111.46,27.24,'f'),('永州',111.6,26.43,'f'),('施州',109.48,30.3,'f')],
 '四川': [('成都',104.07,30.67,'f'),('重庆',106.55,29.56,'f'),('保宁',106.0,31.57,'f'),('夔州',109.5,31.04,'f'),('叙州',104.63,28.77,'f'),
          ('顺庆',106.08,30.8,'f'),('雅州',103.0,29.98,'f'),('松潘',103.6,32.64,'f'),('建昌',102.27,27.9,'f'),('茂州',103.85,31.68,'f'),('黎州',102.65,29.35,'f'),('遵义',106.93,27.7,'f')],
 '广东': [('广州',113.26,23.13,'f'),('潮州',116.63,23.66,'f'),('韶州',113.6,24.8,'f'),('肇庆',112.47,23.05,'f'),('高州',110.92,21.66,'f'),
          ('雷州',110.08,20.9,'f'),('琼州',110.0,19.5,'f'),('惠州',114.42,23.11,'f')],
 '广西': [('桂林',110.29,25.27,'f'),('柳州',109.4,24.33,'f'),('南宁',108.37,22.82,'f'),('梧州',111.28,23.48,'f'),('庆远',108.08,24.69,'f'),('太平',107.35,22.4,'f'),('泗城',106.1,24.3,'f')],
 '云南': [('云南府',102.71,25.04,'f'),('大理',100.23,25.6,'f'),('曲靖',103.8,25.49,'f'),('临安',102.82,23.62,'f'),('永昌',99.16,25.12,'f'),
          ('楚雄',101.55,25.03,'f'),('丽江',100.23,26.87,'f'),('车里',100.8,22.0,'f'),('广南',105.05,24.05,'f')],
 '贵州': [('贵阳',106.71,26.58,'f'),('思南',108.25,27.94,'f'),('安顺',105.93,26.25,'f'),('都匀',107.52,26.26,'f'),('镇远',108.42,27.05,'f')],
 '辽西': [('宁远',120.73,40.6,'z'),('锦州',121.13,41.1,'z')],
 '辽东': [('盛京',123.43,41.8,'c'),('辽阳',123.17,41.27,'f'),('赫图阿拉',124.9,41.7,'z'),('开原',124.04,42.55,'f'),('广宁',121.8,41.6,'z'),
          ('海州',122.7,40.85,'f'),('金州',121.6,39.1,'f'),('宽甸',124.78,40.73,'f')],
 '海西': [('乌拉',126.55,43.84,'f'),('叶赫',124.5,43.3,'f'),('辉发',126.0,42.7,'f'),('瓦尔喀',129.5,42.9,'f')],
 '朝鲜': [('义州',124.53,40.2,'z'),('咸兴',127.54,39.92,'f'),('平壤',125.75,39.03,'f'),('汉城',126.98,37.57,'c'),('全州',127.15,35.82,'f'),('釜山',129.04,35.18,'f'),
          ('开城',126.55,37.97,'f'),('公州',127.12,36.46,'f'),('原州',127.95,37.34,'f'),('会宁',129.75,42.44,'z')],
 '漠南': [('鄂尔多斯',108.5,39.3,'f'),('归化城',111.65,40.82,'f'),('察哈尔',115.5,42.5,'z'),('喀喇沁',118.9,41.8,'f'),('科尔沁',122.3,44.0,'f'),
          ('乌珠穆沁',117.5,44.6,'f'),('敖汉',120.5,42.6,'f')],
}
WALL_CELLS = {'山海关','蓟州','宣府','大同','偏关','榆林','宁夏','固原','甘州','凉州','肃州','延庆','永平','宁远','锦州'}
OWNER = {z: 1 for z in MING_ZONES}; OWNER.update({'辽东': 2, '海西': 2, '漠南': 0, '朝鲜': 5})
OWNER_CELL = {'科尔沁': 2}
TAX = {'南直隶':5,'浙江':5,'江西':3.5,'湖广':3.5,'福建':3.5,'广东':3.5,'山东':3,'河南':3,'北直隶':3,'山西':2,'陕西':1.6,'四川':2.2,
       '广西':1.2,'云南':1,'贵州':.8,'辽西':.6}

# ---------------- zones: project + coverage simplify ----------------
znames = list(ZONES)
zp = [prep(ZONES[z]) for z in znames]
zs = shapely.coverage_simplify(zp, 1.2)
ZP = {z: g.buffer(0) for z, g in zip(znames, zs)}

cells = []
for z in znames:
    g = ZP[z]
    seeds = SEEDS[z]
    pts = [Point(P(lo, la)) for _, lo, la, _ in seeds]
    # make sure every seed sits inside its zone
    for i, p in enumerate(pts):
        if not g.contains(p):
            pts[i] = shapely.ops.nearest_points(g.buffer(-3), p)[0]
    vor = voronoi_diagram(MultiPoint(pts), envelope=g.envelope.buffer(200))
    for (name, lo, la, t), p in zip(seeds, pts):
        reg = next(r for r in vor.geoms if r.contains(p) or r.distance(p) < 1e-6)
        piece = reg.intersection(g)
        big = largest(piece) if piece.geom_type != 'Polygon' else piece
        # keep the piece that holds the seed if possible
        if piece.geom_type != 'Polygon':
            cand = [q for q in piece.geoms if q.geom_type == 'Polygon' and q.buffer(2).contains(p)]
            if cand: big = cand[0]
        big = Polygon(big.exterior)  # drop holes
        cells.append(dict(name=name, zone=z, type={'f': 'normal', 'z': 'outpost', 'c': 'capital'}[t],
                          owner=OWNER_CELL.get(name, OWNER[z]), wall=name in WALL_CELLS, tax=TAX.get(z, 0) * (0.4 if t == 'z' else 1),
                          poly=big, seed=(round(p.x, 1), round(p.y, 1))))

# 皮岛（东江镇）：海中小岛
pc = (1203, 388); hexp = Polygon([(pc[0] + math.cos(k / 6 * math.tau) * 6.5, pc[1] + math.sin(k / 6 * math.tau) * 5.2) for k in range(6)])
cells.append(dict(name='皮岛', zone='东江', type='outpost', owner=1, wall=False, tax=0, poly=hexp, seed=pc))
# 次序与旧图一致（存档按序号记格子），新增的格子排在最后
_old = json.loads(open(OLD).read().split('=', 1)[1].rstrip().rstrip(';'))
REN = {'打箭炉': '茂州', '理塘': '黎州'}
order = [REN.get(c['name'], c['name']) for c in _old['cells']]
if len(order) < 160: order += ['开城', '公州', '原州', '会宁']
pos = {n: i for i, n in enumerate(order)}
assert set(pos) == {c['name'] for c in cells}, set(pos) ^ {c['name'] for c in cells}
cells.sort(key=lambda c: pos[c['name']])

# ---------------- adjacency + shared edges ----------------
N = len(cells)
tree = shapely.STRtree([c['poly'] for c in cells])
edges = {i: [] for i in range(N)}
mids = {}
EPS = 0.6
def shared_of(a, b):
    sh = a.boundary.intersection(b.buffer(EPS))
    lines = [g for g in getattr(sh, 'geoms', [sh]) if g.geom_type in ('LineString', 'MultiLineString')]
    if not lines: return None
    u = unary_union(lines)
    return linemerge(u) if u.geom_type == 'MultiLineString' else u
for i, c in enumerate(cells):
    for j in tree.query(c['poly'].buffer(2)):
        j = int(j)
        if j <= i: continue
        a, b = shared_of(c['poly'], cells[j]['poly']), shared_of(cells[j]['poly'], c['poly'])
        if a is None or b is None or a.length < 4 or b.length < 4: continue
        for s in getattr(a, 'geoms', [a]):
            if s.length > 0.5: edges[i].append([j, coords(s)])
        for s in getattr(b, 'geoms', [b]):
            if s.length > 0.5: edges[j].append([i, coords(s)])
        longest = max(getattr(a, 'geoms', [a]), key=lambda s: s.length)
        mp = longest.interpolate(0.5, normalized=True)
        mids[f'{i}_{j}'] = mids[f'{j}_{i}'] = [round(mp.x, 1), round(mp.y, 1)]
for i, c in enumerate(cells):
    nb = [cells[e[0]]['poly'].buffer(EPS) for e in edges[i]]
    rest = c['poly'].boundary if not nb else c['poly'].boundary.difference(unary_union(nb))
    rest = linemerge(rest) if rest.geom_type == 'MultiLineString' else rest
    for s in getattr(rest, 'geoms', [rest]):
        if s.geom_type == 'LineString' and s.length > 0.5: edges[i].append([-1, coords(s)])

SEA_LINKS = [('琼州', '雷州'), ('登州', '金州'), ('皮岛', '登州'), ('皮岛', '金州'), ('皮岛', '义州'), ('皮岛', '平壤')]
idx = {c['name']: i for i, c in enumerate(cells)}
sea = []
for a, b in SEA_LINKS:
    i, j = idx[a], idx[b]
    edges[i].append([j, []]); edges[j].append([i, []])
    pa, pb = cells[i]['poly'], cells[j]['poly']
    q = shapely.ops.nearest_points(pa, pb)
    m = [round((q[0].x + q[1].x) / 2, 1), round((q[0].y + q[1].y) / 2, 1)]
    mids[f'{i}_{j}'] = mids[f'{j}_{i}'] = m
    sea.append([i, j])
out_cells = []
for i, c in enumerate(cells):
    pl = polylabel(c['poly'], tolerance=1) if c['name'] != '皮岛' else Point(c['seed'])
    if c['zone'] == '漠南':
        core = largest(c['poly'].intersection(prep(NM0).buffer(0)))
        if core is not None and core.area > 50: pl = polylabel(core, tolerance=1)
    out_cells.append(dict(name=c['name'], zone=c['zone'], type=c['type'], owner=c['owner'], wall=c['wall'], tax=round(c['tax'], 2),
                          outline=coords(c['poly'].exterior)[:-1], cx=round(pl.x, 1), cy=round(pl.y, 1),
                          nbrs=sorted({e[0] for e in edges[i] if e[0] >= 0}), edges=[e for e in edges[i] if e[1]]))

# ---------------- background ----------------
land = unary_union([shape(f['geometry']).buffer(0) for f in json.load(open(os.path.join(D, 'ne_50m_land.geojson')))['features']])
landp = prep(land).simplify(0.8)
bg = {}
bg['land'] = path(landp)
bg['coast'] = [path(landp.buffer(d).boundary.simplify(1.5 + d / 12)) for d in (7, 15, 26)]
OTHER = {'蒙古': U('MNG').union(cn['内蒙古自治区']).difference(ZONES['漠南']), '乌斯藏': cn['西藏自治区'].union(WEST_SC), '青海': cn['青海省'],
         '叶尔羌': cn['新疆维吾尔自治区'].union(WEST_GS), '女真诸部': cn['黑龙江省'], '朝鲜': U('KOR', 'PRK'), '日本': cn['JPN'], '大员': cn['TWN']}
bg['other'] = {k: path(prep(v).simplify(1)) for k, v in OTHER.items()}
bg['zones'] = {z: path(ZP[z]) for z in znames if z != '朝鲜'}
bg['zlab'] = {}
for z in znames:
    if z == '朝鲜': continue
    pl = polylabel(largest(ZP[z]) if ZP[z].geom_type != 'Polygon' else ZP[z], tolerance=2)
    bg['zlab'][z] = [round(pl.x), round(pl.y)]
riv = []
for f in json.load(open(os.path.join(D, 'ne_10m_rivers_lake_centerlines.geojson')))['features']:
    p = f['properties']; g = shape(f['geometry'])
    if p.get('scalerank', 9) > 6 or not g.intersects(box(90, 15, 135, 50)): continue
    if p.get('name') == 'Huang': g = g.difference(box(114.75, 34.7, 125, 40))   # 今河道（1855 年后）不画
    if g.is_empty: continue
    riv.append([p['scalerank'], path(prep(g).simplify(1))])
# 明代黄河：开封以东经归德、徐州、宿迁，至清口会淮，由云梯关入海
MING_HE = LineString([(114.6,34.88),(114.82,34.85),(115.2,34.84),(115.55,34.83),(116.08,34.78),(116.35,34.42),(116.95,34.19),(117.18,34.27),
                      (117.6,34.36),(117.96,34.33),(118.3,33.96),(118.7,33.72),(119.0,33.58),(119.27,33.78),(119.75,34.1),(120.25,34.28)])
riv.append([3, path(prep(MING_HE).simplify(1))])
HUAI = LineString([(113.7,32.3),(114.5,32.4),(115.3,32.5),(116.2,32.55),(116.8,32.7),(117.4,32.95),(117.9,33.1),(118.3,33.15),(118.6,33.3),(118.8,33.45),(119.0,33.58)])
riv.append([5, path(prep(HUAI).simplify(1))])
bg['rivers'] = riv
lakes = unary_union([shape(f['geometry']).buffer(0) for f in json.load(open(os.path.join(D, 'ne_50m_lakes.geojson')))['features']])
bg['lakes'] = path(prep(lakes).simplify(0.8))
GW = [(98.29,39.8),(99.5,39.6),(100.45,39.1),(101.8,38.5),(102.6,37.95),(103.6,37.2),(104.6,37.0),(105.6,37.45),(106.2,38.2),(106.5,38.9),(106.9,38.2),(107.6,37.6),(108.7,37.95),(109.7,38.45),(110.3,38.9),(111.0,39.3),(111.45,39.55),(112.3,40.2),(113.2,40.35),(114.0,40.72),(114.88,40.85),(115.4,41.1),(115.68,41.3),(116.1,41.0),(116.4,40.7),(117.15,40.72),(117.8,40.6),(118.2,40.45),(119.0,40.25),(119.8,40.05)]
LW = [(119.8,40.0),(120.5,40.6),(121.3,41.6),(122.0,42.1),(123.4,42.4),(124.2,41.8),(124.4,40.9),(124.3,40.1)]
bg['wall'] = [[round(a, 1), round(b, 1)] for a, b in (P(*q) for q in GW)]
bg['lwall'] = [[round(a, 1), round(b, 1)] for a, b in (P(*q) for q in LW)]
random.seed(7)
RANGES = [((93,29.5),(97,28.6),6,.8),((93,35.8),(97,35.6),6,.7),((97,26),(101,31.5),10,1.2),((104,33.8),(112,33.9),10,.5),
          ((113.6,35.2),(114.6,39.8),8,.5),((120.5,44.5),(123,48),6,.7),((110,25.1),(116,25.1),8,.5),((116.5,26.5),(118.4,28.2),5,.4),
          ((107.5,41.2),(113,41.3),6,.4),((96,38.6),(102.5,37.6),9,.6),((93,31),(97,33.5),8,1.4),((100,23),(104,24),6,.6),
          ((107,23.6),(110.5,24.6),6,.5),((104,28),(108.5,27),7,.6),((110.5,30.5),(110.5,32.5),5,.4),((103,31),(103.5,33),5,.5),
          ((126.5,41.5),(129,43),5,.6),((119.5,30),(121,29),3,.3),((111,37),(111.5,39.5),4,.3)]
mts = []
for (a, b, k, j) in RANGES:
    for i in range(k):
        t = (i + random.random() * .6) / k
        lo = a[0] + (b[0] - a[0]) * t + random.uniform(-j, j); la = a[1] + (b[1] - a[1]) * t + random.uniform(-j, j)
        x, y = P(lo, la); mts.append([round(x, 1), round(y, 1), round(random.uniform(.75, 1.3), 2)])
bg['mts'] = mts
dots = []
for (lo0, lo1, la0, la1, k) in [(100, 112, 41.5, 44.5, 260), (93, 97, 40, 42, 50), (102, 106, 38.6, 40.5, 70), (106.5, 110, 38.5, 40, 60)]:
    for i in range(k):
        x, y = P(random.uniform(lo0, lo1), random.uniform(la0, la1)); dots.append([round(x, 1), round(y, 1)])
bg['dots'] = dots
bg['grat'] = [path(LineString([P(lo, la) for la in range(10, 56)]).intersection(FRAME)) for lo in range(90, 141, 10)] + \
             [path(LineString([P(lo, la) for lo in range(70, 151)]).intersection(FRAME)) for la in range(20, 51, 10)]
def pt(lo, la): x, y = P(lo, la); return [round(x), round(y)]
bg['seas'] = {k: pt(a, b) for k, (a, b) in {'渤 海': (120.2, 39.0), '黄 海': (123.6, 35.2), '东 海': (125.0, 29.0), '南 海': (115.5, 19.0), '日 本 海': (133, 40.5)}.items()}
bg['olab'] = {k: pt(a, b) for k, (a, b) in {'喀 尔 喀': (106, 46.5), '乌 斯 藏': (94.5, 31.5), '青 海': (97, 35.6), '女 真 诸 部': (127.5, 46.6),
              '朝 鲜': (127.3, 39.6), '日 本': (132.5, 34.2), '大员': (121.1, 23.7)}.items()}
bg['foreign'] = {k: pt(a, b) for k, (a, b) in {'澳门': (113.55, 22.2), '热兰遮': (120.16, 23.0), '拉萨': (91.1, 29.65)}.items()}

data = dict(W=W, H=H, cells=out_cells, mids=mids, sea=sea, bg=bg)
js = 'const MAPDATA=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n'
open(OUT, 'w').write(js)
print('cells', N, 'H', H, 'bytes', len(js))
print('no-neighbour cells:', [c['name'] for c in out_cells if not c['nbrs']])
