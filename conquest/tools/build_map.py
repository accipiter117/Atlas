# Builds Conquest's Earth map data from Natural Earth country shapes (public domain, via the
# world-atlas npm package). Output: art/territories.png (territory index per art pixel, 0 = sea,
# 255 = land outside any territory) and data/earth.json (territories, continents, borders,
# sea lanes and unit slots). Run: python3 tools/build_map.py <path to countries-50m.json>
import json, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

W, H = 2400, 900
LON0, LAT0, LAT1 = -169.0, 80.0, -56.0
def px(lon, lat):
    return (lon - LON0) / 360 * W, (LAT0 - lat) / (LAT0 - LAT1) * H

TERR = [  # key, name, continent
 ('alaska','Alaska','na'),('nwt','Northwest Territory','na'),('greenland','Greenland','na'),('alberta','Alberta','na'),
 ('ontario','Ontario','na'),('quebec','Quebec','na'),('wus','Western United States','na'),('eus','Eastern United States','na'),
 ('camerica','Central America','na'),
 ('venezuela','Venezuela','sa'),('peru','Peru','sa'),('brazil','Brazil','sa'),('argentina','Argentina','sa'),
 ('iceland','Iceland','eu'),('gb','Great Britain','eu'),('scandinavia','Scandinavia','eu'),('neurope','Northern Europe','eu'),
 ('weurope','Western Europe','eu'),('seurope','Southern Europe','eu'),('ukraine','Ukraine','eu'),
 ('nafrica','North Africa','af'),('egypt','Egypt','af'),('eafrica','East Africa','af'),('congo','Congo','af'),
 ('safrica','South Africa','af'),('madagascar','Madagascar','af'),
 ('ural','Ural','as'),('siberia','Siberia','as'),('yakutsk','Yakutsk','as'),('kamchatka','Kamchatka','as'),('irkutsk','Irkutsk','as'),
 ('mongolia','Mongolia','as'),('japan','Japan','as'),('afghanistan','Afghanistan','as'),('china','China','as'),
 ('mideast','Middle East','as'),('india','India','as'),('siam','Siam','as'),
 ('indonesia','Indonesia','au'),('newguinea','New Guinea','au'),('waus','Western Australia','au'),('eaus','Eastern Australia','au')]
CONTS = [('na','North America',5),('sa','South America',2),('eu','Europe',5),('af','Africa',3),('as','Asia',7),('au','Australia',2)]
ADJ = {
 'alaska':['nwt','alberta','kamchatka'],'nwt':['alaska','alberta','ontario','greenland'],
 'greenland':['nwt','ontario','quebec','iceland'],'alberta':['alaska','nwt','ontario','wus'],
 'ontario':['nwt','alberta','wus','eus','quebec','greenland'],'quebec':['ontario','eus','greenland'],
 'wus':['alberta','ontario','eus','camerica'],'eus':['wus','ontario','quebec','camerica'],
 'camerica':['wus','eus','venezuela'],'venezuela':['camerica','peru','brazil'],'peru':['venezuela','brazil','argentina'],
 'brazil':['venezuela','peru','argentina','nafrica'],'argentina':['peru','brazil'],
 'iceland':['greenland','gb'],'gb':['iceland','scandinavia','neurope','weurope'],
 'scandinavia':['gb','neurope','ukraine'],'neurope':['gb','scandinavia','ukraine','seurope','weurope'],
 'weurope':['gb','neurope','seurope','nafrica'],'seurope':['weurope','neurope','ukraine','mideast','egypt','nafrica'],
 'ukraine':['scandinavia','neurope','seurope','mideast','afghanistan','ural'],
 'nafrica':['brazil','weurope','seurope','egypt','eafrica','congo'],'egypt':['nafrica','seurope','mideast','eafrica'],
 'eafrica':['egypt','nafrica','congo','safrica','madagascar','mideast'],'congo':['nafrica','eafrica','safrica'],
 'safrica':['congo','eafrica','madagascar'],'madagascar':['safrica','eafrica'],
 'ural':['ukraine','siberia','china','afghanistan'],'siberia':['ural','yakutsk','irkutsk','mongolia','china'],
 'yakutsk':['siberia','irkutsk','kamchatka'],'kamchatka':['yakutsk','irkutsk','mongolia','japan','alaska'],
 'irkutsk':['siberia','yakutsk','kamchatka','mongolia'],'mongolia':['siberia','irkutsk','kamchatka','japan','china'],
 'japan':['kamchatka','mongolia'],'afghanistan':['ukraine','ural','china','india','mideast'],
 'china':['afghanistan','ural','siberia','mongolia','siam','india'],'mideast':['ukraine','seurope','egypt','eafrica','india','afghanistan'],
 'india':['mideast','afghanistan','china','siam'],'siam':['india','china','indonesia'],
 'indonesia':['siam','newguinea','waus'],'newguinea':['indonesia','waus','eaus'],'waus':['indonesia','newguinea','eaus'],'eaus':['waus','newguinea']}

G = lambda *n: {k: None for k in n}
SIMPLE = {}
def put(key, *names):
    for n in names: SIMPLE[n] = key
put('greenland','Greenland')
put('camerica','Mexico','Guatemala','Belize','Honduras','El Salvador','Nicaragua','Costa Rica','Panama','Cuba','Jamaica','Haiti','Dominican Rep.','Bahamas','Puerto Rico','Cayman Is.','Turks and Caicos Is.')
put('venezuela','Venezuela','Colombia','Guyana','Suriname','Trinidad and Tobago')
put('peru','Ecuador','Peru','Bolivia')
put('argentina','Argentina','Uruguay','Paraguay','Falkland Is.')
put('brazil','Brazil')
put('iceland','Iceland')
put('gb','United Kingdom','Ireland','Isle of Man','Guernsey','Jersey')
put('scandinavia','Norway','Sweden','Finland','Åland','Denmark')
put('neurope','Germany','Poland','Czechia','Slovakia','Austria','Hungary','Netherlands','Belgium','Luxembourg','Switzerland','Liechtenstein')
put('weurope','Spain','Portugal','Andorra','Monaco')
put('seurope','Italy','San Marino','Vatican','Malta','Slovenia','Croatia','Bosnia and Herz.','Serbia','Montenegro','Kosovo','Albania','Macedonia','Greece','Bulgaria','Romania','Moldova')
put('ukraine','Ukraine','Belarus','Estonia','Latvia','Lithuania')
put('afghanistan','Afghanistan','Uzbekistan','Turkmenistan','Kyrgyzstan','Tajikistan')
put('mideast','Turkey','Syria','Iraq','Iran','Saudi Arabia','Jordan','Israel','Palestine','Lebanon','Kuwait','Qatar','United Arab Emirates','Bahrain','Oman','Yemen','Cyprus','N. Cyprus','Georgia','Armenia','Azerbaijan')
put('egypt','Egypt','Libya')
put('nafrica','Morocco','W. Sahara','Algeria','Tunisia','Mauritania','Mali','Niger','Chad','Senegal','Gambia','Guinea','Guinea-Bissau','Sierra Leone','Liberia',"Côte d'Ivoire",'Burkina Faso','Ghana','Togo','Benin','Nigeria')
put('eafrica','Sudan','S. Sudan','Ethiopia','Eritrea','Djibouti','Somalia','Somaliland','Kenya','Uganda','Tanzania','Rwanda','Burundi')
put('congo','Dem. Rep. Congo','Congo','Gabon','Eq. Guinea','Cameroon','Central African Rep.','São Tomé and Principe')
put('safrica','South Africa','Angola','Namibia','Botswana','Zimbabwe','Mozambique','Zambia','Malawi','Lesotho','eSwatini')
put('madagascar','Madagascar','Comoros')
put('india','India','Pakistan','Nepal','Bhutan','Bangladesh','Sri Lanka','Siachen Glacier')
put('china','China','Taiwan','North Korea','South Korea','Hong Kong','Macao')
put('mongolia','Mongolia'); put('japan','Japan')
put('siam','Myanmar','Thailand','Laos','Cambodia','Vietnam','Singapore')
put('indonesia','Brunei','Philippines','Timor-Leste')
put('newguinea','Papua New Guinea')
LAND_ONLY = {'New Zealand','New Caledonia','Fiji','Solomon Is.','Vanuatu','Svalbard','Faeroe Is.','Bermuda','Cabo Verde','Mauritius','Seychelles'}

def rule(name, lon, lat):
    """territory key for country name at lon/lat arrays (vectorised), '' for land outside territories"""
    out = np.full(lon.shape, '', dtype=object)
    if name in SIMPLE: out[:] = SIMPLE[name]; return out
    if name == 'United States of America':
        out[:] = np.where(lon < -97, 'wus', 'eus')
        out[lat > 50] = 'alaska'; out[(lat < 25) & (lon < -150)] = ''; return out
    if name == 'Canada':
        out[:] = np.where(lon < -102, 'alberta', 'ontario'); out[((lat >= 60) & (lon < -90)) | (lat >= 64)] = 'nwt'
        out[(lon > -80) & (lat < 62.5)] = 'quebec'; return out
    if name == 'France':
        out[:] = ''; out[(lon > -6) & (lat > 41)] = 'weurope'; out[(lon < -40) & (lat < 10)] = 'venezuela'; return out
    if name == 'Chile':
        out[:] = np.where(lat > -22, 'peru', 'argentina'); return out
    if name == 'Russia':
        out[:] = 'ukraine'; out[lon >= 56] = 'ural'; out[lon >= 84] = 'siberia'
        out[(lon >= 100) & (lat >= 60)] = 'yakutsk'; out[(lon >= 100) & (lat < 60)] = 'irkutsk'; out[(lon >= 115) & (lat < 57)] = 'mongolia'; out[lon >= 140] = 'kamchatka'; return out
    if name == 'Kazakhstan':
        out[:] = np.where(lat >= 48, 'ural', 'afghanistan'); return out
    if name == 'Malaysia':
        out[:] = np.where(lon < 105, 'siam', 'indonesia'); return out
    if name == 'Indonesia':
        out[:] = 'indonesia'; out[(lon >= 131) & (lat < -0.5)] = 'newguinea'; return out
    if name == 'Australia':
        out[:] = np.where(lon < 134, 'waus', 'eaus'); return out
    return out  # land without a territory

def decode(topo):
    sc, tr = topo['transform']['scale'], topo['transform']['translate']
    arcs = []
    for a in topo['arcs']:
        x = y = 0; pts = []
        for dx, dy in a:
            x += dx; y += dy; pts.append((x * sc[0] + tr[0], y * sc[1] + tr[1]))
        arcs.append(pts)
    def ring(ids):
        pts = []
        for i in ids:
            seg = arcs[i] if i >= 0 else arcs[~i][::-1]
            pts.extend(seg if not pts else seg[1:])
        return pts
    out = []
    for g in topo['objects']['countries']['geometries']:
        polys = g['arcs'] if g['type'] == 'MultiPolygon' else ([g['arcs']] if g['type'] == 'Polygon' else [])
        out.append((g['properties']['name'], [[ring(r) for r in p] for p in polys]))
    return out

def main(src):
    countries = decode(json.load(open(src)))
    cidx = np.zeros((H, W), np.int32)  # 0 sea, else country index + 1
    names = ['']
    img = Image.new('I', (W, H), 0); dr = ImageDraw.Draw(img)
    for name, polys in countries:
        if name in ('Antarctica', 'Fr. S. Antarctic Lands', 'Heard I. and McDonald Is.', 'S. Geo. and the Is.'): continue
        names.append(name); ci = len(names) - 1
        for poly in polys:
            for k, rng in enumerate(poly):
                lons = [p[0] for p in rng]
                if max(lons) < -168: rng = [(p[0] + 360, p[1]) for p in rng]
                elif max(lons) - min(lons) > 180: rng = [(p[0] + 360 if p[0] < 0 else p[0], p[1]) for p in rng]
                if name == 'United States of America' and min(lons) > 0: continue
                xy = [px(*p) for p in rng]
                if len(xy) > 2: dr.polygon(xy, fill=ci if k == 0 else 0)
    cidx = np.array(img, np.int32)
    ys, xs = np.mgrid[0:H, 0:W]
    lon = LON0 + (xs + .5) / W * 360; lat = LAT0 - (ys + .5) / H * (LAT0 - LAT1)
    keys = [t[0] for t in TERR]; kid = {k: i + 1 for i, k in enumerate(keys)}
    tmap = np.zeros((H, W), np.uint8)
    # wobble the straight split lines inside big countries so borders look drawn, not ruled
    rs = np.random.RandomState(42)
    def smooth(gw, gh, amp):
        return ndimage.zoom(rs.uniform(-1, 1, (gh, gw)), (H / gh, W / gw), order=3)[:H, :W] * amp
    lonj = lon + smooth(70, 26, 1.7); latj = lat + smooth(70, 26, 1.1)
    for ci in range(1, len(names)):
        m = cidx == ci
        if not m.any(): continue
        r = rule(names[ci], lonj[m], latj[m])
        tmap[m] = [kid.get(k, 255) for k in r]
    # tidy: drop specks under 10 pixels to plain land
    for t in range(1, len(keys) + 1):
        lab, n = ndimage.label(tmap == t)
        if n > 1:
            sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
            for i, s in enumerate(sizes):
                if s < 10: tmap[lab == i + 1] = 255
    Image.fromarray(tmap, 'L').save('art/territories.png', optimize=True)
    land = tmap > 0
    # land border pairs
    touch = set()
    for a, b in ((tmap[:, :-1], tmap[:, 1:]), (tmap[:-1, :], tmap[1:, :])):
        m = (a != b) & (a > 0) & (a < 255) & (b > 0) & (b < 255)
        for p, q in set(zip(a[m].tolist(), b[m].tolist())): touch.add((min(p, q), max(p, q)))
    territories = []
    coast = land & ~ndimage.binary_erosion(land, iterations=1)
    for i, (k, nm, c) in enumerate(TERR):
        m = tmap == i + 1
        lab, n = ndimage.label(m)
        sizes = ndimage.sum(np.ones_like(lab), lab, range(1, n + 1))
        big = lab == (int(np.argmax(sizes)) + 1)
        d = ndimage.distance_transform_edt(big)
        cy, cx = ndimage.center_of_mass(big)
        score = np.minimum(d, 26) - 0.06 * np.hypot(xs - cx, ys - cy)
        score[~big] = -1e9
        ay, ax = np.unravel_index(np.argmax(score), score.shape)
        md = d.max()
        dall = ndimage.distance_transform_edt(m)
        # Soldier spots spread across the territory: candidate points on a fine grid inside it (kept off the
        # coast and borders where there is room), within a reach that grows with the territory's size, then
        # picked one at a time as far as possible from those already chosen (first spot by the anchor).
        # Armies of any size are then spread out rather than bunched in one blob.
        reach = float(np.clip(np.sqrt(big.sum()) * .5, 28, 90))
        slots = []
        for need in (min(6, md * .5), 2, .5):
            cand = [(int(x), int(y)) for y in range(int(ay - reach), int(ay + reach) + 1, 5) for x in range(int(ax - reach * 1.3), int(ax + reach * 1.3) + 1, 5)
                    if 0 <= x < W and 0 <= y < H and m[y, x] and dall[y, x] >= need and ((x - ax) / 1.3) ** 2 + (y - ay) ** 2 <= reach ** 2]
            if len(cand) >= 6: break
        if cand:
            P = np.array(cand, float); sc = np.array([1, 1.3])
            first = int(np.argmin(((P - (ax, ay)) ** 2).sum(1)))
            chosen = [first]; dmin = np.sqrt((((P - P[first]) * sc) ** 2).sum(1))
            while len(chosen) < 24:
                j = int(np.argmax(dmin - .02 * np.hypot(P[:, 0] - ax, P[:, 1] - ay)))
                if dmin[j] < 9: break
                chosen.append(j); dmin = np.minimum(dmin, np.sqrt((((P - P[j]) * sc) ** 2).sum(1)))
            slots = [cand[j] for j in chosen]
        if not slots: slots = [(int(ax), int(ay))]
        cs = np.argwhere(coast & m)
        if len(cs) < 4: cs = np.argwhere(m & ~ndimage.binary_erosion(m))
        territories.append({'id': i, 'key': k, 'name': nm, 'cont': [x[0] for x in CONTS].index(c), 'ax': int(ax), 'ay': int(ay),
                            'slots': [list(s) for s in slots[:24]], 'coast': cs[::3][:, ::-1].tolist(),
                            'box': [int(xs[m].min()), int(ys[m].min()), int(xs[m].max()), int(ys[m].max())]})
    adj = [[kid[n] - 1 for n in ADJ[k]] for k in keys]
    for i, a in enumerate(adj):
        for j in a: assert i in adj[j], (keys[i], keys[j])
    lanes = []
    for i in range(len(keys)):
        for j in adj[i]:
            if j <= i or (i + 1, j + 1) in touch: continue
            A, B = np.array(territories[i]['coast']), np.array(territories[j]['coast'])
            if {keys[i], keys[j]} == {'alaska', 'kamchatka'}:
                al = territories[i if keys[i] == 'alaska' else j]; ka = territories[j if keys[i] == 'alaska' else i]
                a0 = min(al['coast'], key=lambda p: p[0]); k0 = max(ka['coast'], key=lambda p: p[0])
                lanes.append({'a': i, 'b': j, 'wrap': True, 'p': [a0, k0]}); continue
            dd = ((A[:, None, :] - B[None, :, :]) ** 2).sum(-1)
            u, v = np.unravel_index(np.argmin(dd), dd.shape)
            lanes.append({'a': i, 'b': j, 'p': [A[u].tolist(), B[v].tolist()]})
    for t in territories: del t['coast']
    out = {'w': W, 'h': H, 'lon0': LON0, 'lat0': LAT0, 'lat1': LAT1,
           'continents': [{'id': i, 'key': c[0], 'name': c[1], 'bonus': c[2], 'terrs': [t['id'] for t in territories if t['cont'] == i]} for i, c in enumerate(CONTS)],
           'territories': territories, 'adj': adj, 'lanes': lanes,
           'landTouch': sorted([[a - 1, b - 1] for a, b in touch])}
    json.dump(out, open('data/earth.json', 'w'), separators=(',', ':'))
    print('territories', len(territories), 'lanes', [(keys[l['a']], keys[l['b']]) for l in lanes])
    missing = [(keys[a - 1], keys[b - 1]) for a, b in touch if (b - 1) not in adj[a - 1]]
    print('land borders not in classic adjacency:', missing)
    print('slot counts', {t['key']: len(t['slots']) for t in territories if len(t['slots']) < 8})

if __name__ == '__main__':
    main(sys.argv[1])
