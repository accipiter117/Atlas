"""The sculptor's bench for creatures. Shapes of bone and muscle are blended into one body, cut to a mesh, unwrapped, and a skin is painted over it point by point.
A creature is a Beast: bones (two ends each), shapes tied to a bone and a kind of tissue, loose pieces such as teeth and cloth, and a painter.
Heads point to -z, y is up, lengths are metres. See README.md here."""
import numpy as np
from scipy import ndimage as ndi
from skimage.measure import marching_cubes
import pyfqmr, xatlas
A = lambda *v: np.array(v, float)
def unit(v): v = np.asarray(v, float); return v / (np.linalg.norm(v) + 1e-9)
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
def mix(a, b, t): return a + (b - a) * t

# ---------- noise that is the same every time
def _h(i, j, k, s): n = (i * 374761393 + j * 668265263 + k * 2147483647 + s * 1274126177) & 0xffffffff; n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff; return ((n ^ (n >> 16)) & 0xffff) / 65535.
def noise(P, f=1., seed=0):
    Q = np.asarray(P) * f; I = np.floor(Q).astype(np.int64); F = Q - I; F = F * F * (3 - 2 * F); x, y, z = F[..., 0], F[..., 1], F[..., 2]; i, j, k = I[..., 0], I[..., 1], I[..., 2]; r = 0
    for a in (0, 1):
        for b in (0, 1):
            for c in (0, 1): r = r + _h(i + a, j + b, k + c, seed) * (x if a else 1 - x) * (y if b else 1 - y) * (z if c else 1 - z)
    return r
def fbm(P, f=1., n=4, seed=0):
    r = 0; a = .5; t = 0
    for i in range(n): r = r + a * noise(P, f * 2 ** i, seed + i * 7); t += a; a *= .5
    return r / t
def cells(P, f=1., seed=0):
    """distance to the nearest and second nearest of scattered points, and which one"""
    Q = np.asarray(P) * f; I = np.floor(Q).astype(np.int64); d1 = np.full(Q.shape[:-1], 9.); d2 = d1.copy(); who = np.zeros(Q.shape[:-1])
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            for c in (-1, 0, 1):
                i, j, k = I[..., 0] + a, I[..., 1] + b, I[..., 2] + c; X = np.stack([i + _h(i, j, k, seed), j + _h(i, j, k, seed + 1), k + _h(i, j, k, seed + 2)], -1); d = np.linalg.norm(Q - X, axis=-1); w = _h(i, j, k, seed + 3); n = d < d1; d2 = np.where(n, d1, np.minimum(d2, d)); who = np.where(n, w, who); d1 = np.where(n, d, d1)
    return d1, d2, who
def veins(P, f, seed=0, w=.06): """thin branching lines, 0 to 1"""; q = P + (np.stack([fbm(P, f * 1.7, 2, seed + k) for k in (50, 60, 70)], -1) - .5) * (.9 / f); n = fbm(q, f, 3, seed); return np.clip(1 - np.abs(n - .5) / w, 0, 1) ** 1.5

# ---------- shapes. Each gives the distance to its surface at x, y, z
def seg(a, b, ra, rb, bulge=0, c=.5, w=.25, flat=None):
    """a limb or a muscle from a to b. bulge: how much fatter at c along it. flat: (direction, how squashed)"""
    a, b = A(*a), A(*b); ab = b - a; L2 = ab @ ab + 1e-12; R = max(ra, rb) + abs(bulge); u = unit(flat[0]) if flat else None; s = flat[1] if flat else 1
    def f(x, y, z):
        px, py, pz = x - a[0], y - a[1], z - a[2]; t = np.clip((px * ab[0] + py * ab[1] + pz * ab[2]) / L2, 0, 1); px = px - t * ab[0]; py = py - t * ab[1]; pz = pz - t * ab[2]; q = px * px + py * py + pz * pz
        if u is not None: o = px * u[0] + py * u[1] + pz * u[2]; q = q - o * o + (o / s) ** 2
        r = ra + (rb - ra) * t
        if bulge: r = r + bulge * np.exp(-((t - c) / w) ** 2)
        return (np.sqrt(q) - r) * (min(1, s) ** .5 if s < 1 else 1)
    R *= max(1, s); return f, np.minimum(a, b) - R, np.maximum(a, b) + R
def ball(c, r, rot=None):
    """an egg. r is a number or three. rot is a 3 by 3 turn"""
    c = A(*c); r = np.array([r] * 3 if np.isscalar(r) else r, float); M = np.eye(3) if rot is None else np.asarray(rot); R = r.max()
    def f(x, y, z):
        p = [x - c[0], y - c[1], z - c[2]]; q = [(p[0] * M[0, i] + p[1] * M[1, i] + p[2] * M[2, i]) for i in range(3)]; k0 = np.sqrt(sum((q[i] / r[i]) ** 2 for i in range(3))); k1 = np.sqrt(sum((q[i] / r[i] ** 2) ** 2 for i in range(3))) + 1e-9; return k0 * (k0 - 1) / k1
    return f, c - R, c + R
def spline(P, n=6):
    P = [np.asarray(p, float) for p in P]; Q = [2 * P[0] - P[1]] + P + [2 * P[-1] - P[-2]]; o = []
    for i in range(1, len(Q) - 2):
        for k in range(n): t = k / n; a, b, c, d = Q[i - 1:i + 3]; o.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return o + [P[-1]]
def cord(P, r, n=5, flat=None):
    """a tube through points. r: one radius, or one for each point"""
    r = [r] * len(P) if np.isscalar(r) else r; Q = spline([list(p[:3]) + [q] for p, q in zip(P, r)], n); S = [seg(a[:3], b[:3], max(a[3], 1e-4), max(b[3], 1e-4), flat=flat) for a, b in zip(Q, Q[1:])]; lo = np.min([s[1] for s in S], 0); hi = np.max([s[2] for s in S], 0)
    def f(x, y, z):
        d = S[0][0](x, y, z)
        for s in S[1:]: d = np.minimum(d, s[0](x, y, z))
        return d
    return f, lo, hi
def turn(axis, deg): a = unit(axis); t = np.radians(deg); K = np.array([[0, -a[2], a[1]], [a[2], 0, -a[0]], [-a[1], a[0], 0]]); return np.eye(3) + np.sin(t) * K + (1 - np.cos(t)) * K @ K
def smin(a, b, k): h = np.clip(.5 + .5 * (b - a) / k, 0, 1); return b + (a - b) * h - k * h * (1 - h)

class Beast:
    def __init__(s, name, size=512, res=.006, tris=9000, far=900, soft=.012): s.name = name; s.size = size; s.res = res; s.tris = tris; s.far = far; s.soft = soft; s.bones = []; s.ix = {}; s.P = []; s.loose = []; s.disp = None; s.paint = None; s.parts = {}; s.fine = None; s.dense = None; s.sharp = {}
    def bone(s, n, a, b, hint=(0, 1, 0)): s.ix[n] = len(s.bones); s.bones.append((n, A(*a), A(*b), A(*hint))); return n
    def add(s, shape, bone, mat='hide', k=.02, cut=False, part=0, kb=None): f, lo, hi = shape; s.P.append(dict(f=f, lo=lo, hi=hi, bone=bone, mat=mat, k=k, cut=cut, part=part)); return s
    def both(s, fn): fn(-1, 'L'); fn(1, 'R')
    # ----- loose pieces: points, faces, bone (or a function of the points giving {bone: weights}), tissue
    def piece(s, V, F, bone, mat, thin=False): s.loose.append((np.asarray(V, float), np.asarray(F, int), bone, mat, thin))
    def horn(s, P, r, bone, mat='bone', n=6, k=3, sq=1.):
        """a tooth, claw, quill or spine along points, sharp at the end"""
        r = [r, 0] if np.isscalar(r) else r
        if len(r) != len(P): r = list(np.interp(np.linspace(0, 1, len(P)), np.linspace(0, 1, len(r)), r))
        Q = np.array(spline([list(p) + [q] for p, q in zip(P, r)], k)); V = []; F = []; u = None
        for j, q in enumerate(Q):
            d = unit(Q[min(j + 1, len(Q) - 1)][:3] - Q[max(j - 1, 0)][:3]); u = unit(np.cross(d, A(0, 1, .01) if abs(d[1]) < .9 else A(1, 0, 0))) if u is None else unit(u - d * (u @ d)); v = np.cross(d, u)
            for i in range(n): a = i / n * 2 * np.pi; V.append(q[:3] + (u * np.cos(a) + v * np.sin(a) * sq) * max(q[3], 1e-5))
        for j in range(len(Q) - 1):
            for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; F += [[a, b, b + n], [a, b + n, a + n]]
        V = np.array(V); F = np.array(F); c = V - np.repeat(Q[:, :3], n, 0); T_ = V[F]; nn = np.cross(T_[:, 1] - T_[:, 0], T_[:, 2] - T_[:, 0]); F = F if (nn * c[F[:, 0]]).sum() > 0 else F[:, ::-1]; s.piece(V, F, bone, mat)
    def sheet(s, f, nu, nv, bone, mat, thin=True):
        """cloth, a wing, a gill. f(u, v) gives a point"""
        V = [f(i / nu, j / nv) for j in range(nv + 1) for i in range(nu + 1)]; F = []
        for j in range(nv):
            for i in range(nu): a = j * (nu + 1) + i; b = a + nu + 1; F += [[a, b, b + 1], [a, b + 1, a + 1]]
        s.piece(V, F, bone, mat, thin)
    def orb(s, c, r, bone, mat='eye', n=10, sc=(1, 1, 1)):
        V = []; F = []; m = n // 2 + 1
        for j in range(m + 1):
            e = np.pi * j / m
            for i in range(n): a = i / n * 2 * np.pi; V.append(A(*c) + A(np.sin(e) * np.cos(a) * sc[0], np.cos(e) * sc[1], np.sin(e) * np.sin(a) * sc[2]) * r)
        for j in range(m):
            for i in range(n): a, b = j * n + i, j * n + (i + 1) % n; F += [[a, b + n, b], [a, a + n, b + n]]
        V = np.array(V); F = np.array(F); T_ = V[F]; nn = np.cross(T_[:, 1] - T_[:, 0], T_[:, 2] - T_[:, 0]); ar = np.linalg.norm(nn, axis=1); F = F[ar > 1e-12]; s.piece(V, F, bone, mat)

    # ----- cutting
    def field(s, part):
        Pr = [p for p in s.P if p['part'] == part]; res = s.parts.get(part, s.res); pad = res * 4; lo = np.min([p['lo'] for p in Pr if not p['cut']], 0) - pad; hi = np.max([p['hi'] for p in Pr if not p['cut']], 0) + pad; n = np.ceil((hi - lo) / res).astype(int) + 1; D = np.full(n, 1., np.float32); ax = [lo[i] + np.arange(n[i]) * res for i in range(3)]
        for p in Pr:
            m = p['k'] + res * 5; a = np.maximum(np.floor((p['lo'] - m - lo) / res).astype(int), 0); b = np.minimum(np.ceil((p['hi'] + m - lo) / res).astype(int) + 1, n)
            if (b <= a).any(): continue
            S = tuple(slice(i, j) for i, j in zip(a, b)); d = p['f'](ax[0][S[0]][:, None, None], ax[1][S[1]][None, :, None], ax[2][S[2]][None, None, :]); D[S] = -smin(-D[S], d, p['k']) if p['cut'] else smin(D[S], d, p['k'])
        if s.disp: 
            near = np.argwhere(np.abs(D) < max(.02, res * 3)); X = lo + near * res; D[tuple(near.T)] += s.disp(X).astype(np.float32)
        return D, lo, res
    def build(s, far=False):
        V = []; F = []; N = []; M = []; G = {}; nb = len(s.bones); base = 0; WB = []; parts = sorted({p['part'] for p in s.P}); tot = 0; raw = []
        for q in parts:
            D, lo, res = s.field(q); v, f, n, _ = marching_cubes(D, 0, spacing=(res,) * 3); v = v + lo; f = f[:, ::-1]; G[q] = (D, lo, res); raw.append((q, v, f)); tot += len(f)
        loose_t = sum(len(l[1]) for l in s.loose); want = max(300, (s.far if far else s.tris) - (0 if far else loose_t)); area = []
        for q, v, f in raw: T_ = v[f]; area.append(np.linalg.norm(np.cross(T_[:, 1] - T_[:, 0], T_[:, 2] - T_[:, 0]), axis=1).sum() * (s.parts.get(('w', q), 1)))
        for (q, v, f), ar in zip(raw, area):
            t = max(60, int(want * ar / sum(area))); 
            if len(f) > t: v, f = thinner(v, f, t, s.fine)
            v = v.astype(float); D, lo, res = G[q]; g = s.grad(G[q], v); bw = s.weigh(v, q); V.append(v); F.append(f + base); N.append(g); WB.append(bw); M.append(np.full(len(v), -1)); base += len(v)
        for i, (v, f, b, m, thin) in enumerate(s.loose):
            if far and not thin and np.ptp(v, 0).max() < s.far_small * s.scale: continue
            T_ = v[f]; fn = np.cross(T_[:, 1] - T_[:, 0], T_[:, 2] - T_[:, 0]); n = np.zeros_like(v); 
            for k in range(3): np.add.at(n, f[:, k], fn)
            n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12; W = np.zeros((len(v), nb))
            if callable(b):
                for bn, w in b(v).items(): W[:, s.ix[bn]] += w
            else: W[:, s.ix[b]] = 1
            V.append(v); F.append(f + base); N.append(n); WB.append(W); M.append(np.full(len(v), i)); base += len(v)
        return np.concatenate(V), np.concatenate(F), np.concatenate(N), np.concatenate(WB), np.concatenate(M), G
    far_small = .09; scale = 1.; sat = .66  # the game's film drinks all but the strongest colour, so a red that looks right on its own would glow in there
    
    def grad(s, G, v): D, lo, res = G; q = ((v - lo) / res).T; g = np.stack([ndi.map_coordinates(ndi.sobel(D, i), q, order=1) for i in range(3)], -1); return g / (np.linalg.norm(g, axis=1, keepdims=True) + 1e-9)
    def weigh(s, v, part):
        D = np.full((len(v), len(s.bones)), 9.)
        for p in s.P:
            if p['part'] != part or p['cut']: continue
            d = p['f'](v[:, 0], v[:, 1], v[:, 2]); bs = p['bone']
            if isinstance(bs, str): D[:, s.ix[bs]] = np.minimum(D[:, s.ix[bs]], d)
            else: # a shape that several bones share: each has the stretch nearest to it
                c = np.stack([segdist(v, *s.bones[s.ix[b]][1:3]) for b in bs], 1); c -= c.min(1, keepdims=True)
                for i, b in enumerate(bs): D[:, s.ix[b]] = np.minimum(D[:, s.ix[b]], d + c[:, i])
        return np.exp(-(D - D.min(1, keepdims=True)) / s.soft)
    def tissue(s, v, soft=None):
        """which tissue is at each point, as weights that add to one"""
        soft = soft or .004 * s.scale; R = {}; best = np.full(len(v), 9.)
        for p in s.P:
            d = p['f'](v[:, 0], v[:, 1], v[:, 2]); d = np.abs(d) + .0005 if p['cut'] else d; R[p['mat']] = np.minimum(R.get(p['mat'], 9.), d); best = np.minimum(best, d)
        R = {m: np.exp(-(d - best) / s.sharp.get(m, soft)) for m, d in R.items()}; best = None; t = sum(R.values()); return {m: w / t for m, w in R.items()}
def thinner(v, f, t, fine=None):
    """fewer triangles. fine(points) says how many times denser each place should stay, such as a head: 1, 2, 4"""
    def go(v, f, t, keep):
        if len(f) <= t: return v, f
        m = pyfqmr.Simplify(); m.setMesh(v, f); m.simplify_mesh(target_count=int(t), aggressiveness=4, preserve_border=keep, verbose=False); return m.getMesh()[:2]
    if fine is None: return go(v, f, t, False)
    k = np.round(fine(v[f].mean(1))).astype(int); T_ = v[f]; ar = np.linalg.norm(np.cross(T_[:, 1] - T_[:, 0], T_[:, 2] - T_[:, 0]), axis=1); tot = (ar * k).sum(); V = []; F = []; b = 0
    for q in np.unique(k):
        g = f[k == q]; u, ix = np.unique(g, return_inverse=True); a, c = go(v[u], ix.reshape(-1, 3), max(40, t * (ar[k == q] * q).sum() / tot), True); V.append(a); F.append(c + b); b += len(a)
    V = np.concatenate(V); F = np.concatenate(F); _, i, j = np.unique(np.round(V, 5), axis=0, return_index=True, return_inverse=True); F = j.ravel()[F]; return V[i], F[(F[:, 0] != F[:, 1]) & (F[:, 1] != F[:, 2]) & (F[:, 0] != F[:, 2])]
def segdist(v, a, b): ab = b - a; t = np.clip(((v - a) @ ab) / (ab @ ab + 1e-12), 0, 1); return np.linalg.norm(v - a - t[:, None] * ab, axis=1)

class Skin:
    """what the painter is given: where each point is (p), which way it faces (n), how hidden it is (ao, 0 dark to 1 open), ridge or hollow (cav, above 0 a ridge), and the tissue there"""
    def __init__(s, **k): s.__dict__.update(k); s.c = np.zeros((len(s.p), 3)) + .4
    def m(s, name): return s.mat.get(name, np.zeros(len(s.p)))
    def lay(s, col, w=1.): """paint over. col is '#rrggbb' or an array"""; c = hexc(col); w = np.clip(np.broadcast_to(w, (len(s.p),)), 0, 1)[:, None]; s.c = s.c * (1 - w) + c * w; return s
    def mul(s, k): s.c = s.c * np.broadcast_to(k, (len(s.p),))[:, None]; return s
def hexc(c): return np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)]) if isinstance(c, str) else c

def finish(b, far=False, seed=1):
    V, F, N, W, M, G = b.build(far); size = b.size // 4 if far else b.size
    k_ = np.ones(len(F)) if b.dense is None else b.dense(V[F].mean(1)); co = xatlas.ChartOptions(); co.max_cost = 4; co.normal_deviation_weight = 1.2; per = 0; pad = 1 if far else 2; GR = [(q, np.unique(F[k_ == q], return_inverse=True)) for q in np.unique(k_)]
    for _ in range(14):  # the places that matter, such as a face, get more of the skin than their size would give them
        at = xatlas.Atlas(); [at.add_mesh((V[u] * q).astype(np.float32), ix.reshape(-1, 3).astype(np.uint32), N[u].astype(np.float32)) for q, (u, ix) in GR]; po = xatlas.PackOptions(); po.resolution = size; po.padding = pad; po.bruteForce = False; po.texels_per_unit = per; at.generate(co, po)
        if at.atlas_count == 1 and max(at.width, at.height) <= size: break
        per = at.texels_per_unit * .95
    mp = []; fx = []; uv = []; o = 0
    for i, (q, (u, ix)) in enumerate(GR): a_, f_, c_ = at[i]; mp.append(u[a_]); fx.append(f_.astype(int) + o); uv.append(c_); o += len(a_)
    mp = np.concatenate(mp); fx = np.concatenate(fx); uv = np.concatenate(uv)
    uv = uv * [at.width, at.height] / size; v, n, w, m = V[mp], N[mp], W[mp], M[mp]; T_ = np.full((size, size), -1); B = np.zeros((size, size, 2)); px = uv * size - .5
    for t, (i, j, k) in enumerate(fx):
        a, c, d = px[i], px[j], px[k]; x0, y0 = np.floor(np.minimum(np.minimum(a, c), d)).astype(int); x1, y1 = np.ceil(np.maximum(np.maximum(a, c), d)).astype(int); x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, size - 1), min(y1, size - 1); e = (c[0] - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (c[1] - a[1])
        if abs(e) < 1e-12 or x1 < x0 or y1 < y0: continue
        X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1)); u = ((X - a[0]) * (d[1] - a[1]) - (d[0] - a[0]) * (Y - a[1])) / e; q = ((c[0] - a[0]) * (Y - a[1]) - (X - a[0]) * (c[1] - a[1])) / e; o = (u >= -.02) & (q >= -.02) & (u + q <= 1.02); yy, xx = Y[o], X[o]; T_[yy, xx] = t; B[yy, xx, 0] = np.clip(u[o], 0, 1); B[yy, xx, 1] = np.clip(q[o], 0, 1)
    yx = np.argwhere(T_ >= 0); t = T_[yx[:, 0], yx[:, 1]]; bu = B[yx[:, 0], yx[:, 1]]; i, j, k = fx[t].T; w0 = 1 - bu.sum(1); P = v[i] * w0[:, None] + v[j] * bu[:, :1] + v[k] * bu[:, 1:]; NN = n[i] * w0[:, None] + n[j] * bu[:, :1] + n[k] * bu[:, 1:]; NN /= np.linalg.norm(NN, axis=1, keepdims=True) + 1e-9; who = m[i]
    def cloth(a, P_, N_, w_):  # thin things are as open as their opener side
        o = np.array([l[4] for l in b.loose] + [False])[w_]
        if o.any(): a[o] = .4 + .6 * np.maximum(a[o], shade(b, G, P_[o], -N_[o])[0])
        return a
    ao, cav = shade(b, G, P, NN); ao = cloth(ao, P, NN, who); mat = b.tissue(P); L = who >= 0
    for q in mat: mat[q] = np.where(L, 0, mat[q])
    for q in {b.loose[z][3] for z in set(who[L])}: mat[q] = np.where(L, np.isin(who, [z for z, l in enumerate(b.loose) if l[3] == q]), mat.get(q, 0.)).astype(float)
    S = Skin(p=P, n=NN, ao=ao, cav=cav, mat=mat, who=who, size=size, b=b, rng=np.random.default_rng(seed)); b.paint(S); lum = S.c @ A(.3, .55, .15); S.c = lum[:, None] + (S.c - lum[:, None]) * b.sat; img = np.zeros((size, size, 3)); img[yx[:, 0], yx[:, 1]] = np.clip(S.c, 0, 1); ix = ndi.distance_transform_edt(T_ < 0, return_distances=False, return_indices=True); img = img[ix[0], ix[1]]
    va = cloth(shade(b, G, v, n)[0], v, n, m); o = np.argsort(-w, 1)[:, :3]; ww = np.take_along_axis(w, o, 1); ww = np.where(ww < ww[:, :1] * .04, 0, ww); ww /= ww.sum(1, keepdims=True)
    return dict(v=v, n=n, uv=uv, f=fx, bi=o, bw=ww, ao=va, img=(img * 255 + .5).astype(np.uint8))
def shade(b, G, P, N):
    ao = np.ones(len(P)); cav = np.zeros(len(P))
    def at(D, lo, res, X): return ndi.map_coordinates(D, ((X - lo) / res).T, order=1, mode='constant', cval=9.)
    for h, w in ((.008, 1.2), (.02, .9), (.05, .8), (.1, .5)):
        h = h * b.scale; d = np.full(len(P), h)
        for D, lo, res in G.values(): d = np.minimum(d, at(D, lo, res, P + N * h))
        ao *= 1 - np.clip((h - d) / h, 0, 1) * w * .5
    for D, lo, res in G.values(): B_ = ndi.gaussian_filter(D, 3); q = at(B_, lo, res, P) - at(D, lo, res, P); near = np.abs(at(D, lo, res, P)) < res * 2; cav = np.where(near, q / res, cav)
    return np.clip(ao, .12, 1), cav

from PIL import Image, ImageDraw, ImageFont
import glob as _g
_F = next(iter(_g.glob('/usr/share/fonts/**/LiberationSansNarrow-Bold.ttf', recursive=True) + _g.glob('/usr/share/fonts/**/DejaVuSansCondensed-Bold.ttf', recursive=True) + _g.glob('/usr/share/fonts/**/*Bold*.ttf', recursive=True)))
def stampimg(w, h, draw):
    """a picture to put on a skin: white where the ink goes. draw(d, text) with text(s, x, y, px)"""
    im = Image.new('L', (w, h)); d = ImageDraw.Draw(im); draw(d, lambda s, x, y, px: d.text((x, y), s, 255, ImageFont.truetype(_F, px), anchor='mm')); return np.asarray(im, float) / 255
def decal(S, img, at, right, up, w, h, depth=.06):
    """how much ink is at each point, for a picture pressed on from in front of it"""
    r, u = unit(right), unit(up); f = np.cross(r, u); q = S.p - A(*at); x = q @ r / w + .5; y = .5 - q @ u / h; z = q @ f; o = (np.abs(z) < depth) & (S.n @ f > .15) & (x > 0) & (x < 1) & (y > 0) & (y < 1); H, W = img.shape; v = ndi.map_coordinates(img, [np.clip(y, 0, 1) * (H - 1), np.clip(x, 0, 1) * (W - 1)], order=1); return np.where(o, v, 0)
Skin.decal = decal
def limb(b, h, k, a, rs, bU, bL, mat='hide', side=1, cu=.3, cl=.25, ben=None, kk=.02, part=0, bulk=1.):
    """two bones of a leg or arm with their muscles. rs: radius at hip, knee, ankle. ben: which way the front of the thigh faces"""
    h, k, a = A(*h), A(*k), A(*a); f = A(*(ben or (0, 0, -1))); r0, r1, r2 = rs
    b.add(seg(h, k, r0 * .78, r1, bulge=r0 * .24 * bulk, c=.3, w=.3), bU, mat, kk, part=part); b.add(seg(h + f * r0 * .3, mix(h, k, .9) + f * r1 * .35, r0 * .34, r1 * .42, bulge=r0 * .3 * bulk, c=.38, w=.25), bU, mat, kk * .6, part=part); b.add(seg(h - f * r0 * .34, mix(h, k, .92) - f * r1 * .4, r0 * .3, r1 * .34, bulge=r0 * .32 * bulk, c=.42, w=.24), bU, mat, kk * .6, part=part)
    b.add(seg(k, a, r1 * .8, r2, bulge=r1 * .1 * bulk, c=.2, w=.2), bL, mat, kk, part=part); b.add(seg(mix(k, a, .04) - f * r1 * .3, mix(k, a, .62) - f * r2 * .35, r1 * .36, r2 * .4, bulge=r1 * .42 * bulk, c=.3, w=.28), bL, mat, kk * .5, part=part); b.add(seg(mix(k, a, .05) + f * r1 * .25, mix(k, a, .8) + f * r2 * .2, r1 * .28, r2 * .35, bulge=r1 * .16 * bulk, c=.3, w=.3), bL, mat, kk * .4, part=part)

def under(S, base, hi, lo, f=12., grain=.28, vein=None, vf=14., vw=.5, seed=3):
    """the first coats of any skin: three tones, grain, and what runs beneath"""
    p = S.p; n1 = fbm(p, f, 4, seed); n2 = fbm(p, f * 4.5, 3, seed + 6); n3 = noise(p, f * 26, seed + 2); S.lay(base); S.lay(hi, smooth(.47, .70, n1)); S.lay(lo, smooth(.52, .30, n1) * .85)
    if vein: S.lay(vein, veins(p, vf, seed + 28, .03) * vw)
    S.mul(1 - grain / 2 + grain * n2); S.mul(.93 + .14 * n3); return n1, n2, n3
def last(S, dark='#15100e', k=.6, edge=.2): S.lay(dark, smooth(.75, .2, S.ao) * k); S.mul(.72 + .42 * S.ao); S.mul(1 + np.clip(S.cav, -.9, .9) * edge)
def hard(S, name, c, f=130., stain='#3a2a19'): S.lay(c, S.m(name)); S.lay(stain, S.m(name) * smooth(.42, .72, fbm(S.p, f, 3, 6)) * .7)
def eyes(S, c='#0b0a0c', shine='#e8dfc4'): S.lay(c, S.m('eye')); S.lay(shine, S.m('eye') * smooth(.955, .98, S.n @ unit((0, .65, -.7))))
