"""The ones that stay where they are: lasher, spore sac, lamp caps, resin reed."""
from kit import *
PI = np.pi; cs = lambda a, r=1., y=0.: A(np.cos(a) * r, y, np.sin(a) * r)
# ---------- sold to go round warehouses instead of a fence. It eats what it catches, which saved on upkeep
def lasher():
    b = Beast('lasher', 512, .0052, 12000, 1600, .012); B = b.bone; B('ROOT', (0, 0, 0), (0, .16, 0)); B('GUL', (0, .15, 0), (0, .21, 0)); b.sharp = dict(pot=.0006); N = 9
    for j in range(3): b.add(ball((0, .035 + j * .055, 0), (.125 - j * .024, .046, .125 - j * .024)), 'ROOT', 'bark', .016)
    for i in range(11): a = i * 2 * PI / 11; b.add(cord([cs(a, .10, .02), cs(a + .12, .095, .09), cs(a + .05, .062, .165)], [.018, .015, .010], 4), 'ROOT', 'bark', .016)
    for i in range(10):
        a = i * .63 + .2; r = .20 + (i % 3) * .07; b.add(cord([cs(a, .07, .05), cs(a + .1, r * .62, .045 + .02 * (i % 2)), cs(a - .08, r, .018), cs(a + .18, r + .11, .002)], [.028, .019, .012, .003], 5), 'ROOT', 'bark', .014)
        if i % 2: b.add(cord([cs(a + .05, r * .6, .04), cs(a + .4, r * .85, .016), cs(a + .6, r + .02, .001)], [.011, .007, .002], 4), 'ROOT', 'bark', .01)
    b.add(ball((0, .172, 0), (.066, .032, .066)), 'GUL', 'gum', .014); b.add(ball((0, .215, 0), (.040, .062, .040)), 'GUL', 'mouth', .010, cut=True)
    for k in range(2):
        for i in range(12 - k * 3): a = (i + k * .5) / (12 - k * 3) * 2 * PI; b.horn([cs(a, .050 - k * .012, .190 - k * .02), cs(a, .044 - k * .012, .212 - k * .02), cs(a, .022 - k * .008, .220 - k * .022)], [.0058, .0042, 0], 'GUL', 'tooth', 5, 2)
    for i in range(13): a = i * 2 * PI / 13 + .1; h = i % 2; b.horn([cs(a, .100 - h * .018, .07 + h * .05), cs(a, .128 - h * .014, .105 + h * .05), cs(a, .135 - h * .012, .150 + h * .05)], [.011, .007, 0], 'ROOT', 'thorn', 6, 2)
    # the collar of the pot it was delivered in
    for a0, a1 in ((.2, 2.3), (2.55, 3.6), (4.1, 6.1)): b.add(cord([cs(a, .150, .035 + .006 * np.sin(a * 2)) for a in np.linspace(a0, a1, 9)], .0125, 2, flat=((0, 1, 0), 2.3)), 'ROOT', 'pot', .002)
    for i in range(4):
        a = i * PI / 2; c = cs(a, .062); L = 1.02 - i * .07; P = [c + A(0, .165 + L * f, 0) for f in np.linspace(0, 1, N)]; b.parts[i + 1] = .0042
        for j in range(N - 1): B(f'L{i}{j}', P[j], P[j + 1], (0, 0, 1)); r0, r1 = [.030 * (1 - .80 * q / (N - 1)) + .003 for q in (j, j + 1)]; b.add(seg(P[j], P[j + 1], r0, r1, bulge=r0 * .16), f'L{i}{j}', 'flesh', .008, part=i + 1)
        b.add(ball(P[0], .034), 'L%d0' % i, 'flesh', .01, part=i + 1); rr = lambda f: .030 * (1 - .80 * f) + .003
        for j in range(26):  # suckers up the inside, each with a little mouth
            f = .05 + j * .035
            if f > .96: break
            s = (-1) ** j; w = a + PI + s * .5; p = c + A(0, .165 + L * f, 0) + cs(w, rr(f) * .94); k = rr(f) * .42; bn = f'L{i}{min(N - 2, int(f * (N - 1)))}'; b.add(ball(p, k), bn, 'sucker', .003, part=i + 1); b.add(ball(p + cs(w, k * .85), k * .62), bn, 'mouth', .0015, cut=True, part=i + 1)
        for j in range(20): f = .08 + j * .045; w = a + (j * 2.4 % 2.6) - 1.3; p = c + A(0, .165 + L * f, 0); r = rr(f); b.horn([p + cs(w, r * .8), p + cs(w, r + .012, -.004), p + cs(w, r + .026, -.018)], [.0052, .0036, 0], f'L{i}{min(N - 2, int(f * (N - 1)))}', 'thorn', 5, 2)
        e = P[-1]; bn = f'L{i}{N - 2}'; b.add(ball(e - A(0, .01, 0), (.013, .024, .013)), bn, 'flesh', .01, part=i + 1)
        for q in range(4): w = a + q * PI / 2; b.horn([e + cs(w, .007, -.012), e + cs(w, .020, .012), e + cs(w, .014, .046)], [.0062, .005, 0], bn, 'claw', 6, 3)
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#6a5f52', '#82745f', '#4a4038', 14, .3, '#5a2c38', 24, .6); S.lay('#8b5a50', S.m('flesh') * smooth(.5, .75, n1) * .6); S.lay('#3f3a2e', S.m('flesh') * smooth(.35, .8, np.sin(y * 74 + n1 * 5)) * .55)
        for k, c in (('bark', '#40342a'),): S.lay(c, S.m(k)); S.lay('#62503c', S.m(k) * smooth(-.1, .6, S.cav) * .7); S.lay('#211a15', S.m(k) * smooth(.5, .7, fbm(p * A(1, .25, 1), 60, 3, 5)) * .7); S.lay('#56603c', S.m(k) * smooth(.58, .72, n1) * .5)
        S.lay('#a06f60', S.m('sucker') * .7); S.lay('#6e2a28', S.m('gum')); S.lay('#a25b4d', S.m('gum') * smooth(0, .8, S.cav) * .5); S.lay('#1f0807', S.m('mouth')); hard(S, 'tooth', '#a3966f'); hard(S, 'thorn', '#5d4c33'); hard(S, 'claw', '#2c2620'); S.lay('#8a7450', (S.m('thorn')) * smooth(.3, 1, n2) * .5)
        S.lay('#6f4a36', S.m('pot')); S.lay('#8f6a4c', S.m('pot') * smooth(.4, .7, n2) * .7); th = np.arctan2(z, x); S.lay('#d8c9a0', S.m('pot') * (np.abs(y - .037) < .006) * (np.sin(th * 46) > .1) * (np.sin(th * 7.3) > -.4) * .8); S.lay('#3a0f0c', smooth(.24, .15, y) * smooth(.14, .05, np.hypot(x, z)) * smooth(.4, .6, n2) * .7); last(S)
    b.paint = paint; return b

# ---------- it ripens round whatever fell there. Somebody is still pushing
def spore():
    b = Beast('spore', 384, .0052, 7000, 900, .016); B = b.bone; B('ROOT', (0, 0, 0), (0, .05, 0)); B('SAC', (0, .05, 0), (0, .36, 0)); B('TOP', (0, .36, 0), (0, .47, 0)); R = lambda y: np.interp(y, [0, .04, .1, .17, .24, .31, .365, .405], [.085, .135, .18, .202, .192, .15, .085, .045])
    b.add(ball((0, .17, 0), (.196, .165, .192)), 'SAC', 'sac', .02); b.add(seg((0, .30, 0), (.006, .41, .004), .085, .036), ('SAC', 'TOP'), 'sac', .05); b.add(cord([(0, .405, 0), (.004, .435, .002), (.006, .462, .004)], [.036, .042, .058], 4), 'TOP', 'lip', .012); b.add(seg((.006, .475, .004), (0, .37, 0), .046, .014), 'TOP', 'mouth', .008, cut=True)
    for i in range(9): a = i * 2 * PI / 9 + .2; b.add(cord([cs(a + .15 * np.sin(y * 20 + i), R(y) * .985, y) for y in (.03, .1, .17, .24, .31, .37, .41)], [.011, .012, .0105, .0095, .008, .006, .004], 3), 'SAC', 'rib', .012)
    for i in range(12): a = i * 2.4; y = .11 + (i % 4) * .05; c = cs(a, R(y) * .985, y); o = cs(a); b.add(ball(c, .026), 'SAC', 'lip', .010); b.add(ball(c + o * .020, .0155), 'SAC', 'mouth', .005, cut=True)
    # the hand, from inside
    a = -PI / 2 + .25; o = cs(a); u = A(0, 1, 0); s = np.cross(u, o); c = o * R(.205) * .965 + A(0, .205, 0); b.add(ball(c, .034), 'SAC', 'press', .012); b.add(ball(c - u * .03, .026), 'SAC', 'press', .012)
    for i, (w, l) in enumerate(((-.62, .066), (-.22, .083), (.06, .088), (.34, .080), (1.05, .058))):
        d = u * np.cos(w) + s * np.sin(w); k0 = c + d * .022; k1 = c + d * l * .66 - o * .002 * 0; k2 = c + d * l; f = lambda q: cs(np.arctan2(q[2], q[0]), R(q[1]) * 1.0 - .0005, q[1]); b.add(cord([f(k0), f(k1), f(k2)], [.0105, .0095, .0092], 3), 'SAC', 'press', .013); b.add(ball(f(k2), .0105), 'SAC', 'press', .005)
    for i in range(10):
        a = i * .63; r = .29 + (i % 3) * .06; b.add(cord([cs(a, .07, .07), cs(a + .06, .17, .05), cs(a - .05, r * .8, .02), cs(a + .1, r + .07, .001)], [.032, .025, .014, .003], 5), 'ROOT', 'bark', .018)
        b.add(cord([cs(a, .16, .035), cs(a + .3, .235, .018), cs(a + .42, .29, .001)], [.011, .007, .002], 4), 'ROOT', 'bark', .012)
    b.add(ball((0, .01, 0), (.13, .035, .13)), 'ROOT', 'bark', .03)
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#7a4a40', '#93654f', '#5a2f30', 9, .26, '#4a1830', 16, .8); S.lay('#b98c62', smooth(.3, .05, np.abs(y - .2)) * smooth(.45, .75, fbm(p, 6, 3, 5)) * S.m('sac') * .5); c1, c2, _ = cells(p, 34, 4); S.lay('#3f1620', smooth(.10, .02, c2 - c1) * S.m('sac') * .45)
        S.lay('#9b5f50', S.m('rib') * .5); S.lay('#a5705a', S.m('press') * smooth(0, .7, S.cav) * .6); S.lay('#4e2126', S.m('press') * smooth(0, -.5, S.cav) * .6); S.lay('#a06a50', S.m('lip') * .6); S.lay('#2a0c0e', S.m('mouth')); S.lay('#3b3026', S.m('bark')); S.lay('#5d4b39', S.m('bark') * smooth(-.1, .6, S.cav) * .7); S.lay('#4d5636', S.m('bark') * smooth(.55, .7, n1) * .5); S.lay('#2b1a18', smooth(.09, .0, y) * .6); last(S)
    b.paint = paint; return b

# ---------- lamp caps. Good light, no smell, and they always seem to come up in the shape of somebody
def capl():
    b = Beast('capl', 256, .0027, 5200, 900, .005); b.scale = .45; B = b.bone; B('G', (0, 0, 0), (0, .03, 0)); CAP = []
    for i in range(7): w = i * 2.4; r = .06 + (i % 3) * .05 if i else 0; h = .165 - i * .013; p = cs(w, r); q = .064 - i * .0055; CAP.append((p, p * 1.14 + A(0, h, 0), q)); B(f'S{i}', p, p * 1.14 + A(0, h * .8, 0)); B(f'C{i}', p * 1.14 + A(0, h * .8, 0), p * 1.14 + A(0, h + .03, 0))
    # a jaw, half in the ground
    b.add(cord([(-.050, .020, .045), (-.046, .010, -.01), (-.022, .006, -.052), (.022, .006, -.052), (.046, .010, -.01), (.050, .020, .045)], [.010, .011, .012, .012, .011, .010], 4), 'G', 'bone', .006)
    for s in (-1, 1): b.add(seg((s * .050, .018, .045), (s * .052, .058, .062), .010, .008, flat=((1, 0, 0), .6)), 'G', 'bone', .008)
    for i in range(12): a = mix(-1, 1, i / 11); i in (3, 8) or b.add(seg((a * .044, .014, -.056 + abs(a) ** 2.2 * .072), (a * .044, .026 + .003 * np.sin(i * 2), -.057 + abs(a) ** 2.2 * .072), .0048, .0036), 'G', 'teeth', .0015)
    for i in range(9): a = i * .7; b.add(cord([cs(a, .02, .004), cs(a + .2, .09, .006), cs(a + .1, .17 + .02 * (i % 3), .0)], [.009, .006, .001], 4), 'G', 'root', .006)
    b.add(ball((0, 0, 0), (.06, .010, .06)), 'G', 'root', .01)
    for i, (p, t, q) in enumerate(CAP):
        h = t[1]; b.parts[i + 1] = .0022; S_, C_ = f'S{i}', f'C{i}'; b.add(cord([p, mix(p, t, .3) + cs(i * 1.9, .006), mix(p, t, .7), t], [.0145, .0100, .0085, .0115], 4), (S_, C_), 'stem', .006, part=i + 1); b.add(ball(p + A(0, .004, 0), (.02, .012, .02)), S_, 'stem', .008, part=i + 1); k = mix(p, t, .62); b.add(ball(k, (.0175, .0045, .0175)), S_, 'veil', .003, part=i + 1)
        b.add(ball(t + A(0, .001, 0), (q, .034, q)), C_, 'cap', .004, part=i + 1); b.add(ball(t + A(0, -.026, 0), (q * .97, .027, q * .97)), C_, 'gill', .003, cut=True, part=i + 1); b.add(seg(mix(p, t, .35), t + A(0, .012, 0), .0092, .013), C_, 'stem', .006, part=i + 1)
        for e in range(7): a = e * .9 + i; d = q * (.3 + (e % 3) * .24); b.add(ball(t + cs(a, d, .034 * np.sqrt(max(0, 1 - (d / q) ** 2))), .0052 + (e % 2) * .0018), C_, 'wart', .002, part=i + 1)
        for e in range(5): a = e * 1.257 + i; c = t + cs(a, q * .95, -.003); b.horn([c, c + A(0, -.008, 0), c + A(0, -.017 - .006 * (e % 2), 0)], [.0016, .0013, .0022], C_, 'drip', 4, 1)
        b.add(ball(t + A(0, -.004, 0), q * .0), C_, 'gill', .001, part=i + 1) if False else None
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#8b8672', '#a29c82', '#625d50', 26, .24); S.lay('#4f5a4a', S.m('cap')); C = np.stack([np.hypot(x - t[0], z - t[2]) / q for _, t, q in CAP]); d = C.min(0); S.lay('#7b8060', S.m('cap') * smooth(.75, .1, d) * .85); S.lay('#2e3a33', S.m('cap') * smooth(.7, 1, d) * .7); S.lay('#98937a', S.m('wart') * .8)
        k = C.argmin(0); th = np.arctan2(z - np.array([t[2] for _, t, _ in CAP])[k], x - np.array([t[0] for _, t, _ in CAP])[k]); S.lay('#5f8f74', S.m('gill')); S.lay('#b8e0b4', S.m('gill') * smooth(.0, .8, np.sin(th * 34)) * .8); S.lay('#284038', S.m('gill') * smooth(.0, -.8, np.sin(th * 34)) * .8); S.lay('#9dc7a4', S.m('drip')); S.lay('#3b3229', S.m('root')); S.lay('#5a4c3a', S.m('root') * smooth(.5, .7, n2)); S.lay('#8f8568', S.m('bone')); S.lay('#4a3a26', S.m('bone') * smooth(.4, .65, n2) * .8); hard(S, 'teeth', '#a59872'); S.lay('#2c2a20', smooth(.018, 0, y) * .6); last(S)
    b.paint = paint; return b

# ---------- resin reed. The pods hang like something wrapped up for later, and if the light is behind them you can see what
def resin():
    b = Beast('resin', 256, .0042, 6500, 1000, .010); b.scale = .7; B = b.bone; Y = [0, .22, .44, .66, .88, 1.04]; c = lambda y: A(.012 * np.sin(y * 9), y, (.1 * y if y < .5 else .05 - (y - .5) * .26))
    for i in range(5): B(f'K{i}', c(Y[i]), c(Y[i + 1]), (0, 0, 1))
    PD = []
    for i in range(4): w = i * 1.7; y = .34 + i * .16; p = cs(w, .16, y - .006); PD.append((w, y, p)); B(f'P{i}', p, p - A(0, .18, 0))
    bn = lambda y: f'K{min(4, max(0, int(np.searchsorted(Y, y) - 1)))}'
    for i in range(9):
        y0, y1 = i * .11, i * .11 + .11; r = .036 - i * .0032; b.add(seg(c(y0), c(y1), r, r * .84), bn((y0 + y1) / 2), 'bark', .006); b.add(ball(c(y0) + A(0, .004, 0), (r * 1.22, .0105, r * 1.22)), bn(y0 + .01), 'bark', .005)
        if i: a = i * 2.2; q = c(y0); b.horn([q + cs(a, r * .8), q + cs(a, r + .018, .010), q + cs(a, r + .032, .034)], [.0062, .0046, 0], bn(y0 + .01), 'thorn', 5, 2)
    b.add(cord([c(.96), c(1.02) + A(0, .01, -.03), c(1.04) + A(.01, .0, -.08)], [.010, .006, .001], 4), 'K4', 'bark', .006)
    for i, (w, y, p) in enumerate(PD):
        q = c(y); m = mix(q, p, .5) + A(0, .034, 0); b.add(cord([q, m, p + A(0, .012, 0)], [.0135, .0098, .0078], 4), bn(y), 'bark', .010); k = i + 1; b.parts[k] = .0034; P = f'P{i}'
        b.add(cord([p, p - A(0, .025, 0), p - A(0, .065, 0), p - A(0, .105, 0), p - A(0, .145, 0), p - A(0, .178, 0)], [.0095, .026, .043, .047, .031, .007], 4), P, 'pod', .004, part=k)
        # curled up inside: a back, a head, two knees
        o = cs(w + .6); s_ = cs(w + .6 + PI / 2); b.add(cord([p + o * .034 - A(0, .052, 0), p + o * .040 - A(0, .082, 0), p + o * .036 - A(0, .114, 0), p + o * .018 - A(0, .138, 0)], [.010, .012, .0115, .009], 4), P, 'seed', .006, part=k); b.add(ball(p + o * .026 + s_ * .016 - A(0, .050, 0), .0165), P, 'seed', .006, part=k); b.add(seg(p + o * .026 + s_ * .026 - A(0, .110, 0), p + o * .020 + s_ * .034 - A(0, .084, 0), .0072, .0068), P, 'seed', .005, part=k)
        for e in range(5): a = e * 1.257 + i; b.sheet(lambda u, v, a=a, p=p: p + A(0, .002, 0) + cs(a, .010 + .040 * v ** .7 + .004 * np.sin(v * 5), -.072 * v) + cs(a + PI / 2, (u - .5) * .034 * np.sin(min(1, .3 + v) * PI) ** .7), 2, 4, P, 'husk')
        for e in range(2): a = w + .9 + e * 2.2; b.sheet(lambda u, v, a=a, q=q, y=y: q + cs(a, .02 + .20 * v, .02 + .09 * np.sin(v * 2.6)) + cs(a + PI / 2, (u - .5) * .055 * np.sin(v ** .7 * PI) ** .8, -.012 * abs(u - .5) * 2 + .006 * np.sin(v * 14)), 3, 7, bn(y), 'leaf')
        b.horn([p - A(0, .172, 0), p - A(0, .186, 0), p - A(0, .197, 0)], [.0035, .0048, .001], P, 'drip', 5, 2)
    for i in range(11): a = i * .571; r = .21 + (i % 3) * .05; b.sheet(lambda u, v, a=a, r=r, i=i: cs(a, .02 + r * v, .01 + (.13 + (i % 2) * .04) * np.sin(v * 2.9)) + cs(a + PI / 2, (u - .5) * .040 * (1 - v) ** .6, -.010 * abs(u - .5)), 2, 6, 'K0', 'leaf')
    for i in range(7): a = i * .9; b.add(cord([cs(a, .01, .02), cs(a + .1, .06, .012), cs(a, .12 + .02 * (i % 2), .0)], [.018, .011, .002], 4), 'K0', 'bark', .01)
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#4b3c2c', '#625039', '#2e251c', 16, .34); S.lay('#221a13', S.m('bark') * smooth(.5, .68, fbm(p * A(1, .2, 1), 90, 3, 5)) * .7); S.lay('#8a7450', S.m('bark') * smooth(.1, .8, S.cav) * .5); hard(S, 'thorn', '#6a5638')
        S.lay('#6e3a1a', S.m('pod')); S.lay('#96602a', S.m('pod') * smooth(.45, .7, n1) * .8); S.lay('#3c180c', S.m('pod') * veins(p, 34, 7, .05) * .8); S.lay('#2a110b', S.m('seed') * .88); S.lay('#55291a', S.m('seed') * smooth(.1, .8, S.cav) * .6); S.lay('#4a4027', S.m('husk')); S.lay('#6f6238', S.m('husk') * smooth(.4, .7, n2)); S.lay('#41442c', S.m('leaf')); S.lay('#625a36', S.m('leaf') * smooth(.5, .7, n1) * .8); S.lay('#3a2a1c', S.m('leaf') * smooth(.58, .7, fbm(p, 40, 3, 8)) * .8); S.lay('#e0a040', S.m('drip')); last(S)
    b.paint = paint; return b
