"""Small life, water and air."""
from kit import *
PI = np.pi; X2 = ((-1, 'L'), (1, 'R'))
# ---------- rat. Somebody grew an ear on it for somebody, and nobody came to collect
def rat():
    b = Beast('rat', 256, .0016, 6500, 800, .004); b.scale = .3; B = b.bone; B('HIP', (0, .047, .035), (0, .042, .10)); B('CH', (0, .050, -.045), (0, .047, .035)); B('HD', (0, .052, -.065), (0, .044, -.135)); T_ = [(0, mix(.038, .007, (i / 7) ** .6), .10 + i * .034) for i in range(8)]
    for i in range(7): B(f'T{i}', T_[i], T_[i + 1])
    b.fine = lambda c: np.where(c[:, 2] < -.07, 3, np.where((c[:, 1] > .088), 3, 1))
    b.add(ball((0, .048, .050), (.038, .040, .052)), 'HIP', 'fur', .01); b.add(ball((0, .049, -.005), (.031, .034, .05)), 'CH', 'fur', .02); b.add(ball((0, .050, -.048), (.026, .030, .030)), 'CH', 'fur', .014); b.add(ball((0, .055, -.088), (.022, .0205, .030)), 'HD', 'fur', .012); b.add(seg((0, .052, -.10), (0, .0455, -.133), .0145, .0062), 'HD', 'fur', .010); b.add(ball((0, .0455, -.1375), .0042), 'HD', 'pink', .002); b.add(seg((0, .044, -.100), (0, .0385, -.122), .009, .004), 'HD', 'fur', .006)
    for i in range(6): b.add(cord([(-.026, .046, -.03 + i * .010), (-.022, .070, -.033 + i * .010), (0, .083, -.035 + i * .010), (.022, .070, -.033 + i * .010), (.026, .046, -.03 + i * .010)], .0024, 3), 'CH', 'fur', .004)
    for i in range(7): r = .0070 - i * .0008; b.add(seg(T_[i], T_[i + 1], r, r - .0007), f'T{i}' if i else ('HIP', 'T0'), 'pink', .004); [b.add(ball(mix(A(*T_[i]), A(*T_[i + 1]), q), (r * 1.1, r * 1.1, .0018)), f'T{i}', 'pink', .0014) for q in (.15, .5, .85)]
    for s, q in X2:
        b.add(ball((s * .0165, .0625, -.100), .0058), 'HD', 'fur', .004); b.orb((s * .0182, .0625, -.1025), .0050, 'HD', 'eye', 8); b.sheet(lambda u, v, s=s: (s * (.012 + .019 * v + .004 * np.sin(u * 3.1) * v), .070 + .024 * v * np.sin((u * .8 + .1) * PI), -.080 + (u - .5) * .022 * (1 - v * .2) + .006 * v - .006 * np.sin(u * PI) * v), 5, 3, 'HD', 'pink')
        for i in range(4): b.horn([(s * .006, .045 + i * .0015, -.128), (s * .026, .046 + i * .006, -.128 + i * .002), (s * .046, .040 + i * .010, -.118 + i * .004)], [.0005, .0004, 0], 'HD', 'hair', 3, 2)
        b.horn([(s * .0018, .0415, -.131), (s * .0019, .036, -.1335), (s * .0014, .029, -.131)], [.0017, .0015, .0006], 'HD', 'tooth', 4, 2)
        for n, z, kz, par in (('F', -.040, .010, 'CH'), ('H', .062, -.018, 'HIP')):
            h = A(s * .022, .040, z); k = A(s * .034, .026, z + kz); a = A(s * .030, .009, z + (.004 if n == 'F' else .020)); f = A(s * .032, .003, z - .014 if n == 'F' else z - .006); U, D, P = n + 'U' + q, n + 'D' + q, n + 'P' + q; B(U, h, k, (0, 0, 1 if n == 'F' else -1)); B(D, k, a, (0, 0, 1)); B(P, a, f); b.add(seg(h, k, .0125 if n == 'F' else .019, .0070, bulge=.003), (par, U), 'fur', .008); b.add(seg(k, a, .0068, .0038), D, 'fur', .004); b.add(seg(a, f, .0038, .0040), P, 'pink', .003)
            for i in range(4): e = i - 1.5; t = f + A(e * .0052, -.001, -.010 + abs(e) * .002); b.add(seg(f + A(e * .002, 0, 0), t, .0019, .0014), P, 'pink', .0015); b.horn([t, t + A(0, .0004, -.003), t + A(0, -.0015, -.0055)], [.0011, .0009, 0], P, 'claw', 4, 1)
    # the ear
    E_ = lambda u, v, w: (w, .086 + v, .012 + u); b.add(cord([E_(-.012, .010, .002), E_(-.016, .026, .003), E_(-.006, .040, .004), E_(.010, .038, .004), E_(.017, .024, .003), E_(.010, .008, .002), E_(.002, -.002, .001)], [.0032, .0040, .0042, .0040, .0036, .0036, .0044], 5), 'CH', 'lobe', .0035); b.add(ball(E_(.001, .016, 0), (.0042, .020, .014)), 'CH', 'lobe', .005); b.add(cord([E_(-.006, .024, .004), E_(.003, .030, .005), E_(.010, .024, .004), E_(.006, .012, .004)], .0024, 4), 'CH', 'lobe', .0025); b.add(ball(E_(-.003, .016, .0062), (.0042, .0075, .0055)), 'CH', 'lobe', .002, cut=True)
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#4d4134', '#65543f', '#2f2720', 40, .3); hair = fbm(p * A(1, 1, .18), 420, 2, 5); S.mul(.72 + .56 * hair * S.m('fur') + .28 * (1 - S.m('fur'))); bald = smooth(.55, .68, fbm(p, 26, 3, 50)) * S.m('fur'); q = np.linalg.norm((p - A(0, .084, .012)) / A(.030, .02, .034), axis=1); bald = np.maximum(bald, smooth(1.25, .8, q)) * S.m('fur'); S.lay('#8d6355', bald * .85); S.lay('#5e2a30', bald * veins(p, 110, 5, .04) * .6); S.lay('#6a2b25', S.m('fur') * smooth(.66, .74, fbm(p, 34, 3, 90)) * .8)
        S.lay('#8b6459', S.m('pink')); S.lay('#a98072', S.m('pink') * smooth(.1, .8, S.cav) * .6); S.lay('#4f302c', S.m('pink') * smooth(.5, .7, n2) * .6); S.lay('#a67f6c', S.m('lobe')); S.lay('#7c4a42', S.m('lobe') * smooth(.1, -.6, S.cav) * .7); d = np.abs(q - .80); S.lay('#2a1714', smooth(.05, .02, d) * (np.sin(np.arctan2(x, z - .012) * 13) > .3) * S.m('fur') * .9); S.lay('#77695a', S.m('fur') * smooth(0, -.8, S.n[:, 1]) * .5); S.lay('#8a8272', S.m('hair')); hard(S, 'tooth', '#a8853c', 300); S.lay('#3a3028', S.m('claw')); eyes(S, '#1a0506', '#e0c0b0'); last(S, edge=.15)
    b.paint = paint; return b

def _spider(name, size, tris, big):
    b = Beast(name, size, .0009, tris, 620 if big else 420, .0016); b.scale = .1; B = b.bone; Y = .022; m = 'shell'; B('CE', (0, Y, .004), (0, Y, -.03)); B('AB', (0, Y + .005, .008), (0, Y + .006, .064)); b.add(ball((0, Y + .002, -.012), (.0125, .0090, .0165)), 'CE', m, .002); b.add(ball((0, Y + .0055, -.021), (.0085, .0068, .0085)), 'CE', m, .003); b.add(seg((0, Y + .003, .002), (0, Y + .006, .012), .0040, .0044), ('CE', 'AB'), m, .002); b.add(ball((0, Y + .013, .034), (.0205, .0185, .0265)), 'AB', 'ab', .003); b.add(ball((0, Y + .007, .058), (.0065, .006, .007)), 'AB', 'ab', .004)
    for i in range(5): b.add(cord([(0, Y + .010, -.012), (.011 * np.cos(i * 1.257 + .3), Y + .006, -.012 + .014 * np.sin(i * 1.257 + .3))], [.002, .001], 2), 'CE', m, .002, cut=True)
    for s in (-1, 1): b.horn([(s * .002, Y + .006, .062), (s * .003, Y + .006, .069)], [.0016, .0010], 'AB', m, 5, 1)
    for s, q in X2:
        B('FG' + q, (s * .004, Y, -.027), (s * .004, Y - .012, -.033)); b.add(seg((s * .0042, Y + .001, -.0265), (s * .0050, Y - .0065, -.0335), .0040, .0030), 'FG' + q, m, .001); b.horn([(s * .005, Y - .006, -.0335), (s * .0042, Y - .0115, -.0335), (s * .0022, Y - .0145, -.0305)], [.0017, .0012, 0], 'FG' + q, 'fang', 5, 2); b.add(cord([(s * .0068, Y + .001, -.026), (s * .0125, Y + .004, -.036), (s * .0092, Y - .008, -.045)], [.0020, .0018, .0012], 4), 'CE', m, .0012)
        for (x, y, z, r) in ((.0030, .0078, -.0285, .0024), (.0078, .0076, -.0252, .0018), (.0055, .0106, -.0228, .0015), (.0098, .0062, -.0205, .0013)): b.orb((s * x, Y + y, z), r, 'CE', 'eye', 7)
        for j in range(4):
            an = [-.95, -.32, .34, .98][j]; R_ = [.082, .068, .068, .086][j]; h = A(s * .0105, Y + .001, -.018 + j * .0058); f = A(s * np.cos(an) * R_, .0004, np.sin(an) * R_); k = mix(h, f, .36) + A(0, .034 + (.010 if big else 0), 0); U, D = f'U{j}{q}', f'D{j}{q}'; B(U, h, k, (0, 1, 0)); B(D, k, f, (0, 1, 0)); r = .0030 if big else .0026; b.add(seg(h, k, r * 1.1, r * .78, bulge=r * .25), U, 'leg', .0012); b.add(ball(k, r * .95), U, 'leg', .0008); n = mix(k, f, .55) + A(s * np.cos(an), .25, np.sin(an)) * .004; b.add(seg(k, n, r * .76, r * .58), D, 'leg', .0008); b.add(ball(n, r * .68), D, 'leg', .0006); b.add(seg(n, f, r * .50, r * .20), D, 'leg', .0006)
            for i in range(9 if big else 4): t = .12 + i * (.095 if big else .2); c = mix(k, f, t) + A(s * np.cos(an), .25, np.sin(an)) * .004 * (1 - abs(t - .5) * 2); b.horn([c, c + A(s * .0026 * (-1) ** i, .0045, .0022 * (-1) ** (i // 2))], [.00045, 0], D, 'hair', 3, 1)
    if big:  # what it wears on its back is not a pattern
        F = lambda x, z, u: (x, Y + .013 + .0185 * np.sqrt(max(.05, 1 - (x / .0205) ** 2 - ((z - .034) / .0265) ** 2)) + u, z); b.add(ball(F(0, .034, -.0035), (.0112, .0052, .0155)), 'AB', 'skull', .002)
        for s in (-1, 1): b.add(ball(F(s * .0046, .031, .0022), (.0034, .0026, .0036)), 'AB', 'hole', .0008, cut=True); b.add(ball(F(s * .0072, .0375, .0002), (.0024, .0016, .0020)), 'AB', 'skull', .001)
        b.add(ball(F(0, .0378, .0022), (.0012, .0018, .0026)), 'AB', 'hole', .0005, cut=True)
        for i in range(6): b.add(seg(F((i - 2.5) * .0019, .0425, .0008), F((i - 2.5) * .0019, .0462, .0006), .00085, .0008), 'AB', 'skull', .0003)
        for i in range(60): a = i * 2.4; z = .012 + (i % 20) * .0024; x = .0205 * np.cos(a) * np.sqrt(max(.02, 1 - ((z - .034) / .0265) ** 2)); y = .0185 * np.sin(a) * np.sqrt(max(.02, 1 - ((z - .034) / .0265) ** 2)); c = A(x, Y + .013 + y, z); o = unit(A(x, y, .004)); (o[1] > .55 and abs(x) < .011) or b.horn([c, c + o * .006 + A(0, 0, .002)], [.0005, 0], 'AB', 'hair', 3, 1)
    def paint(S):
        p = S.p; x, y, z = p.T
        if big: n1, n2, n3 = under(S, '#a39c8c', '#bab29d', '#77706a', 60, .2, '#6a3a4a', 160, .7)
        else: n1, n2, n3 = under(S, '#3a2e24', '#56432f', '#1f1813', 90, .34)
        S.lay('#8b4d44' if big else '#1a1410', S.m('leg') * smooth(.3, .9, np.sin(np.hypot(x, z) * 330)) * .6)
        if big: S.lay('#c8bd9c', S.m('skull')); S.lay('#8a5a4a', S.m('skull') * smooth(.5, .7, n2) * .5); S.lay('#160a0a', S.m('hole')); S.lay('#7e3a3a', S.m('ab') * smooth(.55, .75, fbm(p, 120, 3, 4)) * .55)
        else: S.lay('#8a6a40', S.m('ab') * (np.sin(np.abs(x) * 420 + z * 260) > .55) * smooth(0, .6, S.n[:, 1]) * .7)
        S.lay('#d8d0c0' if big else '#6b5638', S.m('hair')); S.lay('#2a0f0c', S.m('fang')); eyes(S, '#120507' if big else '#050505'); last(S, edge=.12)
    b.paint = paint; return b
def spider(): return _spider('spider', 128, 2600, False)
def widow(): return _spider('widow', 384, 6500, True)

# ---------- roach. Steered by wire for a summer, to find people under rubble. The wire is still live
def roach():
    b = Beast('roach', 256, .0017, 5200, 620, .0035); b.scale = .2; B = b.bone; B('BOD', (0, .026, .0), (0, .026, .11)); B('HD', (0, .028, -.08), (0, .024, -.11)); b.sharp = dict(board=.0002, chip=.0002, cell=.0002); b.add(ball((0, .019, .010), (.052, .0145, .098)), 'BOD', 'belly', .004)
    for i in range(7): b.add(cord([(-.052 + .002 * i, .020, -.035 + i * .019), (0, .0035, -.032 + i * .019), (.052 - .002 * i, .020, -.035 + i * .019)], .0016, 4), 'BOD', 'belly', .003)
    b.add(ball((0, .034, -.065), (.050, .0175, .030)), 'BOD', 'shell', .003); b.add(ball((0, .030, -.080), (.056, .005, .020)), 'BOD', 'shell', .006); b.add(ball((0, .0255, -.096), (.022, .0140, .016)), 'HD', 'shell', .003)
    for s, q in X2:
        b.parts[1 if s < 0 else 2] = .0019; b.add(cord([(s * .020, .0395, -.042), (s * .024, .0425, .0), (s * .022, .0385, .050), (s * .012, .030, .112)], [.026, .0345, .0325, .008], 5, flat=((0, 1, 0), .56)), 'BOD', 'wing', .003, part=1 if s < 0 else 2); b.horn([(s * .010, .022, .104), (s * .017, .026, .122), (s * .024, .030, .138)], [.0028, .0020, .0004], 'BOD', 'leg', 5, 2); b.orb((s * .0165, .0275, -.103), .0064, 'HD', 'eye', 8); b.horn([(s * .006, .017, -.106), (s * .007, .010, -.114), (s * .002, .006, -.113)], [.0026, .0022, 0], 'HD', 'leg', 5, 2)
        B('AN' + q, (s * .011, .030, -.106), (s * .055, .048, -.19)); B('AT' + q, (s * .055, .048, -.19), (s * .075, .034, -.26)); b.horn([(s * .011, .030, -.106), (s * .030, .050, -.15), (s * .055, .050, -.19)], [.0019, .0013, .0010], 'AN' + q, 'leg', 4, 3); b.horn([(s * .055, .050, -.19), (s * .070, .042, -.23), (s * .078, .030, -.265)], [.0010, .0007, .0003], 'AT' + q, 'leg', 4, 2)
        for j in range(3):
            h = A(s * .034, .018, -.048 + j * .036); f = A(s * (.105 + j * .008), .0008, -.080 + j * .082); k = A(s * .072, .044, -.058 + j * .050); U, D = f'U{j}{q}', f'D{j}{q}'; B(U, h, k, (0, 1, 0)); B(D, k, f, (0, 1, 0)); b.add(seg(h, k, .0078, .0046, bulge=.002, flat=((0, 0, 1), 1.4)), ('BOD', U), 'leg', .004); n = mix(k, f, .66) + A(0, .004, 0); b.add(seg(k, n, .0044, .0030), D, 'leg', .002); b.add(seg(n, f, .0024, .0012), D, 'leg', .0015)
            for i in range(6): c = mix(k, n, .15 + i * .15); b.horn([c, c + A(s * .005, .004 * (-1) ** i, .006 * (-1) ** i)], [.0010, 0], D, 'hair', 3, 1)
    bx = lambda x0, x1, y0, y1, z0, z1: ([(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)], [[0, 1, 3], [0, 3, 2], [4, 7, 5], [4, 6, 7], [0, 5, 1], [0, 4, 5], [2, 3, 7], [2, 7, 6], [0, 2, 6], [0, 6, 4], [1, 7, 3], [1, 5, 7]])
    def box(*a, m='board'): V, F = bx(*a); V = np.array(V, float); F = np.array(F); b.piece(V[F].reshape(-1, 3), np.arange(36).reshape(-1, 3), 'BOD', m)
    box(-.017, .017, .0595, .0615, -.030, .046); box(-.010, .006, .0615, .0655, -.020, -.004, m='chip'); box(-.011, .011, .0615, .0685, .012, .036, m='cell'); b.horn([(.013, .061, .044), (.016, .085, .060), (.013, .104, .088)], [.0009, .0007, .0005], 'BOD', 'wire', 4, 3)
    for s in (-1, 1): b.horn([(s * .010, .061, -.028), (s * .013, .070, -.060), (s * .011, .046, -.092), (s * .0105, .033, -.105)], [.0009] * 4, 'BOD', 'wire' if s < 0 else 'wire2', 4, 3)
    for z in (-.022, .038): b.add(cord([(-.050, .030, z), (-.030, .060, z), (0, .0625, z), (.030, .060, z), (.050, .030, z)], .0016, 3), 'BOD', 'chip', .0006)
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#3b2415', '#5a3a1f', '#201209', 30, .3); w = S.m('wing'); S.lay('#4a2a14', w); S.lay('#7a4c22', w * smooth(.2, .8, np.sin(np.abs(x) * 900 + z * 60)) * .5); S.lay('#8a6434', S.m('shell') * smooth(.038, .050, np.abs(x)) * .8); S.lay('#1a0e08', S.m('shell') * smooth(.022, .012, np.abs(np.abs(x) - .018)) * (z > -.09) * .7); S.lay('#8f6f48', S.m('belly')); S.lay('#4a301c', S.m('belly') * smooth(.1, -.6, S.cav) * .8); S.lay('#4b2c16', S.m('leg')); S.lay('#2a170c', S.m('hair'))
        S.lay('#16302a', S.m('board')); S.lay('#6e5c30', S.m('board') * ((np.abs(np.sin(x * 900)) > .93) | (np.abs(np.sin(z * 620)) > .95)) * .8); S.lay('#17181a', S.m('chip')); S.lay('#4a4e50', S.m('cell')); S.lay('#6a2a20', S.m('cell') * (z < .018)); S.lay('#8c2a1e', S.m('wire')); S.lay('#2b2d30', S.m('wire2')); eyes(S); last(S, edge=.16)
    b.paint = paint; return b

# ---------- longback. Every plate is a back
def worm():
    b = Beast('worm', 384, .0027, 9000, 1500, .006); b.scale = .3; B = b.bone; N = 16; D = .062; r = np.random.default_rng(7)
    for i in range(N): B(f'S{i}', (0, .03, (i - .5) * D), (0, .03, (i + .5) * D))
    for i in range(N):
        z = i * D; w = .034 - .016 * abs(i / N - .45) - (.008 if i > N - 3 else 0); S_ = f'S{i}'; b.add(ball((0, .022, z), (w * .80, .0125, .034)), S_, 'belly', .006); b.add(ball((0, .0335, z + .004), (w * 1.08, w * .50, .030)), S_, 'plate', .003); b.add(ball((0, .034, z + .030), (w * 1.12, w * .46, .009)), S_, 'plate', .004)
        if 0 < i < N - 1:  # a spine down the middle of each, and the shoulder blades to either side
            for k in range(4): b.add(ball((0, .0335 + w * .48, z - .016 + k * .012), (.0026, .0026, .0036)), S_, 'knob', .003)
            for s in (-1, 1): b.add(ball((s * w * .48, .0335 + w * .40, z + .002), (w * .24, .0035, .014), turn((0, 1, 0), s * 16)), S_, 'knob', .004); b.horn([(s * w * .98, .036, z + .018), (s * w * 1.24, .038, z + .032), (s * w * 1.34, .037, z + .044)], [.0042, .003, 0], S_, 'claw', 5, 1)
        for s, q in X2:
            last_ = i == N - 1; h = A(s * w * .78, .022, z); m = A(s * (w + .020), .048, z + .004 + last_ * .02); f = A(s * (w + .045), .001, z + .012 + last_ * .07); k = mix(m, f, .62) + A(s * .004, 0, 0); G = f'G{i}{q}'; B(G, h, f, (0, 1, 0)); b.add(seg(h, m, .0044, .0030), (S_, G), 'leg', .003); b.add(seg(m, k, .0031, .0021), G, 'leg', .002); b.horn([k, mix(k, f, .6) + A(s * .002, 0, 0), f], [.0022, .0015, 0], G, 'claw', 5, 1)
    H = 'S0'; b.add(ball((0, .030, -.046), (.027, .0125, .025)), H, 'plate', .004); b.add(ball((0, .026, -.066), (.013, .006, .010)), H, 'plate', .006); w = .027
    for s, q in X2:
        B('AN' + q, (s * .012, .03, -.064), (s * .066, .036, -.18)); B('FG' + q, (s * .024, .02, -.05), (s * .006, .011, -.100)); b.horn([(s * .012, .030, -.064), (s * .032, .048, -.10), (s * .050, .050, -.14), (s * .066, .036, -.18)], [.0030, .0022, .0016, .0005], 'AN' + q, 'leg', 5, 3); b.add(cord([(s * .022, .020, -.046), (s * .030, .016, -.070), (s * .020, .013, -.090)], [.0074, .0062, .0040], 4), 'FG' + q, 'leg', .003); b.horn([(s * .020, .013, -.088), (s * .012, .011, -.099), (s * .002, .010, -.103)], [.0038, .0026, 0], 'FG' + q, 'claw', 6, 2)
        for e in range(4): b.orb((s * (.012 + e * .0036), .0395 - e * .0026, -.060 + e * .006), .0023, H, 'eye', 6)
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#6c5546', '#856954', '#46362d', 26, .28, '#4a2436', 60, .6); S.lay('#3a2a22', S.m('plate') * smooth(.3, .9, np.abs(((z + .031) % .062) / .062 - .5) * 2) * .75); S.lay('#a08066', S.m('knob') * smooth(0, .8, S.cav) * .7); S.lay('#7b4a40', S.m('plate') * smooth(.55, .75, n1) * .6); S.lay('#8c6a50', S.m('belly')); S.lay('#8a3a2c', S.m('leg')); S.lay('#b3603f', S.m('leg') * smooth(.4, .7, n2) * .5); hard(S, 'claw', '#1f1712'); i = np.round(z / .062).astype(int)
        for k in (4, 9, 13): S.lay('#2a3550', (i == k) * S.m('plate') * (np.abs(x - .009) < .008) * (np.sin(z * 900) > .1) * (np.sin(x * 1700) > -.5) * .7)  # somebody's tattoo
        eyes(S); last(S)
    b.paint = paint; return b

# ---------- hopper. You can see what it has eaten, and sometimes it can see you
def hop():
    b = Beast('hop', 256, .0017, 5500, 620, .005); b.scale = .25; B = b.bone; B('BOD', (0, .045, .0), (0, .03, .08)); B('HD', (0, .042, -.045), (0, .035, -.098)); B('SAC', (0, .028, -.045), (0, .022, -.09)); b.fine = lambda c: np.where(c[:, 2] < -.05, 2, 1)
    b.add(ball((0, .046, .0), (.058, .038, .052)), 'BOD', 'skin', .01); b.add(ball((0, .036, .045), (.040, .027, .036)), 'BOD', 'skin', .018); b.add(ball((0, .0425, -.060), (.046, .0235, .036)), 'HD', 'skin', .014); b.add(ball((0, .020, .0), (.046, .014, .046)), 'BOD', 'glass', .010); b.add(ball((0, .0245, -.068), (.030, .012, .024)), 'SAC', 'glass', .006); b.add(cord([(-.046, .038, -.064), (-.030, .0345, -.090), (0, .0335, -.0985), (.030, .0345, -.090), (.046, .038, -.064)], .0020, 4), 'HD', 'mouth', .0015, cut=True)
    for i in range(22): a = (i * .618 % 1 - .5) * 2.4; z = -.04 + (i % 11) * .0085; q = np.sqrt(max(.1, 1 - (z / .062) ** 2)); b.add(ball((np.sin(a) * .058 * q, .046 + np.cos(a) * .038 * q, z), .0038 + (i % 3) * .0014), 'BOD', 'wart', .003)
    for s in (-1, 1): b.add(cord([(s * .030, .062, -.05), (s * .034, .078, -.01), (s * .026, .066, .045)], [.005, .006, .003], 4), 'BOD', 'wart', .006)
    for s, q in X2:
        for (x, y, z, r) in ((.0295, .0630, -.064, .0128), (.0415, .0520, -.052, .0072), (.0180, .0600, -.080, .0056)): b.add(ball((s * x, y, z), r * 1.08), 'HD', 'skin', .004); b.orb((s * (x + .0032), y + .0026, z - .0045), r * .86, 'HD', 'eye', 10)
        b.add(ball((s * .006, .0415, -.0955), .0016), 'HD', 'mouth', .001, cut=True)
        h, k, a, f = A(s * .032, .034, .046), A(s * .088, .056, .002), A(s * .062, .016, .060), A(s * .084, .003, .022); B('TH' + q, h, k, (s, 1, 0)); B('SH' + q, k, a, (s, 1, 0)); B('FT' + q, a, f); b.add(seg(h, k, .0165, .0112, bulge=.006), ('BOD', 'TH' + q), 'skin', .008); b.add(seg(k, a, .0108, .0066, bulge=.003), 'SH' + q, 'skin', .004); b.add(seg(a, f, .0066, .0050), 'FT' + q, 'skin', .004)
        for i in range(4): t = f + A(s * .004 + (i - 1.5) * .0125, -.001, -.032 + abs(i - 1.5) * .005); b.add(seg(f, t, .0030, .0017), 'FT' + q, 'skin', .002); b.add(ball(t, (.0034, .0024, .0034)), 'FT' + q, 'skin', .001)
        b.sheet(lambda u, v, f=f, s=s: f + A((s * .004 + (u * 3 - 1.5) * .0125) * v, .0002, (-.027 + abs(u * 3 - 1.5) * .004 + .005 * abs(np.sin(u * 3 * PI))) * v), 9, 2, 'FT' + q, 'web')
        h, k, f = A(s * .040, .034, -.036), A(s * .070, .030, -.030), A(s * .064, .003, -.062); B('UA' + q, h, k, (s, 1, 0)); B('FA' + q, k, f, (s, 1, 0)); b.add(seg(h, k, .0120, .0086, bulge=.002), ('BOD', 'UA' + q), 'skin', .006); b.add(seg(k, f, .0084, .0048, bulge=.0015), 'FA' + q, 'skin', .004)
        for i in range(4): t = f + A((i - 1.5) * .0088, -.001, -.016 + abs(i - 1.5) * .003); b.add(seg(f, t, .0028, .0017), 'FA' + q, 'skin', .0016); b.add(ball(t, .0026), 'FA' + q, 'skin', .001)
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#5f6350', '#7b7a5c', '#3f4438', 34, .26, '#4a2c3e', 60, .5); S.lay('#2c3328', S.m('skin') * smooth(.55, .66, fbm(p, 30, 3, 12)) * smooth(-.2, .5, S.n[:, 1]) * .85); S.lay('#8a6a4a', S.m('wart') * .7); g = np.clip(S.m('glass') + smooth(-.2, -.8, S.n[:, 1]) * S.m('skin') * .7, 0, 1); S.lay('#a88f80', g * .85); S.lay('#6b2230', g * smooth(.018, .010, np.linalg.norm((p - A(.008, .01, -.012)) * A(1, .3, 1), axis=1)) * .85); S.lay('#3a2a1e', g * smooth(.022, .014, np.linalg.norm((p - A(-.012, .01, .016)) * A(1, .3, 1), axis=1) + n2 * .006) * .8); S.lay('#5e3a44', g * veins(p, 90, 9, .05) * .7); S.lay('#2a1a18', S.m('mouth')); S.lay('#77684e', S.m('web')); S.lay('#a8802c', S.m('eye')); S.lay('#3a1c08', S.m('eye') * smooth(.45, .7, n2) * .6)
        k = np.linalg.norm([(np.abs(x) - a) for a in (0,)], axis=0); d = S.n @ unit((0, .25, -1)); S.lay('#070605', S.m('eye') * smooth(.60, .68, np.abs(S.n[:, 0]) * .62 + d * .78)); S.lay('#e8e0c8', S.m('eye') * smooth(.965, .985, S.n @ unit((0, .8, -.5)))); last(S, edge=.15)
    b.paint = paint; return b

# ---------- eel. It has somebody's teeth
def eel():
    b = Beast('eel', 512, .0068, 8500, 1300, .03); B = b.bone; N = 14; D = .14; W = lambda f: max(.15 * np.sin(min(1, f * 1.5 + .16) * PI / 2) ** .7 * (1 - f * .93) ** .55, .088 if f < .3 else 0); b.fine = lambda c: np.where(c[:, 2] < .0, 4, 1); b.dense = lambda c: np.where(c[:, 2] < .02, 1.9, 1.)
    for i in range(N - 1): B(f'S{i}', (0, 0, i * D), (0, 0, (i + 1) * D))
    B('HD', (0, .01, .02), (0, .01, -.20)); B('JAW', (0, -.05, .0), (0, -.04, -.19)); Z = np.linspace(0, (N - 1) * D, 40)
    for i in range(39): f0, f1 = i / 39, (i + 1) / 39; b.add(seg((0, 0, Z[i]), (0, 0, Z[i + 1]), W(f0), W(f1), flat=((1, 0, 0), .90)), f'S{min(N - 2, int(f0 * (N - 1) + .5 / 39 * (N - 1)))}' if i else ('S0', 'HD'), 'skin', .02)
    R = W(0); b.add(ball((0, .012, -.03), (R * .98, R * .74, .09)), 'HD', 'skin', .03); b.add(ball((0, .026, -.11), (R * .78, R * .50, .085)), 'HD', 'skin', .03); b.add(ball((0, .020, -.165), (R * .46, R * .30, .045)), 'HD', 'skin', .03); b.add(ball((0, -.030, -.12), (R * .66, R * .30, .105)), 'HD', 'mouth', .012, cut=True)
    J = R; b.parts[1] = .0058; b.add(cord([(0, -J * .42, .01), (0, -J * .50, -.07), (0, -J * .42, -.15), (0, -J * .36, -.185)], [J * .62, J * .52, J * .36, J * .16], 4, flat=((0, 1, 0), .52)), 'JAW', 'skin', .02, part=1); b.add(ball((0, -J * .16, -.10), (J * .50, J * .20, .09)), 'JAW', 'mouth', .012, cut=True, part=1)
    for s in (-1, 1):
        for (x, y, z, r) in ((.064, .046, -.100, .0105), (.050, .046, -.138, .0062)): b.add(ball((s * x, y, z), r * 1.15), 'HD', 'mouth', .006, cut=True); b.orb((s * (x - r * .35), y - r * .2, z), r, 'HD', 'eye', 9)
        for i in range(5): z = .09 + i * .045; w = W(z / ((N - 1) * D)) * .9; b.add(cord([(s * w * .80, w * .62, z - .012), (s * w * 1.02, 0, z + .008), (s * w * .80, -w * .60, z - .004)], .0068, 4), 'S0' if z < .14 else 'S1', 'gill', .006, cut=True); b.add(cord([(s * w * .82, w * .64, z + .010), (s * w * 1.05, 0, z + .028), (s * w * .82, -w * .62, z + .016)], .0062, 4), 'S0' if z < .13 else 'S1', 'flap', .010)
        for i in range(8):  # a full set, and straighter than yours
            t = i / 7; a = t * 1.35; x = np.sin(a + .12) * R * .60; z = -.190 + (1 - np.cos(a)) * .105; w = (.0092, .0078, .0088, .0092, .0092, .0110, .0112, .0100)[i]; h = (.026, .022, .027, .021, .020, .018, .017, .016)[i]; up = .004 - .010 * t
            for (yy, d, bn) in ((up, -1, 'HD'), (-R * .34 - .002 * t, 1, 'JAW')):
                o = unit(A(np.cos(a) * s, 0, np.sin(a))); n = unit(A(np.sin(a) * s, 0, -np.cos(a))); c = A(s * x, yy, z + (.006 if d > 0 else 0)); V = []
                for (v, ww, th) in ((0, .70, .0050), (.55, .98, .0052), (1, .92, .0018)): q = c + A(0, d * h * v * (.85 if d > 0 else 1), 0); V += [q - o * w * ww * .5 - n * th * .5, q + o * w * ww * .5 - n * th * .5, q + o * w * ww * .5 + n * th * .5, q - o * w * ww * .5 + n * th * .5]
                F = [[j * 4 + e, j * 4 + (e + 1) % 4, j * 4 + 4 + (e + 1) % 4] for j in range(2) for e in range(4)] + [[j * 4 + e, j * 4 + 4 + (e + 1) % 4, j * 4 + 4 + e] for j in range(2) for e in range(4)] + [[8, 9, 10], [8, 10, 11]]; b.piece(V, F, bn, 'tooth')
        b.add(cord([(s * np.sin(a + .1) * R * .60, .010 - .007 * a, -.187 + (1 - np.cos(a)) * .105) for a in np.linspace(0, 1.4, 6)], .0095, 3), 'HD', 'gum', .008); b.add(cord([(s * np.sin(a + .1) * R * .58, -R * .36, -.180 + (1 - np.cos(a)) * .105) for a in np.linspace(0, 1.4, 6)], .0085, 3), 'JAW', 'gum', .008, part=1)
        for i in range(2): b.horn([(s * .03, -.0 - i * .03, -.195), (s * .06, -.02 - i * .04, -.225), (s * .075, -.06 - i * .05, -.215), (s * .07, -.10 - i * .04, -.19)], [.0055, .0042, .003, .0006], 'HD' if not i else 'JAW', 'skin', 5, 3)
    top = lambda u: W(u) * .96; fw = lambda v: {f'S{k}': np.clip(1 - np.abs(v[:, 2] / D - k - .5), 0, 1) + (1e-6) for k in range(N - 1)}
    b.sheet(lambda u, v: (.006 * np.sin(u * 50) * v, top(.22 + u * .77) * .92 + v * (.075 * (1 - u) + .040) * min(1, u * 5) ** .6 * (1 - .22 * abs(np.sin(u * 60))), (.22 + u * .78) * (N - 1) * D + v * .035), 60, 2, fw, 'fin'); b.sheet(lambda u, v: (.005 * np.sin(u * 40) * v, -top(.45 + u * .54) * .92 - v * .045 * min(1, u * 8), (.45 + u * .55) * (N - 1) * D + v * .03), 30, 1, fw, 'fin')
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#5b5a4e', '#77725e', '#3a3b37', 8, .26, '#4b2a3e', 15, .6); S.lay('#26282a', smooth(-.1, .7, S.n[:, 1]) * .7 * (S.m('skin'))); S.lay('#a08c7c', smooth(-.1, -.8, S.n[:, 1]) * S.m('skin') * .75); S.lay('#8a7a5c', S.m('skin') * smooth(.60, .70, fbm(p, 20, 3, 15)) * .6); S.lay('#1d1f20', S.m('skin') * smooth(.55, .7, fbm(p * A(1, 1, .5), 12, 3, 25)) * .6)
        S.lay('#5a1a1c', S.m('gill')); S.lay('#8f5a50', S.m('flap') * .6); S.lay('#8a4540', S.m('gum')); S.lay('#b87468', S.m('gum') * smooth(.1, .8, S.cav) * .6); S.lay('#2c0c0c', S.m('mouth')); S.lay('#b9ae8c', S.m('tooth')); S.lay('#7a6636', S.m('tooth') * smooth(.45, .7, n2) * .6); S.lay('#4a3c36', S.m('fin')); S.lay('#8c5a4a', S.m('fin') * smooth(.5, .95, np.sin(z * 130)) * .7); S.lay('#8e9088', S.m('eye')); S.lay('#c8c8bc', S.m('eye') * smooth(.6, .9, S.n @ unit((0, .6, -.6))))
        for (c, r) in (((.10, .02, .5), .03), ((-.09, .05, .8), .024), ((.05, .09, .33), .02)): d = np.linalg.norm(p - A(*c), axis=1); S.lay('#9b6a5c', smooth(.006, .002, np.abs(d - r)) * .8); S.lay('#3a1a1a', smooth(.004, .001, np.abs(d - r)) * (np.sin(np.arctan2(y, z - c[2]) * 12) > 0) * .8)
        last(S)
    b.paint = paint; return b

# ---------- kite. It was the company's bird, and it still keeps count of who has stopped moving
def kite():
    b = Beast('kite', 512, .0062, 9500, 1300, .018); B = b.bone; b.sharp = dict(cam=.0008, steel=.0008); b.fine = lambda c: np.where(c[:, 2] < -.27, 5, 1); b.dense = lambda c: np.where(c[:, 2] < -.25, 1.8, 1.); B('BOD', (0, 0, -.12), (0, 0, .2)); B('N1', (0, .012, -.24), (0, .002, -.13)); B('HD', (0, .018, -.34), (0, 0, -.53)); B('N2', (0, .018, -.34), (0, .012, -.24)); B('JAW', (0, .0, -.38), (0, -.008, -.505)); B('TL', (0, 0, .2), (0, .01, .52))
    b.add(ball((0, 0, -.03), (.070, .060, .15)), 'BOD', 'skin', .02); b.add(ball((0, 0, .12), (.050, .042, .12)), 'BOD', 'skin', .03); b.add(cord([(0, .002, -.14), (0, .014, -.23), (0, .018, -.33)], [.036, .019, .021], 5), ('BOD', 'N1', 'N2'), 'bald', .03); b.add(ball((0, -.045, -.05), (.016, .03, .12)), 'BOD', 'skin', .02); b.add(cord([(0, .004, .2), (0, .006, .32), (0, .01, .5)], [.022, .012, .004], 4), ('BOD', 'TL'), 'skin', .02)
    for i in range(14): z = -.33 + i * .036; b.add(ball((0, .030 + .034 * smooth(-.22, -.05, z) - .022 * smooth(.05, .2, z), z), (.0055, .0065, .0085)), 'N2' if z < -.24 else 'N1' if z < -.14 else 'BOD', 'bald', .008)
    b.add(ball((0, .019, -.362), (.026, .026, .038)), 'HD', 'bald', .012); b.add(cord([(0, .016, -.39), (0, .014, -.45), (0, .004, -.505), (0, -.014, -.532)], [.0165, .0115, .0075, .002], 5), 'HD', 'beak', .006); b.parts[1] = .0045; b.add(cord([(0, .000, -.37), (0, -.004, -.44), (0, -.006, -.500)], [.0125, .0075, .002], 4), 'JAW', 'beak', .006, part=1)
    for i in range(9): b.add(ball((.016 * np.cos(i * 2.2), .038 + .008 * np.sin(i), -.335 - i * .007), .0055), 'HD', 'wattle', .004)
    b.add(cord([(0, -.006, -.385), (.002, -.026, -.375), (0, -.045, -.36)], [.006, .007, .005], 4), 'HD', 'wattle', .005)
    b.add(ball((-.021, .022, -.385), .0095), 'HD', 'bald', .006); b.orb((-.0255, .023, -.387), .0072, 'HD', 'eye', 9)
    # the other eye is the company's
    b.add(seg((.012, .023, -.384), (.034, .024, -.390), .0115, .0115), 'HD', 'cam', .001); b.add(seg((.030, .024, -.389), (.040, .0245, -.392), .0080, .0080), 'HD', 'cam', .0005, cut=True); b.orb((.0315, .0238, -.3895), .0062, 'HD', 'led', 8); b.horn([(.016, .034, -.376), (.014, .050, -.33), (.006, .045, -.25), (.004, .052, -.13)], [.0018] * 4, lambda v: {'HD': smooth(-.33, -.36, v[:, 2]), 'N2': smooth(-.33, -.30, v[:, 2]) * smooth(-.22, -.25, v[:, 2]) + .01, 'BOD': smooth(-.22, -.16, v[:, 2])}, 'wire', 4, 4); b.add(ball((0, .064, -.07), (.020, .014, .034)), 'BOD', 'steel', .002)
    for s, q in X2:
        sh, e = A(s * .05, .022, -.1), A(s * .47, .02, -.16); h = A(s * .97, .02, -.02); AR, HW = 'AR' + q, 'HW' + q; B(AR, sh, e, (0, 1, 0)); B(HW, e, e + A(s * .06, 0, 0), (0, 1, 0)); tips = []
        for i in range(4): k = i / 3; t = e + (h - e) * (1 - k * .88) * (1 - k * .1); t = A(t[0], .018, -.02 + .24 * k + (.02 if k else 0)); tips.append(t); B(f'F{i}{q}', e, t, (0, 1, 0))
        b.add(seg(sh, e, .024, .0135, bulge=.005), (AR,), 'skin', .012); b.add(ball(e, .0155), (AR, HW), 'skin', .006); b.horn([e, e + A(s * .010, .012, -.022), e + A(s * .016, .002, -.050)], [.0085, .006, 0], HW, 'claw', 6, 2)
        for i, t in enumerate(tips): m = mix(e, t, .5) + A(0, .008, -.012 + .004 * i); b.add(cord([e, mix(e, m, .5) + A(0, .004, 0), m, mix(m, t, .55), t], [.0092 - i * .001, .0068, .0066, .0042, .0015], 4), f'F{i}{q}', 'skin', .006); b.add(ball(m, .0085 - i * .0008), f'F{i}{q}', 'skin', .004)
        mid_ = A(e[0] * .5, .010, .17); root = A(s * .048, 0, .18)
        def panel(P0, P1, w0, w1, n=8):  # skin between two fingers, slack and scalloped and torn
            b.sheet(lambda u, v, P0=P0, P1=P1: mix(e, mix(P0, P1, u), v * (1 - .16 * np.sin(u * PI) - .03 * abs(np.sin(u * 17 + P0[0] * 9)) * (v > .9))) - A(0, .016 * np.sin(u * PI) * v, 0), 6, n, lambda V, P0=P0, P1=P1, e=e: (lambda a: {w0: 1 - a, w1: a})(np.clip(_ang(V, e, P0, P1), 0, 1)), 'web')
        for i in range(3): panel(tips[i], tips[i + 1], f'F{i}{q}', f'F{i + 1}{q}')
        b.sheet(lambda u, v: mix(mix(sh, e, u), mix(mix(root, mid_, min(1, u * 2)), tips[3], max(0, u * 2 - 1)) + A(0, 0, .022 * abs(np.sin(u * 9))), v) - A(0, .020 * np.sin(v * PI) * (.4 + u), 0), 9, 7, lambda V, AR=AR, q=q: (lambda u, v: {'BOD': v * np.clip(1 - u * 1.7, 0, 1), AR: (1 - v) + v * np.clip(1 - abs(u - .5) * 2.2, 0, 1), f'F3{q}': v * np.clip(u * 1.9 - .9, 0, 1)})(np.clip((np.abs(V[:, 0]) - .05) / .42, 0, 1), np.clip((V[:, 2] + .13) / .32, 0, 1)), 'web')
        LG = 'LG' + q; B(LG, (s * .026, -.03, .18), (s * .034, -.045, .36)); b.add(seg((s * .026, -.022, .16), (s * .034, -.042, .30), .017, .0068), ('BOD', LG), 'skin', .012); [b.horn([(s * .034, -.042, .30), (s * .034 + i * .016, -.050, .325), (s * .034 + i * .022, -.066, .352)], [.0052, .004, 0], LG, 'claw', 5, 2) for i in (-1, 0, 1)]
        b.sheet(lambda u, v, s=s: (s * (.006 + .085 * u * v ** .6), .006 + .003 * np.sin(u * 7), mix(.22, .535 - .05 * u, v)), 5, 6, 'TL', 'web')
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#3f362e', '#57493b', '#27211d', 11, .32); d = fbm(p * A(1, 1, .2), 130, 2, 3); S.mul(.8 + .4 * d * S.m('skin') + .2 * (1 - S.m('skin'))); S.lay('#8b5a4e', S.m('bald')); S.lay('#a8786a', S.m('bald') * smooth(.1, .8, S.cav) * .6); S.lay('#5a2a30', S.m('bald') * veins(p, 60, 4, .04) * .6); S.lay('#8a2f26', S.m('wattle')); S.lay('#7b6a4c', S.m('beak')); S.lay('#2a2018', S.m('beak') * smooth(-.44, -.52, z) * .85); S.lay('#4a0f0c', (S.m('beak') + S.m('bald')) * smooth(-.40, -.50, z) * smooth(.4, .6, n2) * .8); hard(S, 'claw', '#1f1a16')
        w = S.m('web'); S.lay('#5d3d33', w); S.lay('#7d5645', w * smooth(.45, .7, n1) * .7); S.lay('#33181c', w * veins(p * A(1, 0, 1), 16, 6, .035) * .85); S.lay('#2a1f1b', w * smooth(.58, .7, fbm(p, 15, 3, 19)) * .7); S.lay('#a07a62', w * smooth(.70, .78, fbm(p, 24, 3, 29)) * .5)
        S.lay('#c08a1c', S.m('eye')); S.lay('#080605', S.m('eye') * smooth(.80, .88, S.n @ unit((-1, .1, -.25)))); S.lay('#33373a', S.m('cam') + S.m('steel')); S.lay('#8a5a2c', (S.m('cam') + S.m('steel')) * smooth(.55, .7, n2) * .7); S.lay('#a8b0b0', (S.m('cam') + S.m('steel')) * smooth(.4, .9, S.cav) * .5); S.lay('#ff4a28', S.m('led')); S.lay('#7c2a1e', S.m('wire')); last(S)
    b.paint = paint; return b
def _ang(V, e, a, b):
    f = lambda q: np.arctan2(q[..., 2] - e[2], np.abs(q[..., 0]) - abs(e[0])); return (f(V) - f(a)) / (f(b) - f(a) + 1e-9)

# ---------- skimmer. Half of them were bought, and half of those were alive to start with
def skim():
    b = Beast('skim', 256, .0021, 4800, 700, .005); b.scale = .28; B = b.bone; B('BOD', (0, .004, -.045), (0, .003, .015)); B('HD', (0, .002, -.045), (0, .002, -.078)); b.sharp = dict(lens=.0003, ring=.0003)
    T_ = [(0, .001 - f * f * .023, .016 + f * .205) for f in np.linspace(0, 1, 5)]
    for i in range(4): B(f'T{i}', T_[i], T_[i + 1])
    b.add(ball((0, .004, -.016), (.0225, .0235, .030)), 'BOD', 'shell', .004); b.add(ball((0, .010, -.020), (.016, .020, .020)), 'BOD', 'shell', .006); b.add(ball((0, .002, -.060), (.0165, .0155, .014)), 'HD', 'shell', .003); b.add(seg((0, .003, -.050), (0, .003, -.034), .008, .010), ('HD', 'BOD'), 'shell', .004)
    for i in range(17): f = i / 16; r = .0105 - f * .0035 + max(0, f - .8) * .03; p = A(0, .001 - f * f * .023, .016 + f * .205); b.add(ball(p, (r, r, .0088)), f'T{min(3, int(f * 4))}', 'tail', .0022)
    for s, q in X2:
        b.horn([(s * .004, -.022, .22), (s * .008, -.025, .234), (s * .005, -.030, .247)], [.0028, .002, 0], 'T3', 'leg', 5, 2); b.add(ball((s * .0135, .007, -.0655), (.0120, .0128, .0118)), 'HD', 'eye' if s < 0 else 'ring', .0012); s > 0 and (b.add(seg((.019, .009, -.071), (.032, .012, -.086), .0078, .0078), 'HD', 'lens', .0006, cut=True), b.orb((.0185, .0085, -.0705), .0070, 'HD', 'led', 8)); b.horn([(s * .004, -.008, -.070), (s * .007, -.016, -.074), (s * .001, -.021, -.074)], [.0034, .0025, 0], 'HD', 'leg', 5, 2)
        for j, (z, ln, sw) in enumerate(((-.020, .27, -.02), (.008, .25, .03))): W = f'W{j}{q}'; B(W, (s * .011, .018, z), (s * ln, .018, z + sw), (0, 1, 0)); b.sheet(lambda u, v, s=s, z=z, ln=ln, sw=sw, j=j: (s * (.011 + u * ln), .018 + .0025 * (v % .5 < .25) * u, z + sw * u + mix(-.010 * np.sin(min(1, u * 1.5) * PI / 2), .034 * np.sin(min(1, .15 + u * 1.3) * PI / 2) * (1 - .45 * u ** 5), v)), 12, 4, W, 'wing'); b.horn([(s * .010, .018, z), (s * (.011 + ln * .5), .0185, z + sw * .5 - .010), (s * (.011 + ln), .018, z + sw - .008)], [.0024, .0016, .0007], W, 'leg', 4, 3)
        for j, z in enumerate((-.030, -.012, .006)): h, k, f = A(s * .012, -.014, z), A(s * .030, -.024, z - .006), A(s * .020, -.052, z + .030); b.add(cord([h, k], [.0030, .0021], 1), 'BOD', 'leg', .002); b.horn([k, mix(k, f, .6) + A(s * .002, 0, 0), f], [.0020, .0014, .0002], 'BOD', 'leg', 4, 1)
    b.add(ball((0, .026, -.008), (.010, .006, .016)), 'BOD', 'ring', .001)
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#2f3a34', '#46574a', '#1a211e', 50, .28); S.lay('#8a7a3a', S.m('shell') * (np.sin(np.abs(x) * 300 + y * 180) > .6) * .7); S.lay('#26201c', S.m('tail')); S.lay('#8f8a50', S.m('tail') * smooth(.2, .9, np.sin((z - .016) * 490)) * .6); S.lay('#3a2e26', S.m('leg')); w = S.m('wing'); S.lay('#8f8c7c', w); u = np.abs(x); g = np.maximum(np.abs(np.sin(u * 260)) > .93, np.abs(np.sin(z * 520 + u * 30)) > .94); S.lay('#3a3026', w * g * .9); S.lay('#2a1d18', w * (u > .222) * (u < .245) * .9); S.lay('#6a5040', w * smooth(.6, .7, fbm(p, 30, 3, 5)) * .5)
        S.lay('#40201a', S.m('eye')); c1, c2, _ = cells(p, 420, 3); S.lay('#8a4a30', S.m('eye') * smooth(.04, .12, c2 - c1) * .8); S.lay('#4a5054', S.m('ring')); S.lay('#8a5430', S.m('ring') * smooth(.5, .7, n2) * .6); S.lay('#0c0d0e', S.m('lens')); S.lay('#ff5a30', S.m('led')); last(S, edge=.14)
    b.paint = paint; return b

def moth():
    b = Beast('moth', 192, .0009, 3200, 420, .002); b.scale = .1; B = b.bone; B('BOD', (0, 0, -.03), (0, 0, .044)); b.add(ball((0, .001, -.004), (.0115, .0108, .0145)), 'BOD', 'fur', .003); b.add(ball((0, 0, .020), (.0088, .0085, .0225)), 'BOD', 'fur', .004); b.add(ball((0, .001, -.0235), (.0078, .0075, .0070)), 'BOD', 'fur', .002)
    for i in range(6): b.add(ball((0, 0, .008 + i * .0062), (.0090 - i * .0009, .0088 - i * .0009, .0026)), 'BOD', 'fur', .0015)
    for i in range(34): a = i * 2.4; z = -.016 + (i % 6) * .0026; c = A(np.cos(a) * .0100, np.sin(a) * .0095, z); b.horn([c, c * 1.45 + A(0, 0, .006)], [.0013, 0], 'BOD', 'tuft', 3, 1)
    for s, q in X2:
        b.orb((s * .0062, .0018, -.0262), .0032, 'BOD', 'eye', 8); AN = [A(s * .003, .005, -.027), A(s * .013, .011, -.040), A(s * .024, .012, -.046)]; b.horn(AN, [.0009, .0007, .0003], 'BOD', 'tuft', 4, 2)
        for i in range(9): c = mix(AN[0], AN[2], .15 + i * .1) + A(0, .0022, -.0015); [b.horn([c, c + A(s * g * .004, .0005, g * -.0045 + .001)], [.0005, 0], 'BOD', 'tuft', 3, 1) for g in (-1, 1)]
        b.horn([(s * .0015, -.004, -.029), (s * .003, -.012, -.034), (s * .001, -.018, -.030)], [.0008, .0006, .0003], 'BOD', 'tuft', 3, 2)
        WU, WL = 'W0' + q, 'W1' + q; B(WU, (s * .005, .004, -.008), (s * .08, .004, -.03), (0, 1, 0)); B(WL, (s * .005, .003, .006), (s * .055, .003, .03), (0, 1, 0)); b.sheet(lambda u, v, s=s: (s * (.005 + .080 * u * (1 - .05 * v)), .0042 + .002 * np.sin(u * PI) * np.sin(v * PI), mix(-.013 - .030 * np.sin(u * 1.4), .006 + .010 * np.sin(u * 2.4) - .012 * u * u + .0015 * np.sin(u * 30), v)), 9, 5, WU, 'wing'); b.sheet(lambda u, v, s=s: (s * (.005 + .054 * u * np.sin(.9 + v * .9)), .0026 + .0015 * np.sin(u * PI), mix(.004 + .012 * u, .018 + .030 * np.sin(min(1, u * 1.15) * 2.2) + .0016 * np.sin(u * 26), v)), 7, 5, WL, 'wing2')
        for z in (-.012, -.004, .004): b.horn([(s * .006, -.006, z), (s * .015, -.011, z - .004), (s * .018, -.022, z + .004)], [.0010, .0008, .0002], 'BOD', 'tuft', 3, 1)
    def paint(S):
        p = S.p; x, y, z = p.T; n1, n2, n3 = under(S, '#6a5a44', '#8a7658', '#43382c', 110, .36); u = np.abs(x); S.lay('#3b2c20', S.m('tuft') * .4); w = S.m('wing') + S.m('wing2'); S.lay('#5d4a36', w); S.lay('#8f7a58', w * smooth(.3, .8, np.sin(u * 190 - z * 120 + n1 * 3)) * .6); S.lay('#2a1e16', w * smooth(.55, .95, np.sin(u * 190 - z * 120 + 1.6 + n1 * 3)) * .7)
        d = np.hypot(u - .050, z + .014); S.lay('#c8b07c', S.m('wing') * smooth(.0125, .0110, d)); S.lay('#8a2f1c', S.m('wing') * smooth(.0098, .0086, d)); S.lay('#0e0b0a', S.m('wing') * smooth(.0066, .0056, d)); S.lay('#f0e6c8', S.m('wing') * smooth(.0020, .0012, np.hypot(u - .0475, z + .0165))); S.lay('#d8c8a0', S.m('wing') * smooth(.0012, .0004, np.abs(d - .0135)) * .7); S.lay('#8a4a34', S.m('wing2') * smooth(.03, .012, u) * .6)
        c = (S.m('fur')) * (S.n[:, 1] > .2) * smooth(.0062, .005, np.hypot(x, (z + .003) * .8)); S.lay('#cdbb8e', c * .85); [S.lay('#1a120d', c * smooth(.0018, .0012, np.hypot(x - s * .0021, z + .0045))) for s in (-1, 1)]; S.lay('#1a120d', c * (np.abs(z - .0015) < .0005) * .9); eyes(S); last(S, edge=.1)
    b.paint = paint; return b

def skate():
    b = Beast('skate', 64, .0008, 900, 220, .0015); b.scale = .08; b.far_small = .2; B = b.bone; B('BOD', (0, .013, -.03), (0, .012, .04)); b.add(cord([(0, .0135, -.030), (0, .0142, -.014), (0, .0140, .006), (0, .0125, .038)], [.0036, .0052, .0062, .0014], 4), 'BOD', 'shell', .002)
    for s, q in X2:
        b.orb((s * .0038, .0150, -.0285), .0024, 'BOD', 'eye', 6); b.horn([(s * .002, .013, -.033), (s * .012, .018, -.050)], [.0006, .0002], 'BOD', 'leg', 3, 1)
        for j, z in enumerate((-.05, .01, .06)): B(f'L{j}{q}', (s * .004, .012, z * .22), (s * .066, .0012, z * 1.08)); b.horn([(s * .004, .012, z * .22), (s * .036, .020, z * .70), (s * .050, .010, z * .9), (s * .066, .0012, z * 1.08)], [.0016, .0012, .0009, .0004], f'L{j}{q}', 'leg', 4, 2)
    def paint(S): under(S, '#3a342a', '#5c5240', '#1f1b16', 160, .3); S.lay('#8a8468', S.m('shell') * smooth(0, -.7, S.n[:, 1]) * .8); S.lay('#2a241c', S.m('leg') * .7); eyes(S); last(S)
    b.paint = paint; return b
def fly():
    b = Beast('fly', 64, .0005, 700, 180, .001); b.scale = .05; b.far_small = .2; B = b.bone; B('BOD', (0, .002, -.008), (0, .002, .009)); b.add(ball((0, .003, -.002), (.0036, .0036, .0045)), 'BOD', 'shell', .001); b.add(ball((0, .0024, .0045), (.0034, .0032, .0050)), 'BOD', 'tail', .001); b.add(ball((0, .0026, -.0070), (.0026, .0024, .0020)), 'BOD', 'shell', .0008)
    for s, q in X2:
        b.orb((s * .0023, .0034, -.0075), .0019, 'BOD', 'eye', 7); B('W' + q, (s * .0015, .005, -.002), (s * .010, .005, .006), (0, 1, 0)); b.sheet(lambda u, v, s=s: (s * (.0015 + .0095 * v * mix(1, .45, u)), .0052, -.002 + .0115 * v * mix(.25, 1, u)), 3, 3, 'W' + q, 'wing')
        for i in (-1, 0, 1): b.horn([(s * .002, .001, i * .003 - .002), (s * .0052, .0015, i * .0045 - .001), (s * .0068, -.0035, i * .006)], [.0005, .0004, .0001], 'BOD', 'leg', 3, 1)
    def paint(S): under(S, '#1c2422', '#2f4038', '#0e1211', 300, .3); S.lay('#2f5a48', S.m('tail') * smooth(.2, .9, S.n[:, 1]) * .7); S.lay('#6a1c14', S.m('eye')); S.lay('#8f8c80', S.m('wing')); S.lay('#14110f', S.m('leg')); last(S)
    b.paint = paint; return b
