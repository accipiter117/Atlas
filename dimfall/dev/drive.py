#!/usr/bin/env python3
"""Drive a box the size of each machine down every road, both ways, at its real speed and turning circle:
   python3 dimfall/dev/roads.py OUT  then  python3 dimfall/dev/drive.py OUT/solids.json [MAP.png]      (needs numpy and scipy)
A machine steers for a point on the road ahead and can turn no tighter than its circle at that speed. It is tried flat out first. If it hits something
it is tried again slowing for the bends (the speeder with its air brake). Also: clear width, how far ahead can be seen, clutter of an awkward height, headroom."""
import json, sys, math, numpy as np
from scipy import ndimage as nd
S = .1; X0, Z0, X1, Z1 = -70, -55, 330, 345
OFF = dict(zcourt=(0,0),zcamp=(130,0),zgate=(260,0),zrow=(0,145),zfly=(130,145),zfall=(260,145),zlock=(0,275),zarc=(130,275),zhosp=(260,275))
NAME = dict(zcourt='Varga Stack',zcamp='Cutter Yard',zgate='Gate Nine',zrow='Ember Row',zfly='The market',zfall='The Fallen',zlock='Stillwater',zarc='Meridian Arcade',zhosp='The Lazaret')
# wide, long, high (walkers: as low as they crouch), speed, turning circle flat out and at its tightest, tallest thing it passes over
M = [('Speeder',1.9,4.1,1.9,15.5,13.5,5,.45),('Hoverbike',2.0,3.1,1.5,14,9,4,.45),('Crawler',1.8,2.6,1.2,8,5,1.5,.72),('Delivery wheel',1.1,2.1,2.5,12,5,3,.45),('Four-legged walker',3.0,3.1,2.6,4.6,4,2,1.2),('Two-legged walker',1.1,1.3,2.4,6.4,4,1.5,.8)]
def solids(d):
    H = []
    for k, v in d.items():
        ox, oz = OFF[k]
        for b in v['solids']:
            x0, x1 = sorted((b[0], b[3])); z0, z1 = sorted((b[2], b[5]))
            if x1 - x0 < 400: H.append((x0+ox, z0+oz, x1+ox, z1+oz, b[1], b[4], bool(b[7])))
    return H
def grid(H, low, top):
    g = np.zeros((int((Z1-Z0)/S), int((X1-X0)/S)), bool)
    for x0, z0, x1, z1, a, b, bar in H:
        if a < top and b > low: g[max(0,round((z0-Z0)/S)):max(0,round((z1-Z0)/S)), max(0,round((x0-X0)/S)):max(0,round((x1-X0)/S))] = 1
    return g
def smooth(p):
    p = [q[:2] for q in p]
    for _ in range(2):
        o = [p[0]]
        for a, b in zip(p, p[1:]): e = min(.25, 3.2/(math.dist(a, b) or 1)); o += [(a[0]+(b[0]-a[0])*e, a[1]+(b[1]-a[1])*e), (b[0]+(a[0]-b[0])*e, b[1]+(a[1]-b[1])*e)]
        p = o + [p[-1]]
    out = []
    for a, b in zip(p, p[1:]):
        n = max(1, int(math.dist(a, b)/.25)); out += [(a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n) for i in range(n)]
    return out + [p[-1]]
def drive(g, line, w, l, v0, R0, Rmin, slow):
    """None if it gets through, else where it hit"""
    n = len(line); x, z = line[0]; q = line[min(n-1, 8)]; a = math.atan2(q[1]-z, q[0]-x); i = 0; dt = .03; v = v0
    ps = [(u, s) for u in np.arange(-l/2, l/2+.01, .2) for s in np.arange(-w/2, w/2+.01, .15)]; P = np.array(ps)
    for _ in range(40000):
        while i < n-1 and math.dist(line[i+1], (x, z)) <= math.dist(line[i], (x, z)): i += 1
        if i >= n - 1 - int(l/2/.25) - 2: return None
        R = R0
        if slow:
            def bend(j):
                a_, b_, c_ = line[max(0,j-12)], line[min(n-1,j)], line[min(n-1,j+12)]; t = abs((math.atan2(c_[1]-b_[1], c_[0]-b_[0]) - math.atan2(b_[1]-a_[1], b_[0]-a_[0]) + math.pi) % (2*math.pi) - math.pi); return t/3
            c = max(bend(j) for j in range(i, min(n-1, i+int(max(4, v*v/14)/.25)), 6)); want = v0*.35 if c > .11 else v0*.6 if c > .05 else v0; v += max(-7*dt, min(4*dt, want - v)); R = max(Rmin, R0*(v/v0)**1.2)
        look = max(2.2, min(6, v*.42)); t = line[min(n-1, i+int(look/.25))]; e = (math.atan2(t[1]-z, t[0]-x) - a + math.pi) % (2*math.pi) - math.pi; dd = max(.5, math.dist(t, (x, z))); k = max(-1/R, min(1/R, 2*math.sin(e)/dd)); a += k*v*dt; x += math.cos(a)*v*dt; z += math.sin(a)*v*dt
        X = x + P[:,0]*math.cos(a) - P[:,1]*math.sin(a); Z = z + P[:,0]*math.sin(a) + P[:,1]*math.cos(a)
        if g[((Z-Z0)/S).astype(int), ((X-X0)/S).astype(int)].any(): return (round(x, 1), round(z, 1))
    return (round(x, 1), round(z, 1))
def width(D, line, half, skip=0):
    """the widest thing that can go from end to end, looking no further than half from the middle"""
    ln = line[skip:len(line)-skip or None]; r = int(half/S); m = np.zeros(D.shape, bool); yy, xx = np.ogrid[-r:r+1, -r:r+1]; disc = yy**2+xx**2 <= r*r
    for x, z in ln[::2]+[ln[-1]]: j, i = int((z-Z0)/S), int((x-X0)/S); m[j-r:j+r+1, i-r:i+r+1] |= disc
    ys, xs = np.where(m); a, b = ys.min(), xs.min(); d = np.where(m[a:ys.max()+1, b:xs.max()+1], D[a:ys.max()+1, b:xs.max()+1], 0)
    def through(t):
        L, _ = nd.label(d >= t); f = lambda p: set(np.unique(L[max(0,int((p[1]-Z0)/S)-a-10):int((p[1]-Z0)/S)-a+11, max(0,int((p[0]-X0)/S)-b-10):int((p[0]-X0)/S)-b+11])) - {0}
        return bool(f(ln[0]) & f(ln[-1]))
    lo, hi = 0, half
    while hi - lo > .03:
        t = (lo+hi)/2; lo, hi = (t, hi) if through(t) else (lo, t)
    best = min((D[int((z-Z0)/S)-r:int((z-Z0)/S)+r, int((x-X0)/S)-r:int((x-X0)/S)+r].max(), x, z) for x, z in ln[::4])
    return round(lo*2, 1), best
def sight(g, line):
    worst = (99, 0, 0, None); n = len(line)
    for i in range(0, n-1, 8):
        far = 0; x, z = line[i]
        for j in range(i+4, min(n, i+101), 4):
            X, Z = line[j]; k = max(2, int(math.dist((x, z), (X, Z))/.2)); xs = x+(X-x)*np.arange(k)/k; zs = z+(Z-z)*np.arange(k)/k
            h = g[((zs-Z0)/S).astype(int), ((xs-X0)/S).astype(int)]
            if h.any(): by = (round(xs[h.argmax()]), round(zs[h.argmax()])); break
            far = (j-i)*.25
        else: far = 99
        if far < worst[0]: worst = (far, round(x), round(z), by)
    return worst
def main(f, png=None):
    d = json.load(open(f)); H = solids(d); G = {m[0]: grid(H, m[7], m[3]) for m in M}; D = nd.distance_transform_edt(~grid(H, .4, 2.8))*S; tall = grid([b for b in H if not b[6]], 1.35, 1.66); draw = []
    for k, v in d.items():
        ox, oz = OFF[k]
        for kind, lines in (('main', v['main']), ('street', v['sides']), ('path', v['cuts'])):
            for p in lines:
                L = smooth([(q[0]+ox, q[1]+oz) for q in p]); w, at = width(D, L, 4 if kind == 'main' else 2.6, 6); row = []; ok = set()
                for n, a, l, h, sp, R, r, c in M:
                    res = []
                    for ln in (L, L[::-1]):
                        hit = drive(G[n], ln, a, l, sp, R, r, 0)
                        if hit: hit = drive(G[n], ln, a, l, sp, R, r, 1); res.append('slow' if hit is None else hit)
                        else: res.append('ok')
                    bad = [q for q in res if isinstance(q, tuple)]; row.append(f"{n.split()[0]} " + (f"NO at {bad[0][0]-ox:.0f},{bad[0][1]-oz:.0f}" if bad else 'slow' if 'slow' in res else 'ok'))
                    if not bad: ok.add(n)
                s = sight(tall, L) if kind == 'main' else None; print(f"{NAME[k]:16}{kind:7}{p[0][:2]}>{p[-1][:2]} width {w} (tightest {at[1]-ox:.0f},{at[2]-oz:.0f})" + (f" sees {s[0]:.0f} m at {s[1]-ox:.0f},{s[2]-oz:.0f} by {s[3][0]-ox:.0f},{s[3][1]-oz:.0f}" if s and s[0] < 30 else '') + ' | ' + ', '.join(row)); draw.append((L, kind, ok, w))
    if png: json.dump([[[(round(x,1), round(z,1)) for x, z in L[::4]], k, sorted(o), w] for L, k, o, w in draw], open(png, 'w'))
if __name__ == '__main__': main(*sys.argv[1:])
