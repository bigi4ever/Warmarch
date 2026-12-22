# Renders the campaign map of chapter 1 (assets/campaign/map1.jpg) with Blender's Python module (pip install bpy).
# Run: python tools/campaign-map.py OUT.jpg [width] [samples]. It also prints where each battle stands on the 1200x600 map.
import bpy, sys, math, random # --clear leaves the mist out (it is then added after painting)
import numpy as np
from mathutils import Vector, noise
from bpy_extras.object_utils import world_to_camera_view
OUT = sys.argv[1]; W = int(sys.argv[2]) if len(sys.argv) > 2 else 1600; SPP = int(sys.argv[3]) if len(sys.argv) > 3 else 64
random.seed(7); rng = np.random.default_rng(7)
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene

# ---- the land -------------------------------------------------------------------------------
X0, X1, Y0, Y1, NX, NY = -5, 17, -3.5, 13, 880, 660
NODES = [(1.75, 1.55), (3.75, 3.05), (6.0, 1.45), (8.05, 3.05), (10.2, 1.75)]
xs = np.linspace(X0, X1, NX); ys = np.linspace(Y0, Y1, NY); X, Y = np.meshgrid(xs, ys)
def vnoise(x, y, seed):
    r = np.random.default_rng(seed); g = r.random((257, 257))
    xi = np.floor(x).astype(int); yi = np.floor(y).astype(int); fx = x - xi; fy = y - yi
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); a = lambda i, j: g[(yi + j) % 256, (xi + i) % 256]
    return (a(0, 0) * (1 - fx) + a(1, 0) * fx) * (1 - fy) + (a(0, 1) * (1 - fx) + a(1, 1) * fx) * fy
def fbm(x, y, o, seed): return sum(vnoise(x * 2 ** i + 17 * i, y * 2 ** i + 9 * i, seed + i) / 2 ** (i + 1) for i in range(o))
def ridged(x, y, o, seed):
    h = 0; w = 1
    for i in range(o):
        n = (1 - np.abs(2 * vnoise(x * 2 ** i + 31 * i, y * 2 ** i + 13 * i, seed + i) - 1)) ** 2 * w
        h = h + n / 2 ** (i + 1); w = np.clip(n * 1.8, 0, 1)
    return h
S = lambda a, b, v: np.clip((v - a) / (b - a), 0, 1) ** 2 * (3 - 2 * np.clip((v - a) / (b - a), 0, 1))
riverx = lambda y: 2.62 + 0.42 * np.sin(y * 0.95 + 0.4) + 0.16 * np.sin(y * 2.3) - 0.05 * y
road = []
for (ax, ay), (bx, by) in zip(NODES, NODES[1:]):
    for t in np.linspace(0, 1, 60): mx = (ax + bx) / 2; road.append(((1-t)**3*ax + 3*(1-t)**2*t*mx + 3*(1-t)*t*t*mx + t**3*bx, (1-t)**3*ay + 3*(1-t)**2*t*ay + 3*(1-t)*t*t*by + t**3*by))
road = np.array(road); road[:, 1] += 0.07 * np.sin(road[:, 0] * 5) * np.minimum(1, np.min(np.hypot(road[:, None, 0] - np.array(NODES)[None, :, 0], road[:, None, 1] - np.array(NODES)[None, :, 1]), axis=1) * 2)
dr = np.full(X.shape, 9.0)
for px, py in road: dr = np.minimum(dr, np.hypot(X - px, Y - py))
H = 0.16 * fbm(X * 0.9, Y * 0.9, 5, 3) + 0.22 * fbm(X * 0.35, Y * 0.35, 3, 40)
warp = fbm(X * 0.7, Y * 0.7, 4, 90) - 0.5
mask = S(4.0, 5.8, Y + 1.2 * warp) * (0.35 + 0.65 * np.exp(-((X - 5.2) / 3.6) ** 2)) + 0.75 * S(7, 10, Y)
mount = ridged(X * 0.42 + warp * 0.5, Y * 0.42 + warp * 0.5, 7, 200)
H += 4.3 * np.clip(mask, 0, 1.1) * mount
H = H * (1 - 0.8 * (1 - S(0.05, 0.4, dr))) + 0.12 * (1 - S(0.05, 0.4, dr))
d = np.abs(X - riverx(Y)); valley = 1 - S(0.12, 0.95, d); H = H * (1 - valley) + (-0.10 + 0.16 * S(0.12, 0.3, d)) * valley
gy, gx = np.gradient(H, ys, xs); slope = np.hypot(gx, gy)
hsv = lambda h: np.array([((int(h[i:i+2], 16) / 255) ** 2.2) for i in (1, 3, 5)])
mix = lambda a, b, t: a * (1 - t[..., None]) + b * t[..., None]
n1 = fbm(X * 3, Y * 3, 4, 300); n2 = fbm(X * 0.8, Y * 0.8, 4, 330)
C = np.zeros(X.shape + (3,)) + hsv('#56662c')
C = mix(C, hsv('#6e7434'), S(0.35, 0.65, n1)); C = mix(C, hsv('#38501f'), S(0.5, 0.7, n2) * 0.7)
east = S(6.6, 9.2, X + 1.5 * (n2 - 0.5)); C = mix(C, mix(np.zeros(C.shape) + hsv('#8a6334'), hsv('#6a3f24'), S(0.35, 0.65, n1)), east)
dead = S(11.2, 12.8, X + 0.35 * (Y - 2) + 1.2 * (n2 - 0.5)); C = mix(C, hsv('#38343f'), dead)
C = mix(C, mix(np.zeros(C.shape) + hsv('#5a5550'), hsv('#7a7168'), n1), S(0.5, 1.0, slope))
C = mix(C, hsv('#eef2fa'), S(1.15, 1.7, H + 0.7 * (n1 - 0.5)) * (1 - S(1.7, 2.8, slope)))
C = mix(C, hsv('#a88a5e'), (1 - S(0.045, 0.1, dr + 0.04 * (n1 - 0.5))) * 0.95)
C = mix(C, hsv('#8a7a58'), (1 - S(0.2, 0.34, d)) * 0.8)

def mat(name, col, rough=0.9, metal=0, emit=None, k=0, attr=False, bump=0, scale=40):
    m = bpy.data.materials.new(name); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; b = N['Principled BSDF']
    b.inputs['Base Color'].default_value = (*hsv(col), 1); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    if emit: b.inputs['Emission Color'].default_value = (*hsv(emit), 1); b.inputs['Emission Strength'].default_value = k
    if attr: a = N.new('ShaderNodeVertexColor'); a.layer_name = 'Col'; L.new(a.outputs[0], b.inputs['Base Color'])
    if bump:
        t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = scale; t.inputs['Detail'].default_value = 8
        q = N.new('ShaderNodeTexCoord'); L.new(q.outputs['Object'], t.inputs['Vector'])
        u = N.new('ShaderNodeBump'); u.inputs['Strength'].default_value = bump; u.inputs['Distance'].default_value = 0.02; L.new(t.outputs[0], u.inputs['Height']); L.new(u.outputs[0], b.inputs['Normal'])
    return m
def mesh(name, v, f, m, smooth=False):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); me.materials.append(m)
    if smooth: me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return me
def put(me, loc=(0, 0, 0), s=1, rz=0, rx=0, ry=0):
    o = bpy.data.objects.new(me.name, me); o.location = loc; o.scale = (s, s, s) if np.isscalar(s) else s; o.rotation_euler = (rx, ry, rz); sc.collection.objects.link(o); return o
idx = np.arange(NX * NY).reshape(NY, NX)
F = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
land = mesh('land', np.stack([X, Y, H], -1).reshape(-1, 3).tolist(), F.tolist(), mat('land', '#ffffff', 0.95, attr=True, bump=0.5, scale=14), True)
ca = land.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT'); ca.data.foreach_set('color', np.concatenate([C, np.ones(X.shape + (1,))], -1).reshape(-1).astype('f4')); put(land)
wm = mat('water', '#0f3a4a', 0.12, bump=0.25, scale=9)
put(mesh('water', [(X0, Y0, 0), (X1, Y0, 0), (X1, Y1, 0), (X0, Y1, 0)], [(0, 1, 2, 3)], wm), (0, 0, -0.035))
def hz(x, y): return float(H[min(NY - 1, max(0, round((y - Y0) / (Y1 - Y0) * (NY - 1)))), min(NX - 1, max(0, round((x - X0) / (X1 - X0) * (NX - 1))))])
def at(A, x, y): return float(A[min(NY - 1, max(0, round((y - Y0) / (Y1 - Y0) * (NY - 1)))), min(NX - 1, max(0, round((x - X0) / (X1 - X0) * (NX - 1))))])

# ---- trees -----------------------------------------------------------------------------------
def pine(m):
    v, f = [], []
    for k in range(7):
        z0 = 0.12 + k * 0.125; r = 0.27 * (1 - k / 7.6); n = 11; b = len(v); v.append((0, 0, z0 + 0.25))
        for i in range(n * 2): a = math.pi * i / n + k; q = r * (1 if i % 2 else 0.62) * random.uniform(0.85, 1.12); v.append((q * math.cos(a), q * math.sin(a), z0 - (0.05 if i % 2 else 0)))
        f += [(b, b + 1 + i, b + 1 + (i + 1) % (n * 2)) for i in range(n * 2)]
    return mesh('pine', v, f, m)
def broad(m):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4); o = bpy.context.object; me = o.data; s = random.random() * 50
    for w in me.vertices:
        p = w.co.copy(); q = 1 + 0.45 * noise.noise(p * 1.6 + Vector((s, 0, 0))) + 0.3 * noise.noise(p * 5 + Vector((0, s, 0))) + 0.16 * noise.noise(p * 13)
        w.co = Vector((p.x * 0.3 * q, p.y * 0.3 * q, 0.42 + p.z * 0.33 * q))
    me.materials.append(m); bpy.data.objects.remove(o); return me
pines = [pine(mat('p%d' % i, c)) for i, c in enumerate(('#1d3820', '#24452a', '#2e4a26', '#1a3026'))]
greens = [broad(mat('g%d' % i, c)) for i, c in enumerate(('#3c5a1e', '#4d6826', '#2f4c1c'))]
rusts = [broad(mat('r%d' % i, c)) for i, c in enumerate(('#a8561c', '#8a3a18', '#b07a24'))]
bare = []
bm = mat('bare', '#1c181c')
for q in range(3):
    v, f = [], []
    def br(p, dvec, l, r, k):
        e = p + dvec * l; b = len(v); s = dvec.orthogonal().normalized(); t = dvec.cross(s)
        for c, rr in ((p, r), (e, r * 0.55)): v.extend([tuple(c + s * rr), tuple(c + t * rr), tuple(c - s * rr), tuple(c - t * rr)])
        f.extend([(b + i, b + (i + 1) % 4, b + 4 + (i + 1) % 4, b + 4 + i) for i in range(4)])
        if k:
            for _ in range(3): br(e, (dvec + Vector([random.uniform(-.8, .8) for _ in range(3)])).normalized(), l * 0.68, r * 0.55, k - 1)
    br(Vector((0, 0, 0)), Vector((0, 0, 1)), 0.32, 0.03, 4); bare.append(mesh('bare', v, f, bm))
forest = fbm(X * 1.1, Y * 1.1, 4, 500)
n = 0
for _ in range(60000):
    x = random.uniform(-3, 15); y = random.uniform(-2.5, 8); h = hz(x, y)
    if at(slope, x, y) > 0.95 or h > 1.15 or at(d, x, y) < 0.27 or at(dr, x, y) < 0.13 + 0.12 * random.random(): continue
    if min(math.hypot(x - a, y - b) for a, b in NODES) < 0.42 or math.hypot(x - 1.35, y - 2.4) < 0.75 or math.hypot(x - 10.4, y - 2.8) < 1.05 or math.hypot(x - 7.9, y - 3.75) < 0.5: continue
    fo = at(forest, x, y); wood = math.exp(-((x - 5.95) / 1.25) ** 2 - ((y - 1.5) / 1.25) ** 2); dd = at(dead, x, y)
    p = (S(0.5, 0.62, np.array(fo)) * 0.5 + 0.02 + wood * 0.95) * (0.18 if x > 7.4 else 1) * (0.5 if dd > 0.4 else 1)
    if random.random() > p: continue
    k = random.choice(bare) if dd > 0.35 else random.choice(rusts) if x > 7.1 + random.uniform(-.7, .7) else random.choice(pines) if wood > 0.12 or h > 0.45 or random.random() < 0.35 else random.choice(greens)
    put(k, (x, y, h - 0.02), random.uniform(0.2, 0.34) * (1.25 if wood > .3 else 1), random.uniform(0, 6.28)); n += 1
print('trees', n)

# ---- buildings ---------------------------------------------------------------------------------
stone = mat('stone', '#a89f90', bump=0.6, scale=60); roof = mat('roof', '#23406e', 0.6, bump=0.3, scale=80); wood = mat('wood', '#4a2f1c', bump=0.7, scale=50); dark = mat('dark', '#1a1212')
red = mat('red', '#7a1c14', 0.8); blue = mat('blue', '#1f4fa8', 0.8); fire = mat('fire', '#ff7a1a', emit='#ff6a14', k=22); lit = mat('lit', '#ffc060', emit='#ffb040', k=7); bone = mat('bone', '#c8bda4')
def cyl(p, r, h, m, r2=None, n=20):
    r2 = r if r2 is None else r2; v = [(r * math.cos(6.2832 * i / n), r * math.sin(6.2832 * i / n), 0) for i in range(n)] + [(r2 * math.cos(6.2832 * i / n), r2 * math.sin(6.2832 * i / n), h) for i in range(n)]
    return put(mesh('c', v, [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)] + [tuple(range(n, 2 * n))], m), p)
def box(p, s, m, rz=0): a, b, c = s; return put(mesh('b', [(x * a, y * b, z * c) for z in (0, 1) for x, y in ((-.5, -.5), (.5, -.5), (.5, .5), (-.5, .5))], [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)], m), p, 1, rz)
def tower(x, y, z, r, h, cone=True):
    cyl((x, y, z - .1), r * 1.08, h + .1, stone, r); cyl((x, y, z + h), r * 1.22, 0.05, stone)
    for i in range(10): a = 6.2832 * i / 10; box((x + r * 1.13 * math.cos(a), y + r * 1.13 * math.sin(a), z + h + .05), (.035, .035, .04), stone, a)
    if cone: cyl((x, y, z + h + .05), r * 1.08, r * 3, roof, 0.002)
    for i in range(3): box((x + (i - 1) * r * .5, y - r * .97, z + h * (.45 + .18 * (i % 2))), (.018, .03, .045), lit)
def wall(a, b, z, h, m=stone, t=.07):
    L = math.dist(a, b); ang = math.atan2(b[1] - a[1], b[0] - a[0]); box(((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, z - .1), (L, t, h + .1), m, ang)
    for i in range(int(L / .07)): q = (i + .5) / int(L / .07); box((a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, z + h), (.035, t, .035), m, ang)
def flag(x, y, z, m, h=.22): cyl((x, y, z), .006, h, dark, n=6); put(mesh('f', [(0, 0, 0), (.16, .03, -.02), (.17, .0, -.09), (0, 0, -.08)], [(0, 1, 2, 3)], m), (x, y, z + h))
cx, cy = 1.35, 2.45; z = hz(cx, cy)
q = [(cx - .42, cy - .34), (cx + .42, cy - .34), (cx + .42, cy + .36), (cx - .42, cy + .36)]
for i in range(4): wall(q[i], q[(i + 1) % 4], z, .27); tower(*q[i], z, .1, .4)
box((cx, cy + .05, z), (.42, .36, .46), stone); tower(cx - .16, cy + .16, z, .11, .72); tower(cx + .17, cy + .1, z, .09, .6); tower(cx + .02, cy + .2, z, .13, .98)
for s in (-.1, .1): tower(cx + s, cy - .37, z, .06, .36, False)
box((cx, cy - .385, z), (.1, .03, .16), dark); flag(cx + .02, cy + .2, z + 1.4, blue)
for _ in range(16): a = random.uniform(3.5, 6); r = random.uniform(.62, .85); x, y = cx + r * math.cos(a), cy + r * math.sin(a); h = hz(x, y); s = random.uniform(.07, .1); rr = random.random() * 3; box((x, y, h - .02), (s * 1.3, s, s * .8), stone, rr); put(mesh('h', [(-.7, -.6, 0), (.7, -.6, 0), (.7, .6, 0), (-.7, .6, 0), (-.7, 0, .6), (.7, 0, .6)], [(0, 1, 5, 4), (2, 3, 4, 5), (1, 2, 5), (3, 0, 4)], wood), (x, y, h - .02 + s * .8), s, rr)
def smoke(x, y, z, s):
    for i in range(1): pass
# the burnt camp: tents and broken palisade
cx, cy = 7.95, 3.8; canvas = mat('canvas', '#8a7c62', bump=.4)
for i, (a, b) in enumerate(((-.2, 0), (.12, .16), (.28, -.1))): cyl((cx + a, cy + b, hz(cx + a, cy + b) - .02), .13, .2, canvas if i < 2 else dark, .004, 8)
for i in range(22):
    a = i / 22 * 6.28; x, y = cx + .48 * math.cos(a), cy + .34 * math.sin(a)
    if random.random() < .7: o = cyl((x, y, hz(x, y) - .03), .018, random.uniform(.08, .2), wood, .004, 6); o.rotation_euler = (random.uniform(-.3, .3), random.uniform(-.3, .3), 0)
for a, b in ((.3, -.1), (-.05, -.12)): cyl((cx + a, cy + b, hz(cx + a, cy + b)), .03, .09, fire, .002, 7)
# Dorga's gate: a dark timber fortress with spikes, bones and torches
cx, cy = 10.4, 2.8; z = hz(cx, cy)
def palis(a, b, h):
    L = math.dist(a, b)
    for i in range(int(L / .05)): t = i / int(L / .05); x, y = a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t; hh = h * random.uniform(.88, 1.12); cyl((x, y, hz(x, y) - .06), .028, hh, wood, .025, 7); cyl((x, y, hz(x, y) - .06 + hh), .025, .07, wood, .001, 7)
P = [(cx - .8, cy - .45), (cx + .8, cy - .45), (cx + .9, cy + .55), (cx - .9, cy + .55)]
palis(P[0], (cx - .17, cy - .5), .36); palis((cx + .17, cy - .5), P[1], .36); palis(P[1], P[2], .36); palis(P[2], P[3], .4); palis(P[3], P[0], .36)
for x, y, h in ((cx - .2, cy - .5, .72), (cx + .2, cy - .5, .72), (*P[0], .55), (*P[1], .55), (cx, cy + .2, .95)):
    r = .1 if h < .9 else .2; zz = hz(x, y); cyl((x, y, zz - .05), r * 1.2, h, wood, r * .85, 8); cyl((x, y, zz + h - .05), r * 1.4, .04, dark, n=8); cyl((x, y, zz + h), r * 1.25, r * 2.2, red, .003, 8)
    for i in range(6): a = i * 1.047; o = cyl((x + r * 1.25 * math.cos(a), y + r * 1.25 * math.sin(a), zz + h - .04), .016, .17, bone, .001, 6); o.rotation_euler = (0, .9, a)
    cyl((x + r * .5, y - r * 1.35, zz + h * .55), .022, .07, fire, .001, 7); flag(x, y, zz + h + r * 2, red, .16)
box((cx, cy - .5, z + .42), (.36, .08, .06), wood); box((cx, cy - .47, z), (.26, .04, .4), dark)
for i in range(5): x = cx + random.uniform(-.6, .6); y = cy + random.uniform(-.2, .4); cyl((x, y, hz(x, y)), .12, .16, dark, .01, 7)
# the land of graves, on the far edge
grave = mat('grave', '#4c4a56', bump=.5); ghost = mat('ghost', '#7dffd0', emit='#5affc0', k=6)
for _ in range(60): x = random.uniform(12, 14.5); y = random.uniform(1.6, 6); box((x, y, hz(x, y) - .02), (.06, .025, random.uniform(.08, .14)), grave, random.uniform(-.4, .4))
for _ in range(9): x = random.uniform(12, 14); y = random.uniform(2, 5); bpy.ops.mesh.primitive_uv_sphere_add(radius=.016, location=(x, y, hz(x, y) + .15)); bpy.context.object.data.materials.append(ghost)

# ---- light, haze, camera --------------------------------------------------------------------------
sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN')); sun.data.energy = 4.6; sun.data.angle = .02; sun.data.color = (1, .74, .48); sun.rotation_euler = (math.radians(58), 0, math.radians(-62)); sc.collection.objects.link(sun)
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.30, .42, .68, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .75
def haze(loc, size, dens, col, soft=2.0, glow=.22):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc); o = bpy.context.object; o.scale = size; m = bpy.data.materials.new('haze'); m.use_nodes = True; N = m.node_tree.nodes; L = m.node_tree.links; N.clear()
    v = N.new('ShaderNodeVolumePrincipled'); v.inputs['Color'].default_value = (*col, 1); v.inputs['Anisotropy'].default_value = 0; v.inputs['Emission Color'].default_value = (*col, 1); u = N.new('ShaderNodeOutputMaterial'); L.new(v.outputs[0], u.inputs['Volume'])
    t = N.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value = soft; t.inputs['Detail'].default_value = 3; g = N.new('ShaderNodeTexCoord'); L.new(g.outputs['Object'], t.inputs['Vector'])
    s = N.new('ShaderNodeTexGradient'); s.gradient_type = 'SPHERICAL'; mp = N.new('ShaderNodeVectorMath'); mp.operation = 'SCALE'; mp.inputs['Scale'].default_value = 2; L.new(g.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], s.inputs[0])
    r = N.new('ShaderNodeMapRange'); r.inputs[1].default_value = .42; r.inputs[2].default_value = .68; L.new(t.outputs[0], r.inputs[0])
    a = N.new('ShaderNodeMath'); a.operation = 'MULTIPLY'; L.new(r.outputs[0], a.inputs[0]); L.new(s.outputs[0], a.inputs[1]); b = N.new('ShaderNodeMath'); b.operation = 'MULTIPLY'; b.inputs[1].default_value = dens; L.new(a.outputs[0], b.inputs[0]); L.new(b.outputs[0], v.inputs['Density']); e = N.new('ShaderNodeMath'); e.operation = 'MULTIPLY'; e.inputs[1].default_value = glow; L.new(b.outputs[0], e.inputs[0]); L.new(e.outputs[0], v.inputs['Emission Strength']); o.data.materials.append(m)
if '--clear' not in sys.argv: haze((6, 1.6, .45), (4.4, 3.2, .8), 3.5, (.92, .95, 1)); haze((13, 3.5, .5), (4.5, 7, 1.3), 4, (.5, .45, .72)); haze((5.5, 7.2, 1.1), (15, 3.5, 1.6), .6, (.95, .9, .95)); haze((8.0, 4.0, .8), (.8, .8, 1.5), 9, (.12, .1, .1), 4, 0)
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
cam.data.lens = 50; cam.location = (5.95, -10.6, 9.0); tgt = Vector((5.95, 2.95, .25)); cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'CYCLES'; sc.cycles.device = 'CPU'; sc.cycles.samples = SPP; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 5; sc.cycles.volume_bounces = 0; sc.cycles.adaptive_threshold = .03
sc.render.resolution_x = W; sc.render.resolution_y = W // 2; sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Punchy'; sc.view_settings.exposure = .85
sc.render.image_settings.file_format = 'JPEG'; sc.render.image_settings.quality = 88; sc.render.filepath = OUT
bpy.context.view_layer.update()
print('AT', [[round(1200 * c.x), round(600 * (1 - c.y))] for c in (world_to_camera_view(sc, cam, Vector((x, y, hz(x, y)))) for x, y in NODES)])
print('ROAD', [[round(1200 * c.x), round(600 * (1 - c.y))] for c in (world_to_camera_view(sc, cam, Vector((x, y, hz(x, y)))) for x, y in road[::12])])
bpy.ops.render.render(write_still=True)
