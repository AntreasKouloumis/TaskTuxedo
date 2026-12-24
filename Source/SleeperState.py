# Draws the SleeperState icon: blender -b --factory-startup -P SleeperState.py -- out.png 1024 128
import bpy, sys
from math import sin, cos, pi, sqrt, radians, exp
from mathutils import Vector
out, size, samples = sys.argv[sys.argv.index('--') + 1:][:3]
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()
sc = bpy.context.scene

def lin(h):
    return [((c / 12.92) if c <= .04045 else ((c + .055) / 1.055) ** 2.4) for c in (int(h[i:i+2], 16) / 255 for i in (0, 2, 4))] + [1]
def mat(name, col, rough=.45, coat=0, sss=0):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(col); b.inputs['Roughness'].default_value = rough
    b.inputs['Specular IOR Level'].default_value = .5 if coat else .28; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .12
    if sss: b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (.3, .15, .05)
    return m
FELT = mat('felt', '0c0c10', .62); BAND = mat('band', '3a1569', .6); RIM = mat('rim', '3a1569', .6); GLASS = mat('glass', '0b0812', .45)

def mesh(name, v, f, m, solid=0, sub=2, offset=0, bevel=0):
    me = bpy.data.meshes.new(name); me.from_pydata(v, [], f); me.update(); o = bpy.data.objects.new(name, me)
    sc.collection.objects.link(o); me.materials.append(m)
    bpy.context.view_layer.objects.active = o; o.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(); bpy.ops.object.mode_set(mode='OBJECT')
    o.select_set(False)
    if solid: s = o.modifiers.new('s', 'SOLIDIFY'); s.thickness = solid; s.offset = offset
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = 4; b.limit_method = 'ANGLE'; b.angle_limit = radians(50)
    if sub: s = o.modifiers.new('u', 'SUBSURF'); s.levels = s.render_levels = sub
    for p in me.polygons: p.use_smooth = True
    return o
def rings(name, rs, m, wrap=True, cap0=False, cap1=False, **k):
    n = len(rs[0]); v = [p for r in rs for p in r]; f = []
    for i in range(len(rs) - 1):
        for j in range(n if wrap else n - 1):
            a, b = i*n + j, i*n + (j+1) % n; f.append((a, b, b+n, a+n))
    if cap0: v.append(sum((Vector(p) for p in rs[0]), Vector()) / n); f += [(len(v)-1, (j+1) % n, j) for j in range(n)]
    if cap1: v.append(sum((Vector(p) for p in rs[-1]), Vector()) / n); q = (len(rs)-1)*n; f += [(len(v)-1, q+j, q+(j+1) % n) for j in range(n)]
    return mesh(name, v, f, m, **k)
def tube(name, pts, r, m, radii=None):
    c = bpy.data.curves.new(name, 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 6; c.use_fill_caps = True; c.resolution_u = 16
    s = c.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u = True; s.order_u = 4
    for i, p in enumerate(pts): s.points[i].co = (*p, 1); s.points[i].radius = radii[i] if radii else 1
    o = bpy.data.objects.new(name, c); sc.collection.objects.link(o); c.materials.append(m); return o
def ball(name, loc, scale, m):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, location=loc); o = bpy.context.object; o.name = name; o.scale = scale
    o.data.materials.append(m); bpy.ops.object.shade_smooth(); return o

N = 128
def lathe(name, prof, m, axis='z', warp=None, **k):
    R = []
    for r, h in prof:
        row = []
        for j in range(N):
            t = 2*pi*j/N; p = (r*cos(t), r*sin(t), h) if axis == 'z' else (r*cos(t), h, r*sin(t))
            row.append(warp(*p) if warp else p)
        R.append(row)
    return rings(name, R, m, sub=2, **k)
def group(name, objs, loc, rot, scale=1):
    e = bpy.data.objects.new(name, None); sc.collection.objects.link(e); e.location = loc; e.rotation_euler = [radians(a) for a in rot]; e.scale = (scale,)*3
    for o in objs: o.parent = e
    return e
# Hat: flat round brim with a rolled edge, tapered crown, shallow dip on top
def dip(x, y, z):
    k = max(0, min(1, (z - 1.0) / .7)); return (x, y, z - .19 * k*k * (.5 + .5*cos(pi * max(-1, min(1, x/.74)))))
hat = [lathe('brim', [(1.2, .30), (1.44, .27), (1.56, .17), (1.74, .085), (1.98, .035), (2.13, .04), (2.24, .055), (2.32, .01), (2.345, -.07), (2.29, -.15), (2.14, -.175), (1.7, -.15), (1.2, -.12)], FELT, cap0=True, cap1=True),
    lathe('crown', [(1.36, .30), (1.345, .55), (1.29, .75), (1.225, 1.0), (1.155, 1.25), (1.09, 1.47), (1.03, 1.61), (.93, 1.70), (.78, 1.735), (.6, 1.74), (.4, 1.74), (.2, 1.74)], FELT, warp=dip, cap1=True),
    lathe('band', [(1.30, .16), (1.47, .16), (1.515, .19), (1.51, .25), (1.455, .47), (1.435, .54), (1.39, .57), (1.28, .57)], BAND)]
group('hat', hat, (0, 0, 0), (0, -7, 0))
# Glasses: deep round frames, straight bridge, short temple stubs
g = []
for s in (-1, 1):
    f = lathe('frame', [(.50, .22), (.50, .02), (.515, -.12), (.57, -.20), (.65, -.215), (.72, -.18), (.765, -.09), (.775, .06), (.76, .20), (.70, .27), (.60, .28), (.52, .27), (.50, .22)], RIM, axis='y')
    f.location = (s*.91, 0, 0); g.append(f)
    g.append(ball('glass', (s*.91, .06, 0), (.53, .10, .53), GLASS))
    if s > 0: g.append(tube('stub', [(s*1.60, .12, .20), (s*1.76, .12, .21), (s*1.86, .16, .21), (s*1.88, .45, .21)], .125, RIM))
g.append(tube('bridge', [(-.30, -.03, .30), (-.1, -.05, .33), (.1, -.05, .33), (.30, -.03, .30)], .105, RIM))
group('glasses', g, (0, -1.0, -1.0), (0, -7, -13), .95)

# Camera and light
cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam')); sc.collection.objects.link(cam); sc.camera = cam
tgt = Vector((0, 0, -.02)); cam.location = tgt + Vector((0, -20, 2.5)); cam.rotation_euler = (tgt - cam.location).to_track_quat('-Z', 'Y').to_euler()
cam.data.sensor_width = 36; cam.data.lens = 36 * 20.1 / 4.95
def light(loc, e, s, col=(1, 1, 1)):
    l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = s; l.color = col; o = bpy.data.objects.new('l', l); sc.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector((0, 0, -.2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
light((-5, -7, 7), 1150, 5, (1, .97, .92)); light((5, -5, .5), 400, 6); light((3, 5, 5), 300, 3); light((-5, 3, 1), 120, 3)
light((-1.5, -11, 2.2), 2300, 3.5)       # faint front light, so the black hat keeps its shape on dark backgrounds
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1, 1, 1, 1); w.node_tree.nodes['Background'].inputs[1].default_value = .48
sc.render.engine = 'CYCLES'; sc.cycles.samples = int(samples); sc.cycles.use_denoising = True
try:
    p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
    for d in p.devices: d.use = d.type == 'OPTIX'
    sc.cycles.device = 'GPU'
except Exception as e: print('CPU render:', e)
sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'
sc.render.resolution_x = sc.render.resolution_y = int(size); sc.render.image_settings.color_mode = 'RGBA'
for m, v in ((FELT, .1), (BAND, .16), (RIM, .16), (GLASS, .12)): m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value = v       # keeps the black matte
sc.render.filepath = out; bpy.ops.render.render(write_still=True)
