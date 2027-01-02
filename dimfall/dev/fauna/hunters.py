"""The ones that hunt: the stalker, the husk and the ceiling hanger."""
from kit import *

# ---------- the stalker. Bred to walk a fence for a company that no longer exists. Nobody told it the fence has gone
def stalk():
    b = Beast('stalk', 768, .0048, 15000, 1500, .016); B = b.bone; b.sharp = dict(steel=.0007, box=.0005); b.dense = lambda c: np.where((c[:, 2] < -.46) & (c[:, 1] > .6), 1.7, 1.); b.fine = lambda c: np.where((c[:, 2] < -.72) & (c[:, 1] > .6), 5, np.where(c[:, 1] < .09, 3, 1))
    b.disp = lambda p: (smooth(-.74, -.84, p[:, 2]) * (np.sin(p[:, 2] * 300 + np.abs(p[:, 0]) * 90 + (fbm(p, 14, 2, 5) - .5) * 9) * .0007 + (fbm(p, 55, 2, 6) - .5) * .002) + (fbm(p, 16, 3, 7) - .5) * .009 + smooth(.1, -.5, p[:, 2]) * smooth(.68, .56, p[:, 1]) * np.sin(p[:, 0] * 150 + p[:, 2] * 40) * .0016) * (p[:, 1] > .1)
    B('HIP', (0, .68, .30), (0, .67, .56)); B('LUM', (0, .71, .04), (0, .68, .30)); B('CH', (0, .72, -.40), (0, .71, .04)); B('N1', (0, .78, -.60), (0, .74, -.40)); B('HEAD', (0, .775, -.80), (0, .76, -1.10)); B('N2', (0, .79, -.78), (0, .78, -.60)); B('JAW', (0, .742, -.80), (0, .715, -1.06))
    T_ = [(0, .67, .54), (0, .66, .70), (0, .655, .86), (0, .66, 1.02), (0, .67, 1.18), (0, .69, 1.33)]
    for i in range(5): B(f'T{i}', T_[i], T_[i + 1])
    L = {'F': [(.108, .69, -.34), (.168, .40, -.215), (.150, .125, -.345), (.158, .018, -.43)], 'M': [(.10, .60, .03), (.205, .385, .125), (.190, .12, .015), (.20, .018, -.062)], 'H': [(.085, .66, .44), (.150, .415, .285), (.140, .190, .515), (.150, .018, .43)]}; mir = lambda p, s: (p[0] * s, p[1], p[2])
    for n in 'FMH':
        for s, q in ((-1, 'L'), (1, 'R')):
            h, k, a, f = [mir(p, s) for p in L[n]]; B(f'{n}U{q}', h, k, (0, 0, -1)); B(f'{n}D{q}', k, a, (0, 0, -1)); B(f'{n}P{q}', a, f, (0, 1, 0))
    # trunk: a deep chest, almost nothing behind it
    b.add(ball((0, .685, -.235), (.138, .195, .265)), 'CH'); b.add(ball((0, .755, -.36), (.118, .125, .15)), 'CH', k=.05); b.add(ball((0, .70, .10), (.088, .105, .24)), ('CH', 'LUM'), k=.07); b.add(ball((0, .69, .36), (.10, .105, .17)), ('LUM', 'HIP'), k=.06); b.add(ball((0, .68, .48), (.085, .085, .11)), 'HIP', k=.05)
    b.add(cord([(0, .50, -.34), (0, .485, -.2), (0, .53, -.02), (0, .60, .18)], [.035, .045, .03, .02], flat=((0, 1, 0), .7)), ('CH', 'LUM'), 'belly', .04); b.add(ball((0, .575, .16), (.12, .05, .15)), 'LUM', k=.05, cut=True)
    for i in range(9):  # ribs you could count from across a field
        z = -.42 + i * .052; w = .138 * np.sqrt(max(.1, 1 - ((z + .235) / .30) ** 2)); t = .012 - abs(i - 4) * .0007
        for s in (-1, 1): b.add(cord([(s * .03, .865 - i * .008, z - .02), (s * (w * .92), .80 - i * .006, z + .005), (s * (w + .003), .69, z + .035), (s * w * .84, .58 + i * .006, z + .05), (s * w * .36, .515 + i * .012, z + .035)], [.007, t, t, t * .9, .005], 4), 'CH', 'rib', .011)
    for i in range(23):  # the spine, and what has started to come through the skin over it
        t = i / 22; z = mix(-.56, .56, t); y = .80 + .085 * np.exp(-((z + .36) / .17) ** 2) - .035 * smooth(0, .5, z) - .03 * np.exp(-((z - .12) / .14) ** 2); bn = 'N1' if z < -.42 else 'CH' if z < .03 else 'LUM' if z < .3 else 'HIP'; r = .0165 + .004 * np.sin(i * 2.3)
        b.add(seg((0, y - .02, z), (0, y + .012, z + .012), r, r * .62), bn, 'ridge', .012)
        if 3 < i < 19:
            h = .05 + .045 * np.exp(-((t - .36) / .2) ** 2) + .012 * np.sin(i * 1.7); b.horn([(0, y + .004, z + .012), (.004 * np.sin(i * 2), y + h * .55, z + .03), (.006 * np.sin(i * 3), y + h, z + .068)], [.0085, .0055, 0], bn, 'bone', 6, 2)
    for s, q in ((-1, 'L'), (1, 'R')):
        # shoulder blade, flank, rump
        b.add(ball((s * .10, .785, -.335), (.030, .11, .068), turn((0, 0, 1), s * 14) @ turn((1, 0, 0), -18)), 'CH', k=.018); b.add(seg((s * .085, .86, -.30), (s * .115, .70, -.37), .018, .022), 'CH', k=.012); b.add(seg((s * .10, .74, -.28), (s * .085, .66, -.02), .05, .018, bulge=.016, c=.3), 'CH', k=.03); b.add(seg((s * .05, .80, -.46), (s * .10, .70, -.35), .04, .05), ('N1', 'CH'), k=.03)
        b.add(ball((s * .078, .72, .40), (.05, .07, .10), turn((0, 1, 0), s * 10)), 'HIP', k=.02); b.add(seg((s * .055, .765, .30), (s * .088, .75, .40), .016, .02), 'HIP', 'rib', .012); b.add(seg((s * .07, .70, .36), (s * .078, .62, .10), .03, .012), ('LUM', 'HIP'), k=.025)
        for n, rs in (('F', (.074, .031, .0185)), ('M', (.050, .024, .0145)), ('H', (.082, .034, .0185))):
            h, k, a, f = [A(*mir(p, s)) for p in L[n]]; U, D, P_ = f'{n}U{q}', f'{n}D{q}', f'{n}P{q}'; limb(b, h, k, a, rs, U, D, ben=(0, 0, -1)); back = -1 if n == 'H' else 1
            b.add(ball(k + A(0, .004, back * .016), (.02, .026, .018) if n != 'M' else (.015, .02, .014)), U if n != 'H' else D, 'rib', .012); b.add(seg(mix(k, a, .1) + A(0, 0, .026), a + A(0, .006, .017), .0065, .005), D, 'sinew', .008)
            m = mix(a, f, .5); b.add(seg(a, f + A(0, .006, .012), rs[2] * 1.0, rs[2] * 1.08, flat=((0, 1, 0), .8)), P_, k=.014); b.add(ball(a + A(0, .002, .014), rs[2] * 1.05), D, 'rib', .01); r = .0125 if n != 'M' else .0098
            for i in range(4):  # long toes, like a hand walking on its fingertips
                e = (i - 1.5); T1 = f + A(e * .0165, .012, .004); T2 = f + A(e * .027, .019, -.042 + abs(e) * .008); T3 = f + A(e * .032, .005, -.072 + abs(e) * .012); b.add(seg(T1, T2, r, r * .86), P_, k=.008); b.add(ball(T2, r * .98), P_, 'rib', .005); b.add(seg(T2, T3, r * .86, r * .7), P_, k=.006); b.horn([T3 + A(0, .003, .004), T3 + A(e * .004, .006, -.018), T3 + A(e * .006, -.0035, -.04)], [r * .62, r * .5, 0], P_, 'claw', 6, 3)
            T1 = a + A(-s * .012, -.03, .012); b.horn([T1, T1 + A(-s * .006, -.012, .022), T1 + A(-s * .006, -.03, .03)], [.007, .005, 0], P_, 'claw', 5, 2)
    # neck, and the skull on the end of it: a hound's, stretched, with too many eyes
    b.add(cord([(0, .745, -.42), (0, .785, -.58), (0, .795, -.74)], [.10, .078, .062]), ('N1', 'N2'), k=.05)
    for s in (-1, 1): b.add(cord([(s * .055, .70, -.44), (s * .06, .745, -.60), (s * .045, .78, -.75)], [.026, .024, .02], 4), ('N1', 'N2'), 'hide', .014); b.add(cord([(s * .022, .675, -.46), (s * .026, .715, -.62), (s * .03, .74, -.76)], [.014, .013, .011], 4), ('N1', 'N2'), 'sinew', .01)
    H = 'HEAD'; b.add(ball((0, .802, -.815), (.060, .056, .080)), H, k=.03); b.add(seg((0, .795, -.86), (0, .762, -1.085), .044, .0215, flat=((0, 1, 0), .8)), H, k=.025); b.add(seg((0, .835, -.80), (0, .79, -1.0), .014, .010), H, 'rib', .012); b.add(ball((0, .768, -1.09), (.023, .018, .02)), H, k=.014)
    for s in (-1, 1):
        b.add(seg((s * .028, .842, -.85), (s * .05, .825, -.80), .012, .015), H, 'rib', .010); b.add(cord([(s * .058, .795, -.77), (s * .063, .783, -.84), (s * .045, .775, -.91)], [.013, .012, .007], 4), H, 'rib', .010); b.add(ball((s * .05, .765, -.795), (.022, .04, .036)), H, 'hide', .016)
        for (x, y, z, r) in ((.046, .812, -.868, .0125), (.056, .808, -.833, .0105), (.036, .800, -.902, .0085)): b.add(ball((s * (x + .004), y, z - .002), r), H, 'socket', .008, cut=True); b.orb((s * (x - .0035), y, z + .0015), r * .84, H, 'eye', 9)
        b.add(ball((s * .0125, .777, -1.108), (.0055, .0035, .008)), H, 'socket', .005, cut=True); b.add(cord([(s * .0355, .758, -.90), (s * .026, .750, -1.0), (s * .016, .748, -1.085)], [.0095, .0085, .008], 4), H, 'gum', .008)
        # what is left of an ear, and the tag through the other one
        b.sheet(lambda u, v, s=s: (s * (.046 + .030 * v + .010 * np.sin(u * 3)), .822 + .052 * v * (1 - .45 * u) + .006 * np.sin(u * 11) * v * v, -.80 + (u - .5) * .052 * (1 - v * .55) + .045 * v), 6, 5, H, 'ear')
        for i in range(9):
            t = i / 8; z = mix(-.895, -1.098, t); x = mix(.034, .012, t); l = [.022, .034, .018, .041, .024, .036, .019, .047, .030][i]; b.horn([(s * x, .753, z), (s * (x + .003), .753 - l * .5, z - .003), (s * (x - .001), .753 - l, z + .005)], [.0052, .0042, 0], H, 'tooth', 6, 2)
    b.add(ball((0, .738, -.94), (.027, .020, .15)), H, 'mouth', .012, cut=True)
    J = 'JAW'; b.parts[1] = .0045; b.add(cord([(0, .738, -.79), (0, .722, -.92), (0, .722, -1.075)], [.032, .022, .0135], 5, flat=((0, 1, 0), .8)), J, k=.02, part=1); b.add(ball((0, .742, -.94), (.02, .0135, .12)), J, 'mouth', .01, cut=True, part=1)
    for s in (-1, 1):
        b.add(ball((s * .046, .745, -.80), (.017, .027, .03)), J, 'hide', .015, part=1); b.add(cord([(s * .030, .738, -.87), (s * .022, .733, -.98), (s * .012, .732, -1.072)], [.008, .0075, .007], 4), J, 'gum', .008, part=1)
        for i in range(8): t = i / 7; z = mix(-.885, -1.082, t); x = mix(.030, .0095, t); l = [.016, .025, .014, .030, .018, .026, .021, .038][i]; b.horn([(s * x, .732, z), (s * (x + .004), .732 + l * .55, z - .002), (s * (x + .002), .732 + l, z + .005)], [.0048, .0038, 0], J, 'tooth', 6, 2)
        b.sheet(lambda u, v, s=s: (s * mix(.05, .034, u) * (1 - .10 * np.sin(v * np.pi)), mix(.765, .735, v) + .004 * np.sin(u * 8), mix(-.80, -.905, u) + .016 * np.sin(v * np.pi) * u), 5, 5, lambda v: {'HEAD': smooth(.735, .765, v[:, 1]), 'JAW': 1 - smooth(.735, .765, v[:, 1])}, 'mouth')  # the skin at the corner of the mouth, which has torn before
    b.sheet(lambda u, v: ((u - .5) * .030 * (1 - v * .55), .7405 + .006 * np.sin(u * np.pi) - .003 * v, mix(-.83, -1.035, v)), 4, 8, J, 'tongue')
    # the tail: joints, with a spur at every one
    for i in range(5):
        r = .034 - i * .0055; b.add(seg(T_[i], T_[i + 1], r, r - .006), f'T{i}', k=.02); b.add(ball(A(*T_[i + 1]) + A(0, .002, 0), (r * .92, r * .92, r * .7)), f'T{i}', 'ridge', .008); p = A(*T_[i + 1]); b.horn([p + A(0, r * .5, -.006), p + A(0, r + .016, .012), p + A(0, r + .024, .04)], [.008, .005, 0], f'T{i}', 'bone', 5, 2)
    p = A(*T_[5]); b.horn([p - A(0, 0, .01), p + A(0, .02, .06), p + A(0, .07, .115)], [.013, .011, 0], 'T4', 'claw', 7, 4)
    # the collar. The skin has grown over most of it, and the box on top still asks for a gate that fell down years ago
    th = np.linspace(0, 2 * np.pi, 25); R_ = lambda a, o=0: (np.sin(a) * (.099 + o), .752 + np.cos(a) * (.103 + o) * .98, -.50 - np.cos(a) * .012)
    b.add(cord([R_(a) for a in th], [.0135] * 25, 1, flat=((0, 0, 1), 1.6)), 'N1', 'steel', .004)
    for a0, a1 in ((.7, 1.9), (3.4, 5.1)): b.add(cord([R_(a, .002) for a in np.linspace(a0, a1, 7)], [.005, .012, .0145, .015, .0135, .011, .005], 2, flat=((0, 0, 1), 1.9)), 'N1', 'scar', .012)
    b.add(seg((-.026, .862, -.512), (.026, .862, -.512), .02, .02, flat=((0, 0, 1), 1.3)), 'N1', 'box', .003); b.horn([(.02, .872, -.505), (.03, .93, -.49), (.05, .965, -.45)], [.0028, .0024, .002], 'N1', 'box', 5, 3); b.orb((-.014, .8815, -.522), .005, 'N1', 'led', 6)
    brand = stampimg(300, 130, lambda d, t: (t('K-41', 92, 42, 66), t('PERIMETER', 150, 96, 34), [d.rectangle((178 + i * 9, 14, 178 + i * 9 + (3 if i % 3 else 6), 70), 255) for i in range(12)]))
    def paint(S):
        p = S.p; x, y, z = p.T; n1 = fbm(p, 9, 4, 3); n2 = fbm(p, 42, 3, 9); n3 = noise(p, 260, 5); c1, c2, who = cells(p, 70, 4); skin = S.m('hide') + S.m('rib') + S.m('ridge') + S.m('sinew') + S.m('belly')
        S.lay('#5e4c3e'); S.lay('#77604d', smooth(.45, .7, n1)); S.lay('#41342c', smooth(.55, .3, n1) * .8); top = smooth(.1, .9, S.n[:, 1]) * smooth(.55, .8, y); S.lay('#3a2f29', top * .6)
        st = np.sin(z * 46 + (fbm(p, 7, 3, 21) - .5) * 9 + np.abs(x) * 9); S.lay('#2b211c', smooth(.25, .75, st) * smooth(.50, .66, y) * smooth(.62, .5, np.abs(z)) * .72)  # stripes, from the back down
        S.lay('#8a6a58', smooth(0, -.8, S.n[:, 1]) * .5 + S.m('belly') * .7); S.lay('#9b7a62', S.m('rib') * smooth(-.1, .6, S.cav) * .55); S.lay('#8b6f58', S.m('ridge') * .5); S.lay('#8d5546', S.m('sinew') * .55)
        raw = smooth(.60, .70, fbm(p, 6, 3, 77)) * smooth(-.9, .1, S.n[:, 1] + .6); S.lay('#6b2c25', raw * .75 * skin); S.lay('#a06a54', raw * smooth(.5, .8, np.sin(y * 420 + z * 160 + n2 * 9)) * .45 * skin)  # where the hide has gone, and the muscle shows
        S.lay('#45202a', veins(p, 15, 31, .035) * .6 * skin); S.mul(1 + (.5 - smooth(0, .5, c1)) * .22 * skin); S.lay('#241a16', smooth(.09, .02, c2 - c1) * .35 * skin * smooth(.35, .6, n1)); S.mul(.86 + .28 * n2); S.mul(.93 + .14 * n3)
        for (q, v, w) in (((.13, .74, -.2), (0, .9, .5), .09), ((-.13, .66, -.1), (.1, .7, -.7), .11), ((.09, .7, .4), (0, 1, -.3), .08)):  # old wounds, closed badly
            v = unit(v); d = p - A(*q); t = d @ v; l = np.linalg.norm(d - t[:, None] * v, axis=1) + np.abs(np.sin(t * 190)) * .0012; S.lay('#b08a74', smooth(.006, .002, l) * (np.abs(t) < w) * .9); S.lay('#4b211c', smooth(.0018, .0004, l) * (np.abs(t) < w)); S.lay('#2b1a16', smooth(.012, .007, np.abs(l)) * (np.abs(np.sin(t * 120)) > .93) * (np.abs(t) < w) * .7)
        mk = S.decal(brand, (.118, .73, .30), (0, 0, -1), (0, 1, 0), .15, .066); S.lay('#a98671', mk * .35); S.lay('#2a1512', mk * smooth(.2, .6, fbm(p, 60, 2, 8)) * .85)
        fe = smooth(.16, .02, y); S.lay('#2d261f', fe * .85 * smooth(.25, .6, fbm(p, 30, 3, 14) + fe * .3)); S.lay('#6a5444', S.m('ear') * .6); S.lay('#4a1e1c', S.m('ear') * smooth(.5, .7, n2) * .6)
        f = smooth(-.86, -1.08, z) * smooth(.80, .74, y); S.lay('#3a0d0a', f * smooth(.35, .6, fbm(p, 26, 3, 41)) * .8)  # it has been eating
        S.lay('#4a1f1e', S.m('gum')); S.lay('#7d463d', S.m('gum') * smooth(0, .8, S.cav) * .5); S.lay('#2a0a09', S.m('mouth') * .95); S.lay('#5c211f', S.m('mouth') * smooth(.45, .7, n2) * .7); S.lay('#7d3a38', S.m('tongue')); S.lay('#1a0e0d', S.m('socket') * .8)
        for t in ('bone', 'tooth', 'claw'): S.lay({'bone': '#8f8264', 'tooth': '#a3936c', 'claw': '#2c2620'}[t], S.m(t)); S.lay('#3b2a1a', S.m(t) * smooth(.45, .75, fbm(p * A(1, .3, 1), 120, 3, 6)) * .7)
        S.lay('#4b1712', S.m('tooth') * smooth(.010, 0, np.abs(y - .745) - .004) * .6); S.lay('#0b0a0c', S.m('eye')); S.lay('#4d3a1c', S.m('eye') * smooth(.55, .8, fbm(p, 190, 2, 3)) * .8); g = S.n @ unit((0, .55, -.8)); S.lay('#e8dfc4', S.m('eye') * smooth(.965, .985, g))
        S.lay('#4d4f4e', S.m('steel')); S.lay('#7a4526', S.m('steel') * smooth(.42, .62, n2) * .9); sc = S.m('scar') * smooth(.3, .6, n2 + .15); S.lay('#5d342c', sc * .8); S.lay('#8a5c4b', sc * smooth(.1, .7, S.cav) * .5); S.lay('#26292b', S.m('box')); S.lay('#8a8f8c', S.m('box') * smooth(.55, .9, S.cav) * .5); S.lay('#ff5a28', S.m('led'))
        S.lay('#120c0a', smooth(.75, .2, S.ao) * .62); S.mul(.72 + .42 * S.ao); S.mul(1 + np.clip(S.cav, -.9, .9) * .22)
    b.paint = paint; return b

# ---------- the husk. There was a clinic that would copy you out of your head, if you signed. It had to open the head to do it
def husk():
    b = Beast('husk', 768, .0046, 16500, 1700, .013); B = b.bone; b.sharp = dict(steel=.0006, port=.0006, band=.0008); b.dense = lambda c: np.where(c[:, 1] > 1.43, 2.6, np.where((np.abs(c[:, 0]) > .2) & (c[:, 1] < .76), 1.5, 1.)); b.fine = lambda c: np.where(c[:, 1] > 1.42, 6, np.where((np.abs(c[:, 0]) > .2) & (c[:, 1] < .76), 5, np.where(c[:, 1] < .1, 2, 1)))
    B('PEL', (0, .87, 0), (0, .97, 0)); B('SP1', (0, .97, 0), (0, 1.12, 0)); B('CH', (0, 1.12, 0), (0, 1.375, .01)); B('NK', (0, 1.375, .01), (0, 1.475, -.005)); B('HD', (0, 1.475, -.005), (0, 1.67, -.01)); B('PL', (-.056, 1.47, -.035), (-.056, 1.60, -.035)); B('PR', (.056, 1.47, -.035), (.056, 1.60, -.035))
    X = lambda s, *p: A(p[0] * s, p[1], p[2]); arm = [(.158, 1.345, .012), (.205, 1.045, .03), (.225, .745, -.005), (.229, .66, -.012)]; leg = [(.082, .865, 0), (.092, .465, -.008), (.092, .085, .03), (.104, .022, -.105)]; HN = {}
    for s, q in ((-1, 'L'), (1, 'R')):
        h, k, a, t = [X(s, *p) for p in leg]; B('TH' + q, h, k, (0, 0, -1)); B('SH' + q, k, a, (0, 0, -1)); B('FT' + q, a, t); u, e, w, m = [X(s, *p) for p in arm]; B('UA' + q, u, e, (0, 0, -1)); B('FA' + q, e, w, (0, 0, -1)); B('HA' + q, w, m, (0, 0, -1)); HN[q] = []
        for i in range(5):  # thumb first, then four fingers, all too long
            f = i - 2.5
            if i: k0 = m + A(0, -.004 + abs(f) * .003, f * .0185); k1 = k0 + A(s * .004, -.060 - (.008 if i in (2, 3) else 0), f * .004 - .004); k2 = k1 + A(-s * .004, -.052 - (.006 if i in (2, 3) else 0), -.006)
            else: k0 = w + A(-s * .002, -.032, -.032); k1 = k0 + A(-s * .008, -.045, -.030); k2 = k1 + A(-s * .006, -.040, -.008)
            HN[q].append((k0, k1, k2)); B(f'F{i}A{q}', k0, k1, (0, 0, -1)); B(f'F{i}B{q}', k1, k2, (0, 0, -1))
    # starved. Everything a body keeps in the middle has been used up
    b.add(ball((0, 1.215, .012), (.128, .178, .088)), 'CH'); b.add(ball((0, 1.315, .018), (.118, .07, .072)), 'CH', k=.03); b.add(ball((0, 1.00, .018), (.072, .125, .048)), ('SP1', 'PEL'), k=.05); b.add(ball((0, .885, .018), (.098, .07, .066)), 'PEL', k=.035); b.add(ball((0, 1.015, -.07), (.075, .07, .05)), 'SP1', k=.03, cut=True)
    for s, q in ((-1, 'L'), (1, 'R')):
        b.add(cord([(s * .018, .955, .06), (s * .07, .985, .038), (s * .104, .962, -.008), (s * .096, .918, -.048), (s * .06, .885, -.055)], [.012, .013, .014, .013, .009], 4), 'PEL', 'rib', .012); b.add(ball((s * .055, .87, .062), (.045, .058, .04)), 'PEL', k=.02)
        for i in range(9):
            y = 1.335 - i * .0315; w = .125 * np.sqrt(max(.12, 1 - ((y - 1.215) / .19) ** 2)) + .004; dz = .088 * np.sqrt(max(.1, 1 - ((y - 1.215) / .185) ** 2)); r = .0078
            b.add(cord([(s * .016, y + .012, .012 + dz), (s * w * .72, y + .010, .012 + dz * .72), (s * w, y - .008, .012), (s * w * .76, y - .030, .012 - dz * .72), (s * (.026 + i * .004), y - .034 + i * .004, .010 - dz * (1.0 if i < 7 else .8))], [.005, r, r, r, .005 if i < 7 else .003], 4), 'CH', 'rib', .009)
        b.add(cord([(s * .012, 1.338, -.062), (s * .07, 1.358, -.052), (s * .125, 1.372, -.012), (s * .155, 1.365, .018)], [.0085, .0078, .009, .01], 4), 'CH', 'rib', .009); b.add(ball((s * .078, 1.285, .072), (.034, .068, .013), turn((0, 1, 0), s * 22) @ turn((0, 0, 1), s * 20)), 'CH', 'rib', .022); b.add(seg((s * .05, 1.325, .085), (s * .145, 1.355, .045), .009, .011), 'CH', 'rib', .010)
        b.add(cord([(s * .024, 1.345, -.055), (s * .036, 1.41, -.03), (s * .05, 1.48, .02)], [.0078, .0085, .009], 4), ('CH', 'NK', 'HD'), 'sinew', .009); b.add(cord([(s * .10, 1.365, .03), (s * .05, 1.405, .035), (s * .034, 1.47, .045)], [.016, .018, .014], 4), ('CH', 'NK'), k=.02); b.add(seg((s * .13, 1.32, -.01), (s * .06, 1.26, -.07), .02, .01), 'CH', k=.02)
        u, e, w, m = [X(s, *p) for p in arm]; b.add(ball(u + A(s * .004, .004, 0), (.030, .034, .032)), ('CH', 'UA' + q), k=.02); limb(b, u, e, w, (.033, .0215, .0142), 'UA' + q, 'FA' + q, cu=.3, kk=.014); b.add(ball(e + A(0, .004, .018), (.014, .02, .012)), 'FA' + q, 'rib', .009)
        for o in (-.006, .006): b.add(seg(mix(e, w, .35) + A(-s * .004, 0, o - .010), w + A(-s * .006, 0, o - .004), .0035, .0032), 'FA' + q, 'sinew', .005)
        b.add(ball(w + A(s * .004, .004, .012), (.0085, .010, .0085)), 'FA' + q, 'rib', .006); b.add(seg(w, m + A(0, .008, 0), .0145, .0165, flat=((0, 0, 1), 1.85)), 'HA' + q, k=.01); b.add(seg(w + A(-s * .003, -.018, -.016), HN[q][0][0], .012, .0095), 'HA' + q, k=.01)
        for i, (k0, k1, k2) in enumerate(HN[q]):
            r = (.0092, .0080, .0084, .0082, .0072)[i]; A_, B_ = f'F{i}A{q}', f'F{i}B{q}'; b.add(ball(k0 + A(s * .003, .002, 0), r * 1.14), 'HA' + q, 'rib', .005); b.add(seg(k0, k1, r * .94, r * .80), A_, k=.005); b.add(ball(k1 + A(s * .0015, 0, 0), r * .96), A_, 'rib', .004); b.add(seg(k1, k2, r * .82, r * .62), B_, k=.004); d = unit(k2 - k1); c = k2 + A(s * r * .35, 0, 0)
            b.horn([c - d * .010, c + d * .012, c + d * .034 + A(-s * .006, 0, -.002), c + d * .052 + A(-s * .016, 0, -.004)], [.0054, .0052, .0036, 0], B_, 'nail', 6, 2)
            if i: b.add(seg(w + A(s * .009, .0, (i - 2.5) * .008), k0 + A(s * .008, .004, 0), .0026, .003), 'HA' + q, 'sinew', .004)
        h, k, a, t = [X(s, *p) for p in leg]; limb(b, h, k, a, (.056, .0335, .0195), 'TH' + q, 'SH' + q, kk=.018, bulk=.85); b.add(ball(k + A(0, .004, -.022), (.024, .028, .017)), ('TH' + q, 'SH' + q), 'rib', .010); b.add(seg(k + A(0, -.03, -.018), a + A(0, .02, -.018), .0092, .0075), 'SH' + q, 'rib', .010); b.add(seg(k + A(0, -.16, .026), a + A(0, .0, .03), .010, .0075), 'SH' + q, 'sinew', .010)
        for o in (-1, 1): b.add(ball(a + A(o * .019, .002, -.002), (.0115, .013, .012)), 'SH' + q, 'rib', .007)
        b.add(ball(a + A(0, -.045, .022), (.022, .026, .028)), 'FT' + q, k=.014); b.add(seg(a + A(0, -.018, -.006), t + A(0, .004, .01), .024, .0165, flat=((1, 0, 0), 1.35)), 'FT' + q, k=.016)
        for i in range(5): o = i - 2; r = .0118 if i == (0 if s > 0 else 4) else .0085; T1 = t + A(o * .0150, -.002, .012 + abs(o) * .004); T2 = T1 + A(o * .0016, -.006, -.040 + abs(o) * .004); b.add(seg(T1, T2, r, r * .86), 'FT' + q, k=.005); b.horn([T2 + A(0, .006, .004), T2 + A(0, .005, -.010), T2 + A(0, -.004, -.022)], [r * .62, r * .5, 0], 'FT' + q, 'nail', 5, 2)
    for i in range(20): y = .90 + i * .0258; z = .088 - .030 * np.exp(-((y - 1.03) / .09) ** 2) + (.016 * np.exp(-((y - 1.22) / .1) ** 2)) - .030 * smooth(1.34, 1.42, y); bn = 'PEL' if y < .97 else 'SP1' if y < 1.12 else 'CH' if y < 1.37 else 'NK'; b.add(seg((0, y, z - .012), (0, y - .010, z + .002), .0105, .0075), bn, 'rib', .008)
    b.add(seg((0, 1.33, .01), (0, 1.48, .012), .040, .036), ('CH', 'NK', 'HD'), k=.03); b.add(cord([(0, 1.345, -.045), (0, 1.41, -.034), (0, 1.455, -.035)], [.014, .0145, .013], 4), ('CH', 'NK'), 'sinew', .010); b.add(ball((0, 1.418, -.045), (.012, .013, .010)), 'NK', 'sinew', .008)
    # the skull, and the gap they went in by. It runs from the hairline to the chin, and it never closed
    H = 'HD'; b.add(ball((0, 1.585, .008), (.0735, .084, .092)), H, k=.02); b.add(ball((0, 1.52, .022), (.058, .048, .06)), H, k=.025); b.add(ball((0, 1.535, -.055), (.034, .088, .062)), H, 'mouth', .008, cut=True); b.add(ball((0, 1.60, -.02), (.03, .045, .05)), H, 'mouth', .01, cut=True)
    for s in (-1, 1):
        b.add(cord([(s * .070, 1.560, -.008), (s * .0735, 1.552, .018), (s * .071, 1.530, .022)], [.007, .009, .007], 3), H, 'hide', .008); b.sheet(lambda u, v, s=s: (s * (.071 + .020 * v * (1 + .2 * np.sin(u * 6)) ), 1.525 + .062 * u + .004 * np.sin(u * 3) * v, .012 + .018 * v + .010 * np.sin(u * np.pi) * v), 6, 3, H, 'ear')
    # what stands in the gap instead of a mind: the plug they left in, so that they could come back for the rest
    b.add(seg((0, 1.605, .006), (0, 1.605, -.030), .0215, .0215), H, 'port', .002); b.add(seg((0, 1.605, -.024), (0, 1.605, -.05), .0155, .0155), H, 'port', .001, cut=True)
    for i in range(9): a = i / 9 * 2 * np.pi; b.horn([(np.cos(a) * .0095, 1.605 + np.sin(a) * .0095, -.020), (np.cos(a) * .0095, 1.605 + np.sin(a) * .0095, -.034)], [.0013, .0011], H, 'pin', 4, 1)
    b.orb((0, 1.605, -.0262), .0035, H, 'led', 6)
    for i, (x0, x1, y1, z1) in enumerate(((-.012, -.020, 1.50, -.030), (.010, .016, 1.47, -.034), (.002, -.004, 1.455, -.050), (.015, .030, 1.53, -.010))): b.horn([(x0, 1.588, -.022), (x0 * 1.4, 1.565, -.055 - i * .006), (x1 * 1.1, mix(1.565, y1, .6), -.058), (x1, y1, z1)], [.0026, .0026, .0024, .0020], H, 'wire', 5, 3)
    b.horn([(0, 1.462, -.018), (.003, 1.470, -.050), (.006, 1.452, -.078), (.002, 1.418, -.094), (-.006, 1.392, -.088)], [.012, .0125, .0105, .007, 0], H, 'tongue', 7, 4)
    # the two halves of a face. Each has an eye, sewn shut, half a nose and half a mouth, and teeth have come up all along the cut edge
    for s, q, pt in ((-1, 'PL', 1), (1, 'PR', 2)):
        b.parts[pt] = .0036; b.parts[('w', pt)] = 2.2; P = lambda *v: b.add(*v, part=pt); M = lambda *p: (p[0] * s, p[1], p[2]); ad = lambda sh, m='hide', k=.008, cut=False: b.add(sh, q, m, k, cut, pt)
        ad(cord([M(.036, 1.638, -.050), M(.040, 1.60, -.076), M(.041, 1.55, -.082), M(.035, 1.50, -.078), M(.026, 1.463, -.068)], [.017, .0235, .0215, .0225, .0155], 5), k=.01); ad(ball(M(.045, 1.622, -.046), (.027, .034, .034)), k=.02); ad(seg(M(.020, 1.572, -.092), M(.022, 1.546, -.100), .0085, .0105), k=.012); ad(ball(M(.056, 1.585, -.045), (.020, .050, .032)), k=.016); ad(ball(M(.053, 1.510, -.040), (.017, .040, .034)), k=.016)
        ad(cord([M(.018, 1.615, -.098), M(.040, 1.620, -.096), M(.062, 1.606, -.066)], [.0075, .0085, .0075], 4), 'rib', .008); ad(cord([M(.030, 1.553, -.1005), M(.050, 1.556, -.085), M(.068, 1.560, -.048)], [.0085, .0092, .0075], 4), 'rib', .009)
        ad(ball(M(.036, 1.588, -.104), (.0165, .0125, .013)), 'socket', .007, True); ad(ball(M(.036, 1.588, -.0925), (.0135, .0105, .0095)), 'lid', .003); ad(cord([M(.0095, 1.594, -.096), M(.0085, 1.572, -.106), M(.0088, 1.552, -.117), M(.0125, 1.541, -.110)], [.0045, .0052, .0068, .0062], 4), 'hide', .007); ad(ball(M(.0110, 1.543, -.119), (.0034, .0032, .006)), 'socket', .003, True)
        ad(ball(M(.046, 1.522, -.098), (.016, .019, .012)), 'hide', .012, True); ad(cord([M(.008, 1.520, -.105), M(.020, 1.516, -.104), M(.031, 1.508, -.096)], [.0052, .005, .003], 4), 'lip', .004); ad(cord([M(.008, 1.500, -.103), M(.020, 1.500, -.101), M(.031, 1.506, -.095)], [.0058, .0052, .003], 4), 'lip', .004); ad(cord([M(.007, 1.5095, -.109), M(.030, 1.5072, -.103)], .0022, 2), 'mouth', .002, True); ad(cord([M(.010, 1.462, -.088), M(.030, 1.468, -.075), M(.050, 1.492, -.042)], [.010, .0098, .009], 4), 'rib', .009)
        ad(cord([M(.0135, 1.65, -.045), M(.0115, 1.60, -.078), M(.0105, 1.55, -.086), M(.0105, 1.50, -.084), M(.010, 1.462, -.072)], [.005, .0078, .0085, .0085, .005], 5), 'gum', .005)
        for i in range(11): y = mix(1.628, 1.468, i / 10); z = -.080 - .012 * np.sin(i / 10 * np.pi); l = (.013, .020, .011, .024, .015, .027, .014, .022, .012, .019, .010)[i] * (1 if s > 0 else .9 + .2 * (i % 2)); b.horn([M(.0135, y, z + .004), M(.0075 - l * .25, y - .002, z - .006), M(.005 - l * .62, y - .004 + .003 * np.sin(i * 2), z - .003)], [.0042, .0034, 0], q, 'tooth', 5, 2)
        for i in range(6): x = .0245 + i * .0046; b.horn([M(x, 1.5935, -.1045 + abs(i - 2) * .001), M(x + .0012, 1.588, -.1062 + abs(i - 2) * .001), M(x + .0002, 1.5825, -.1040 + abs(i - 2) * .001)], [.0008, .0009, .0008], q, 'thread', 4, 1)
    r = np.random.default_rng(4)
    for i in range(34):  # what hair is left
        a = r.uniform(-2.0, 2.0); e = r.uniform(.25, 1.1); d = A(np.sin(a) * np.sin(e), np.cos(e), np.cos(a) * np.sin(e)); p = A(0, 1.588, .008) + d * A(.073, .083, .091); l = r.uniform(.05, .19); o = A(d[0] * .03, 0, d[2] * .03 + .005); b.sheet(lambda u, v, p=p, o=o, l=l, a=a, k=r.uniform(.002, .0045): p + o * min(1, v * 2.2) + A(np.cos(a) * (u - .5) * k * (1 - v * .7), -l * v * v * 1.1 + .012 * v, -np.sin(a) * (u - .5) * k) + A(.006 * np.sin(v * 5 + a * 9), 0, .005 * np.cos(v * 4 + a * 5)), 1, 5, lambda v: {'HD': smooth(1.40, 1.50, v[:, 1]) + .02, 'NK': 1 - smooth(1.40, 1.50, v[:, 1])}, 'hair')
    # the gown. It ties at the back, and nobody has been round to tie it
    def gown(u, v):
        a = (.5 - u) * 5.5; y = mix(1.395, .60 - .05 * np.sin(u * 11) - .035 * np.sin(u * 27 + 1), v); t = smooth(0, .22, v); dr = smooth(.35, 1, v); w = mix(.145, .150, t) + .030 * dr; d = mix(.074, .108, t) + .030 * dr; f = .012 * np.sin(a * 5 + np.sin(v * 5) * 1.3) * smooth(.2, 1, v) + .004 * np.sin(a * 13 + v * 9); x = np.sin(a) * (w + f); z = -np.cos(a) * (d + f) + .010 - .012 * smooth(.2, 0, v); return (x, y - .050 * smooth(.9, 0, abs(np.sin(a))) * (1 - t) * (np.cos(a) > 0) + .008 * np.sin(a * 2), z)
    def gw(v):
        y = v[:, 1]; x = v[:, 0]; lo = smooth(.98, .62, y) * .62; L = smooth(.05, -.05, x); up = smooth(1.05, 1.18, y); m = smooth(.92, 1.0, y) * (1 - up); return {'THL': lo * L, 'THR': lo * (1 - L), 'CH': up, 'SP1': m, 'PEL': np.clip(1 - lo - up - m, 0, 1)}
    b.sheet(gown, 44, 26, gw, 'gown')
    for s in (-1, 1): b.sheet(lambda u, v, s=s: (s * (mix(.118, .185, v) + .0), mix(1.398, 1.30, v ** 1.2) + .030 * np.cos((u - .5) * 5) * (1 - v * .2) - .012, .012 + np.sin((u - .5) * 5) * mix(.058, .052, v)), 9, 5, lambda v, s=s: {'UA' + 'LR'[s > 0]: smooth(.13, .17, np.abs(v[:, 0])) + .05, 'CH': 1 - smooth(.13, .17, np.abs(v[:, 0]))}, 'gown')
    b.add(seg((-.221, .775, -.002), (-.223, .760, -.003), .0195, .0195), 'FAL', 'band', .001); b.horn([(-.2, 1.09, -.012), (-.19, 1.085, -.03), (-.20, 1.02, -.038), (-.215, .97, -.028)], [.0022, .0024, .0024, .0022], 'FAL', 'wire', 5, 3)
    tag = stampimg(360, 120, lambda d, t: (t('MERROW  CONTINUITY', 180, 24, 26), t('UPLOADED. THANK YOU.', 180, 62, 30), [d.rectangle((40 + i * 9, 88, 40 + i * 9 + (3 if i % 3 else 6), 112), 255) for i in range(31)])); num = stampimg(260, 70, lambda d, t: t('EMPTY  0417', 130, 36, 42))
    def paint(S):
        p = S.p; x, y, z = p.T; n1 = fbm(p, 11, 4, 3); n2 = fbm(p, 48, 3, 9); n3 = noise(p, 300, 5); sk = S.m('hide') + S.m('rib') + S.m('sinew') + S.m('lid') + S.m('ear') + S.m('lip') + S.m('socket')
        S.lay('#625d50'); S.lay('#746c5b', smooth(.45, .7, n1)); S.lay('#4a4741', smooth(.52, .3, n1) * .8); S.lay('#4a3b45', smooth(.56, .74, fbm(p, 8, 3, 33)) * .6); S.lay('#6d6a42', smooth(.6, .78, fbm(p, 6, 3, 44)) * .4)
        S.lay('#857c67', S.m('rib') * smooth(-.1, .6, S.cav) * .6); S.lay('#8c6d61', S.m('sinew') * .4); S.lay('#3c4048', veins(p, 11, 31, .025) * .55 * sk); S.lay('#5a2f3b', veins(p, 24, 37, .03) * .4 * sk)
        lo = smooth(.45, .05, y); S.lay('#4a3446', lo * smooth(.3, .6, n1 + .1) * .65); hd = smooth(.80, .58, y) * (np.abs(x) > .19); S.lay('#3c3236', hd * .7)  # the blood has gone down to the hands and feet, and stayed there
        S.lay('#6a5a4a', smooth(.66, .8, noise(p, 150, 8)) * .35 * sk); S.mul(.86 + .28 * n2); S.mul(.93 + .14 * n3)
        for (q, rr, d) in (((.06, 1.16, -.09), .032, 1), ((-.09, 1.05, .05), .045, 2), ((.03, 1.25, .1), .05, 3), ((.1, .68, .03), .035, 4), ((-.09, .5, -.04), .03, 5)):  # sores from lying too long
            k = np.linalg.norm(p - A(*q), axis=1) + (fbm(p, 50, 3, d) - .5) * .04; S.lay('#6b2f2a', smooth(rr, rr * .6, k) * .75 * sk); S.lay('#2d1210', smooth(rr * .55, rr * .25, k) * .85 * sk); S.lay('#a08a5e', smooth(.006, 0, np.abs(k - rr * .62)) * .4 * sk)
        ink = S.decal(num, (0, 1.305, .11), (-1, 0, 0), (0, 1, 0), .10, .027, .09); S.lay('#262c44', ink * sk * .75)
        S.lay('#4b2a2b', S.m('lip') * .6); S.lay('#3a2530', S.m('socket') * .7); S.lay('#6a5560', S.m('lid') * .7); S.lay('#77655c', S.m('ear') * .5)
        cut = (S.m('hide') + S.m('rib')) * smooth(.0115, .0065, np.abs(x) + (n2 - .5) * .008) * (y > 1.44) * (z < -.05); S.lay('#5b211d', cut * .85)
        S.lay('#5e2420', S.m('gum')); S.lay('#96564a', S.m('gum') * smooth(0, .8, S.cav) * .5); S.lay('#250908', S.m('mouth')); S.lay('#5a1d1a', S.m('mouth') * smooth(.45, .7, n2) * .7); S.lay('#6c3030', S.m('tongue')); S.lay('#35151a', S.m('tongue') * smooth(.5, .7, n2) * .6)
        for t, c in (('tooth', '#a1946f'), ('nail', '#6d6045')): S.lay(c, S.m(t)); S.lay('#3c2c1a', S.m(t) * smooth(.4, .72, fbm(p, 130, 3, 6)) * .75)
        S.lay('#15120f', S.m('thread')); S.lay('#2a2622', S.m('hair')); S.lay('#4c4740', S.m('hair') * smooth(.5, .8, noise(p * A(1, .05, 1), 500, 2)) * .7); S.lay('#1b1c1e', S.m('wire')); S.lay('#7b2a1c', S.m('wire') * (np.sin(x * 900) > .3) * .5)
        S.lay('#4c5052', S.m('port')); S.lay('#8a8e8c', S.m('port') * smooth(.2, .9, S.cav) * .6); S.lay('#4a1410', S.m('port') * smooth(.45, .65, n2) * .7); S.lay('#a8873c', S.m('pin')); S.lay('#ff7a30', S.m('led')); S.lay('#9b9c94', S.m('band')); S.lay('#20242c', S.m('band') * (np.sin(y * 1500) > .2) * (np.abs(y - .768) < .004) * (np.arctan2(z, x + .222) % .5 > .2))
        g = S.m('gown') > .5
        if g.any():
            w = np.ones(len(p)) * g; c = np.sin(x * 2600) * .5 + np.sin(y * 2600) * .5; S.lay('#4c5853', w); S.lay('#626f67', w * smooth(.4, .7, n1) * .7); S.mul(1 + c * .05 * w)
            gx = (np.arctan2(x, -z) * .15) % .042 - .021; gy = y % .042 - .021; S.lay('#3e5a63', w * ((np.abs(gx) < .0016) & (np.abs(gy) < .006) | (np.abs(gy) < .0016) & (np.abs(gx) < .006)) * .75)
            bl = smooth(.50, .66, fbm(p, 7, 4, 91)) * smooth(1.42, 1.0, y) * (z < .03); S.lay('#4a1a14', w * bl * .85); S.lay('#23100d', w * smooth(.62, .74, fbm(p, 7, 4, 91)) * (z < .03) * .8); S.lay('#5b5334', w * smooth(.55, .72, fbm(p, 5, 3, 17)) * smooth(1.0, .8, y) * .75); S.lay('#2a2620', w * smooth(.74, .60, y) * smooth(.3, .6, n2 + .15) * .85)
            S.lay('#1c2b33', w * S.decal(tag, (.045, 1.235, -.11), (-1, 0, 0), (0, 1, 0), .095, .032, .06)); S.lay('#3a0f0c', w * smooth(1.30, 1.42, y) * (z < 0) * smooth(.3, .6, n2 + .1) * .9)
        S.lay('#16110f', smooth(.75, .2, S.ao) * .62); S.mul(.72 + .42 * S.ao); S.mul(1 + np.clip(S.cav, -.9, .9) * .2)
    b.paint = paint; return b

# ---------- the ceiling hanger. Six arms from three donors on one ribcage: it was made to lift the sick without hurting them. The third donor is still in there, asleep
def hang():
    b = Beast('hang', 512, .0042, 13000, 1400, .012); B = b.bone; b.sharp = dict(staple=.0006); Y = .30; b.dense = lambda c: np.where((c[:, 2] < -.24) & (np.abs(c[:, 0]) < .1), 1.9, np.where((c[:, 1] > Y + .06) & (np.abs(c[:, 0]) < .1), 1.35, 1.)); b.fine = lambda c: np.where((np.abs(c[:, 0]) < .1) & ((c[:, 2] < -.26) | (c[:, 1] > Y + .07) & (np.abs(c[:, 2] - .02) < .09)), 6, np.where(c[:, 1] < .05, 3, 1))
    B('HIP', (0, Y, .12), (0, Y - .01, .30)); B('CH', (0, Y + .02, -.16), (0, Y, .12)); B('NK', (0, Y + .005, -.26), (0, Y + .02, -.16)); B('HD', (0, Y - .005, -.26), (0, Y - .01, -.37)); arms = []
    for j, n in enumerate('ABC'):
        for s, q in ((-1, 'L'), (1, 'R')):
            z = -.13 + j * .135; sh = A(s * .088, Y + .012, z); el = A(s * .285, Y + .165 - (j == 1) * .015, z + (j - 1) * .12); w = A(s * .352, .052, z + (j - 1) * .25); f = A(s * .405, .008, z + (j - 1) * .30 - (.03 if j < 1 else -.01 if j > 1 else .01)); arms.append((n + q, s, j, sh, el, w, f)); B('U' + n + q, sh, el, (0, 1, 0)); B('D' + n + q, el, w, (0, 1, 0)); B('H' + n + q, w, f, (0, 1, 0))
    b.add(ball((0, Y + .02, -.045), (.104, .088, .155)), 'CH'); b.add(ball((0, Y + .018, -.13), (.108, .078, .07)), 'CH', k=.03); b.add(ball((0, Y + .004, .13), (.062, .048, .11)), ('CH', 'HIP'), k=.05); b.add(ball((0, Y - .002, .225), (.066, .050, .07)), 'HIP', k=.03); b.add(ball((0, Y - .055, .12), (.06, .035, .09)), 'HIP', k=.03, cut=True)
    for s in (-1, 1): b.add(ball((s * .034, Y - .012, .30), (.030, .030, .036)), 'HIP', k=.018)  # where the legs were taken off
    for i in range(8):
        z = -.155 + i * .033; w = .104 * np.sqrt(max(.1, 1 - ((z + .045) / .165) ** 2)) + .003; h = .088 * np.sqrt(max(.1, 1 - ((z + .045) / .165) ** 2))
        for s in (-1, 1): b.add(cord([(s * .014, Y + .024 + h, z - .01), (s * w * .74, Y + .02 + h * .72, z - .004), (s * w, Y + .016, z + .008), (s * w * .76, Y + .02 - h * .74, z + .018), (s * .012, Y + .018 - h, z + .008)], [.004, .0068, .0074, .0068, .004], 4), 'CH', 'rib', .008)
    for i in range(17): t = i / 16; z = mix(-.215, .30, t); y = Y + .012 + .096 * np.sqrt(max(.08, 1 - ((z + .03) / .25) ** 2)) * (1 - .25 * smooth(.06, .2, z)); -.065 < z < .095 or b.add(ball((0, y, z), (.0085, .0095, .0105)), 'CH' if z < .12 else 'HIP', 'rib', .009)
    # the one who is still asleep in there. The face has settled against the inside of the back
    F = lambda x, z, up: (x * 1.12, Y + .036 + .084 * np.sqrt(max(.1, 1 - ((z + .045) / .22) ** 2 - (x / .125) ** 2)) + up, z * 1.12 - .004); c = 'CH'; m = 'face'
    b.add(ball(F(0, .012, -.024), (.064, .032, .084)), c, m, .016); b.add(cord([F(-.040, -.022, .002), F(-.016, -.026, .010), F(0, -.021, .009), F(.016, -.026, .010), F(.040, -.022, .002)], [.007, .009, .008, .009, .007], 4), c, m, .010); b.add(cord([F(0, -.018, .010), F(0, .004, .020), F(0, .016, .024)], [.005, .0062, .0078], 4), c, m, .012)
    for s in (-1, 1): b.add(ball(F(s * .021, -.008, .012), (.0135, .009, .0095)), c, 'socket', .008, cut=True); b.add(ball(F(s * .021, -.007, .002), (.0105, .0075, .0075)), c, m, .003); b.add(cord([F(s * .011, -.005, .0095), F(s * .021, -.002, .0095), F(s * .031, -.005, .0075)], .0014, 3), c, 'line', .002, cut=True); b.add(ball(F(s * .032, .014, .000), (.014, .010, .012)), c, m, .010); b.add(ball(F(s * .0062, .0185, .0175), (.0035, .003, .003)), c, 'line', .003, cut=True)
    b.add(cord([F(-.020, .040, .004), F(-.008, .0365, .012), F(0, .038, .012), F(.008, .0365, .012), F(.020, .040, .004)], [.003, .0048, .0042, .0048, .003], 4), c, 'lip', .004); b.add(cord([F(-.018, .044, .004), F(0, .0485, .012), F(.018, .044, .004)], [.003, .0058, .003], 4), c, 'lip', .004); b.add(cord([F(-.021, .0415, .010), F(0, .0425, .018), F(.021, .0415, .010)], .0018, 4), c, 'line', .002, cut=True); b.add(ball(F(0, .066, -.004), (.014, .012, .011)), c, m, .012)
    # the neck, and what was fitted to the end of it
    b.add(cord([(0, Y + .018, -.16), (0, Y + .006, -.22), (0, Y - .002, -.275)], [.062, .047, .050], 5), ('CH', 'NK'), k=.03)
    for i in range(7): a = i / 7 * 2 * np.pi + .2; c_, s_ = np.cos(a), np.sin(a); b.add(cord([(c_ * .06, Y + .018 + s_ * .055, -.165), (c_ * .047, Y + .006 + s_ * .046, -.22), (c_ * .050, Y - .002 + s_ * .050, -.285)], .0062, 4), ('CH', 'NK'), 'sinew', .008)
    H = 'HD'; my = Y - .008; b.add(ball((0, my + .002, -.30), (.066, .063, .052)), H, k=.025); th = np.linspace(0, 2 * np.pi, 17); b.add(cord([(np.cos(a) * .046, my + np.sin(a) * .045, -.348 - .004 * np.sin(a * 5)) for a in th], [.0135 + .003 * np.sin(i * 2.4) for i in range(17)], 2), H, 'gum', .010); b.add(seg((0, my, -.40), (0, my, -.285), .036, .016), H, 'mouth', .008, cut=True)
    for ring, (rr, z, l, n) in enumerate(((.0425, -.355, .032, 13), (.034, -.338, .022, 11), (.026, -.318, .015, 8))):
        for i in range(n): a = (i + ring * .5) / n * 2 * np.pi; d = A(np.cos(a), np.sin(a), 0); p = A(0, my, z) + d * rr; q = l * (1 + .28 * np.sin(i * 2.7)); b.horn([p + d * .004, p - d * q * .35 + A(0, 0, -.010), p - d * q * .85 + A(0, 0, -.005)], [.0050 - ring * .0008, .0038, 0], H, 'tooth', 5, 2)
    for s in (-1, 1):
        for (x, y, z, r) in ((.050, .036, -.322, .0108), (.063, .010, -.312, .0078), (.030, .054, -.315, .0068)): p = (s * x, my + y, z); b.add(ball(p, r * 1.35), H, 'hide', .008); b.orb((s * (x + .003), my + y + .003, z - r * .62), r, H, 'eye', 9)
    # arms. Three pairs, three people: one tattooed, one old, one with a ring still on
    for (n, s, j, sh, el, w, f) in arms:
        U, D, P = 'U' + n, 'D' + n, 'H' + n; m = ('armA', 'armB', 'armC')[j]; b.add(ball(sh + A(-s * .006, .004, 0), (.036, .036, .038)), ('CH', U), m, .018); limb(b, sh, el, w, (.033, .0205, .0125), U, D, m, ben=(0, 1, 0), kk=.014); b.add(ball(el + A(s * .004, .010, 0), (.0135, .014, .0135)), D, 'rib', .008); b.add(seg(mix(el, w, .3) + A(s * .012, .006, 0), w + A(s * .006, .004, 0), .0036, .0034), D, 'sinew', .005)
        ax = unit(el - sh); e1 = unit(np.cross(ax, A(0, 0, 1))); e2 = np.cross(ax, e1); c0 = sh + ax * .040; on = lambda a, r: c0 + (e1 * np.cos(a) + e2 * np.sin(a)) * r; b.add(cord([on(a, .0335) for a in np.linspace(0, 2 * np.pi, 13)], .0046, 2), U, 'scar', .006)
        for q in range(9): a = q / 9 * 2 * np.pi; b.horn([on(a, .034) - ax * .012, on(a, .040) - ax * .009, on(a, .040) + ax * .009, on(a, .034) + ax * .012], [.0011] * 4, U, 'staple', 4, 1)
        d = unit((f - w) * A(1, 0, 1)); e = A(-d[2], 0, d[0]); pm = w + d * .030 + A(0, -.026, 0); b.add(seg(w, pm, .0135, .0160, flat=(tuple(A(0, 1, 0)), .62)), P, m, .010)
        for i in range(5):
            if i == 4: k0 = w + d * .008 + e * s * .016 + A(0, -.018, 0); g = unit(d * .55 + e * s * .9); l1, l2, r = .030, .028, .0074
            else: o = (i - 1.5); k0 = pm + e * o * .0118 + A(0, 0, 0); g = unit(d + e * o * .30); l1, l2, r = .040 - abs(o) * .004, .034 - abs(o) * .004, .0070
            k1 = k0 + g * l1 + A(0, .008, 0); k2 = k1 + g * l2 * .96; k2[1] = .009; b.add(ball(k0 + A(0, .005, 0), r * 1.1), P, 'rib', .005); b.add(seg(k0, k1, r, r * .82), P, m, .005); b.add(ball(k1 + A(0, .002, 0), r * .92), P, 'rib', .004); b.add(seg(k1, k2, r * .84, r * .62), P, m, .004); b.horn([k2 + A(0, .003, 0) - g * .004, k2 + g * .010 + A(0, .003, 0), k2 + g * .024 + A(0, -.006, 0)], [.0046, .0038, 0], P, 'nail', 5, 2)
        if n == 'CL': k = pm + e * .5 * .0118 + d * .02 + A(0, .004, 0); b.add(cord([k + (e * np.cos(a) + A(0, 1, 0) * np.sin(a)) * .0082 for a in np.linspace(0, 2 * np.pi, 9)], .0016, 2), P, 'gold', .0006)
    ink = stampimg(150, 300, lambda d, t: (t('STAY', 75, 50, 52), d.line((75, 90, 75, 250), 255, 8), d.line((40, 130, 110, 130), 255, 8), d.ellipse((45, 195, 105, 255), outline=255, width=7))); lot = stampimg(300, 80, lambda d, t: (t('DONOR 3 OF 3', 150, 26, 36), t('DO NOT WAKE', 150, 62, 24)))
    def paint(S):
        p = S.p; x, y, z = p.T; n1 = fbm(p, 14, 4, 3); n2 = fbm(p, 60, 3, 9); n3 = noise(p, 340, 5); sk = np.ones(len(p)); 
        for t in ('eye', 'tooth', 'staple', 'nail', 'mouth', 'gold'): sk = sk - S.m(t)
        S.lay('#6b6255'); S.lay('#7f7463', smooth(.45, .7, n1)); S.lay('#4d4840', smooth(.52, .3, n1) * .8); S.lay('#54404a', smooth(.55, .74, fbm(p, 10, 3, 33)) * .6); S.lay('#6f6053', S.m('armA')); S.lay('#8a8274', S.m('armB') * .8); S.lay('#4f3c30', S.m('armC') * .85); S.mul(1 - .16 * smooth(.5, .35, n1) * sk)
        S.lay('#8d826c', S.m('rib') * smooth(-.1, .6, S.cav) * .55 * (1 - S.m('armC'))); S.lay('#8a7466', S.m('face') * .6); S.lay('#6d3f3c', S.m('lip') * .7); S.lay('#3b2b30', S.m('socket') * .6); S.lay('#2a1c1c', S.m('line') * .9); S.lay('#8b5f52', S.m('sinew') * .5)
        S.lay('#3f4452', veins(p, 14, 31, .028) * .55 * sk); S.lay('#5c2f3a', veins(p, 30, 37, .03) * .35 * sk); S.mul(.86 + .28 * n2); S.mul(.93 + .14 * n3); S.lay('#4a3a2e', smooth(.68, .8, noise(p, 170, 8)) * .4 * (S.m('armB') + S.m('hide')))
        raw = smooth(.60, .72, fbm(p, 9, 3, 71)) * (z < -.17); S.lay('#6a2a24', raw * .7 * sk); S.lay('#7d4038', S.m('scar') * .8); S.lay('#a4786a', S.m('scar') * smooth(.1, .7, S.cav) * .5); S.lay('#2a1512', S.m('scar') * smooth(-.1, -.5, S.cav) * .8)
        S.lay('#1f2a3c', S.decal(ink, (.20, Y + .11, -.18), (.79, .62, -.5), (0, .1, -1), .05, .10, .09) * S.m('armA') * .8); S.lay('#2b2f3a', S.decal(lot, (0, Y + .06, .155), (-1, 0, 0), (0, 0, -1), .088, .026, .08) * .85)
        st = smooth(.03, .012, np.abs(z - .292)) * (np.abs(x) < .08); S.lay('#4e211d', st * .8 * sk); ha = smooth(.06, .01, y); S.lay('#2e2622', ha * .75 * smooth(.25, .6, n2 + ha * .3) * sk); S.lay('#3b2a30', (S.m('armA') + S.m('armB') + S.m('armC')) * smooth(.12, .02, y) * .5)
        S.lay('#6b2b28', S.m('gum')); S.lay('#9a5548', S.m('gum') * smooth(.1, .9, S.cav) * .5); S.lay('#1f0706', S.m('mouth')); S.lay('#3a0d0a', smooth(-.30, -.36, z) * smooth(.4, .65, n2) * .6 * sk)
        for t, c in (('tooth', '#a3966f'), ('nail', '#6a5c42')): S.lay(c, S.m(t)); S.lay('#3a2a19', S.m(t) * smooth(.4, .72, fbm(p, 150, 3, 6)) * .75)
        S.lay('#8f9189', S.m('eye')); S.lay('#6e2b28', S.m('eye') * veins(p, 120, 5, .05) * .8); g = S.n @ unit((0, .25, -1)); S.lay('#4b5154', S.m('eye') * smooth(.72, .82, g)); S.lay('#16181a', S.m('eye') * smooth(.92, .95, g)); S.lay('#7b7f80', S.m('staple')); S.lay('#4a2c1c', S.m('staple') * smooth(.5, .7, n2)); S.lay('#b08a32', S.m('gold'))
        S.lay('#15100e', smooth(.75, .2, S.ao) * .6); S.mul(.72 + .42 * S.ao); S.mul(1 + np.clip(S.cav, -.9, .9) * .2)
    b.paint = paint; return b
