# Urban Virtue: the 2026 flacon, built in Blender from the measurements in shape.json.
#
#   blender -b -P tools/bottle-2026/model.py                    model, .blend and the site's GLB
#   blender -b -P tools/bottle-2026/model.py -- --render        and a Cycles picture from each photo's camera
#
# Writes:
#   public/hero/bottle-2026.glb          the meshes the site draws (glass outside, cap, collar,
#                                        actuator), in widths of the bottle, base on y = 0
#   tools/bottle-2026/bottle-2026.blend  the whole bottle with Cycles materials (glass, label,
#                                        gold), for stills and for checking against the photos
#   tools/bottle-2026/renders/*.png      with --render
#
# The inside of the glass (the cavity), the dip tube, the liquid and the label are not in the
# GLB: the site's shader traces them (components/hero/bottles/carnation.js), from the same
# numbers in shape.json.

import json, math, os, sys
import bpy, bmesh
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
S = json.load(open(os.path.join(HERE, "shape.json")))
ARGS = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []

D = S["depth"]
R_EDGE = S["edgeRadius"]
SH = S["shoulder"]
RB = S["baseRadius"]
CAP = S["cap"]
NECK = S["neck"]
G = S["glass"]
N_AROUND = 112  # vertices around each loop


def crown(x, z):
    # How far the top rises above the shoulder's corner: an arch across the width, a dome front to back
    return SH["arch"] * (1 - abs(2 * x) ** SH["archPower"]) + SH["dome"] * (1 - (2 * z / D) ** 2)


def rounded_rect(hx, hz, r, n=N_AROUND):
    # Points around a rounded rectangle, evenly spaced along its outline, starting on +x
    r = max(min(r, hx, hz), 1e-4)
    straight_x, straight_z = 2 * (hx - r), 2 * (hz - r)
    arc = math.pi * r / 2
    total = 2 * straight_x + 2 * straight_z + 4 * arc
    segs = []  # (length, fn(t) -> (x, z))
    corners = [(hx - r, hz - r, 0), (-hx + r, hz - r, 1), (-hx + r, -hz + r, 2), (hx - r, -hz + r, 3)]
    # start at (hx, 0), go counter-clockwise seen from above (+x -> +z)
    segs.append((hz - r, lambda t: (hx, t * (hz - r))))
    for i, (cx, cz, k) in enumerate(corners):
        a0 = k * math.pi / 2
        segs.append((arc, lambda t, cx=cx, cz=cz, a0=a0: (cx + r * math.cos(a0 + t * math.pi / 2), cz + r * math.sin(a0 + t * math.pi / 2))))
        if k == 0:
            segs.append((straight_x, lambda t: (hx - r - t * straight_x, hz)))
        elif k == 1:
            segs.append((straight_z, lambda t: (-hx, hz - r - t * straight_z)))
        elif k == 2:
            segs.append((straight_x, lambda t: (-hx + r + t * straight_x, -hz)))
        else:
            segs.append((hz - r, lambda t: (hx, -hz + r + t * (hz - r))))
    pts = []
    for i in range(n):
        d = total * i / n
        for length, fn in segs:
            if d <= length + 1e-12 and length > 0:
                pts.append(fn(d / length))
                break
            d -= length
        else:
            pts.append(segs[-1][1](1))
    return pts


def loft(name, loops, cap_bottom=None, cap_top=None):
    # loops: lists of (x, y, z) with the same count; faces join each to the next
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rows = [[bm.verts.new(p) for p in loop] for loop in loops]
    n = len(loops[0])
    for a, b in zip(rows, rows[1:]):
        for i in range(n):
            bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    if cap_bottom is not None:
        c = bm.verts.new(cap_bottom)
        for i in range(n):
            bm.faces.new((rows[0][(i + 1) % n], rows[0][i], c))
    if cap_top is not None:
        c = bm.verts.new(cap_top)
        for i in range(n):
            bm.faces.new((rows[-1][i], rows[-1][(i + 1) % n], c))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob


def body_loops():
    hx, hz = 0.5, D / 2
    rt = SH["radius"]
    H = SH["height"]
    loops = []
    # Base: a flat bottom whose edge rounds up into the walls
    for k in range(7):
        u = (k / 6) * math.pi / 2
        inset = RB * (1 - math.sin(u))
        y = RB * (1 - math.cos(u))
        loops.append([(x, y, z) for x, z in rounded_rect(hx - inset, hz - inset, R_EDGE - inset)])
    # Walls up to where the shoulder starts to round; the shoulder's height follows its crown
    for y0 in (0.35, 0.8):
        loops.append([(x, y0, z) for x, z in rounded_rect(hx, hz, R_EDGE)])
    for k in range(9):
        u = (k / 8) * math.pi / 2
        inset = rt * (1 - math.cos(u))
        base = rounded_rect(hx - inset, hz - inset, R_EDGE - inset)
        lift = math.sin(u)
        loops.append([(x, H - rt + rt * lift + crown(x, z) * min(1, 0.25 + lift), z) for x, z in base])
    # The top, closing in from the rounded rectangle to the neck's circle
    rn = NECK["radius"]
    steps = 9
    for k in range(1, steps + 1):
        t = k / steps
        inset = rt + t * (hz - rt) * 0.82
        base = rounded_rect(hx - inset, hz - inset, max(R_EDGE - inset, 0.02))
        w = max(0.0, (t - 0.35) / 0.65) ** 1.4
        pts = []
        for x, z in base:
            a = math.atan2(z, x)
            px = x + (rn * math.cos(a) - x) * w
            pz = z + (rn * math.sin(a) - z) * w
            pts.append((px, SH["height"] + crown(px, pz), pz))
        loops.append(pts)
    top = SH["height"] + crown(0, 0)
    # The neck: a short collar of glass the sprayer is crimped on, then its lip and bore
    circle = lambda r, y: [(r * math.cos(2 * math.pi * i / N_AROUND), y, r * math.sin(2 * math.pi * i / N_AROUND)) for i in range(N_AROUND)]
    loops.append(circle(rn, top + 0.01))
    loops.append(circle(rn, top + 0.07))
    loops.append(circle(rn - 0.012, top + 0.085))
    loops.append(circle(NECK["bore"] + 0.01, top + 0.088))
    loops.append(circle(NECK["bore"], top + 0.07))
    return loops, top


def lathe(name, profile, segs=96):
    # profile: (radius, y) from the bottom centre up and over to the top centre
    loops = [[(r * math.cos(2 * math.pi * i / segs), y, r * math.sin(2 * math.pi * i / segs)) for i in range(segs)] for r, y in profile if r > 1e-6]
    bottom = profile[0][1] if profile[0][0] <= 1e-6 else None
    top = profile[-1][1] if profile[-1][0] <= 1e-6 else None
    return loft(name, loops, (0, bottom, 0) if bottom is not None else None, (0, top, 0) if top is not None else None)


def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"

    loops, top = body_loops()
    glass = loft("glass", loops, cap_bottom=(0, 0, 0))

    # The cap: a straight tube of polished gold, its top edge just softened, open below
    R, y0, y1 = CAP["radius"], CAP["bottom"], CAP["top"]
    h = y1 - y0
    # rings close to each rim, so the side's normals stay level right up to the edges
    prof = [(R * 0.93, 0.004), (R * 0.995, 0.0), (R, 0.003), (R, 0.008)]
    prof += [(R, h * f) for f in (0.25, 0.5, 0.75)] + [(R, h - 0.016)]
    for k in range(7):
        u = (k / 6) * math.pi / 2
        prof.append((R - 0.012 + 0.012 * math.cos(u), h - 0.012 + 0.012 * math.sin(u)))
    prof.append((0.0, h))
    cap = lathe("cap", prof)
    cap.location.y = y0  # Blender's y is the GLB's -z; fixed by the export axes below

    # Under the cap: the crimped collar and the actuator with its nozzle
    collar = lathe("collar", [(0.0, 0.0), (NECK["radius"] + 0.018, 0.0), (NECK["radius"] + 0.02, 0.012), (NECK["radius"] + 0.02, 0.018), (NECK["radius"] + 0.02, 0.094), (NECK["radius"] + 0.02, 0.10), (NECK["radius"] + 0.01, 0.112), (0.0, 0.112)])
    collar.location.y = top
    act = lathe("actuator", [(0.0, 0.0), (0.105, 0.0), (0.108, 0.01), (0.108, 0.016), (0.108, 0.164), (0.108, 0.17), (0.098, 0.18), (0.0, 0.18)])
    act.location.y = top + 0.112
    return glass, cap, collar, act, top


def to_blender_axes(objs):
    # Built with y up; Blender's world is z up. Rotate so the .blend looks right; the glTF
    # exporter turns it back to y up.
    rx = Matrix.Rotation(math.pi / 2, 4, "X")
    for ob in objs:
        ob.data.transform(rx)
        ob.location = rx @ ob.location


def export(objs):
    for ob in bpy.context.scene.objects:
        ob.select_set(ob in objs)
    out = os.path.join(ROOT, "public", "hero", "bottle-2026.glb")
    bpy.ops.export_scene.gltf(
        filepath=out,
        use_selection=True,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_normals=True,
        export_texcoords=False,
        export_materials="NONE",
        export_animations=False,
        export_attributes=False,
    )
    print("wrote", out, os.path.getsize(out), "bytes")


def interior():
    # For the .blend only: the cavity, dip tube and label, so Cycles draws the whole bottle
    w, wd, base, rc, ct = G["wall"], G["wallDepth"], G["base"], G["cavityRadius"], G["cavityTop"]
    hx, hz = 0.5 - w, D / 2 - wd
    loops = []
    for k in range(7):
        u = (k / 6) * math.pi / 2
        inset = rc * (1 - math.sin(u))
        loops.append([(x, base + rc * (1 - math.cos(u)), z) for x, z in rounded_rect(hx - inset, hz - inset, rc - inset)])
    for k in range(7):
        u = (k / 6) * math.pi / 2
        inset = 0.03 * (1 - math.cos(u))
        loops.append([(x, ct - 0.03 + 0.03 * math.sin(u) + crown(x, z) * 0.8, z) for x, z in rounded_rect(hx - inset, hz - inset, rc - inset)])
    cav = loft("cavity", loops, cap_bottom=(0, base, 0), cap_top=(0, ct + crown(0, 0) * 0.8, 0))
    # flip so its normals face into the glass (it is a hole)
    bm = bmesh.new()
    bm.from_mesh(cav.data)
    bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(cav.data)
    bm.free()

    # Dip tube: down from the pump and across to the back right corner, as in the photos
    pts = [Vector((0, ct - 0.02, 0)), Vector((0.0, ct - 0.3, 0)), Vector((0.12, 0.55, 0.03)), Vector((0.32, base + 0.02, 0.05))]
    curve = bpy.data.curves.new("tube", "CURVE")
    curve.dimensions = "3D"
    curve.bevel_depth = S["tube"]["radius"]
    curve.bevel_resolution = 4
    sp = curve.splines.new("BEZIER")
    sp.bezier_points.add(len(pts) - 1)
    for bp, p in zip(sp.bezier_points, pts):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    tube = bpy.data.objects.new("tube", curve)
    bpy.context.scene.collection.objects.link(tube)

    L = S["label"]
    lw, lh = L["width"], L["top"] - L["bottom"]
    bpy.ops.mesh.primitive_plane_add(size=1)
    label = bpy.context.active_object
    label.name = "label"
    label.scale = (lw, lh, 1)
    label.rotation_euler = (0, 0, 0)
    bpy.ops.object.transform_apply(scale=True, rotation=True)
    label.data.transform(Matrix.Rotation(0, 4, "X"))
    # The plane is built in x-y facing +z: stand it on the front face
    label.location = (0, L["bottom"] + lh / 2, D / 2 + 0.002)
    return cav, tube, label


def materials(glass, cav, cap, collar, act, tube, label):
    def mat(name):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        return m, m.node_tree.nodes["Principled BSDF"]

    mg, p = mat("Glass")
    p.inputs["Transmission Weight"].default_value = 1
    p.inputs["Roughness"].default_value = 0.0
    p.inputs["IOR"].default_value = 1.5
    p.inputs["Base Color"].default_value = (0.97, 0.99, 0.98, 1)
    for ob in (glass, cav):
        ob.data.materials.append(mg)

    mgold, p = mat("Gold")
    p.inputs["Base Color"].default_value = (1.0, 0.74, 0.32, 1)
    p.inputs["Metallic"].default_value = 1
    p.inputs["Roughness"].default_value = 0.06
    for ob in (cap, collar, act):
        ob.data.materials.append(mgold)

    mt, p = mat("Tube")
    p.inputs["Transmission Weight"].default_value = 0.9
    p.inputs["Roughness"].default_value = 0.35
    tube.data.materials.append(mt)

    # Label: frosted film with the printed art over it
    ml = bpy.data.materials.new("Label")
    ml.use_nodes = True
    nt = ml.node_tree
    p = nt.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (0.92, 0.92, 0.92, 1)
    p.inputs["Transmission Weight"].default_value = 0.7
    p.inputs["Roughness"].default_value = 0.55
    tex = nt.nodes.new("ShaderNodeTexImage")
    art = os.path.join(HERE, "label-art.png")
    if os.path.exists(art):
        tex.image = bpy.data.images.load(art)
        ink = nt.nodes.new("ShaderNodeBsdfPrincipled")
        ink.inputs["Roughness"].default_value = 0.5
        nt.links.new(tex.outputs["Color"], ink.inputs["Base Color"])
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(tex.outputs["Alpha"], mix.inputs[0])
        nt.links.new(p.outputs[0], mix.inputs[1])
        nt.links.new(ink.outputs[0], mix.inputs[2])
        nt.links.new(mix.outputs[0], nt.nodes["Material Output"].inputs[0])
    label.data.materials.append(ml)


def stage():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 96
    sc.cycles.max_bounces = 16
    sc.cycles.transmission_bounces = 16
    try:
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = "OPTIX"
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        sc.cycles.device = "GPU"
    except Exception as e:  # CPU is fine, only slower
        print("GPU not used:", e)
    # A light tent, as in the photographs: bright silver all round, a dark opening at the front
    world = bpy.data.worlds.new("Tent")
    sc.world = world
    world.use_nodes = True
    nt = world.node_tree
    bg = nt.nodes["Background"]
    grad = nt.nodes.new("ShaderNodeTexGradient")
    grad.gradient_type = "SPHERICAL"
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(tc.outputs["Generated"], grad.inputs[0])
    bg.inputs["Strength"].default_value = 1.6
    sc.view_settings.view_transform = "AgX"


def camera_from_photo(name, cam):
    # The solved camera of one photograph (measure/joint.py): object rotated by yaw, pitch, roll,
    # moved by tx, ty and set back by exp(logz); focal length in pixels
    import numpy as np
    yaw, pitch, roll, tx, ty, logz, cx, cy, logf = cam["c"]
    W_, H_ = cam["size"]
    f = cam["f"] * math.exp(logf)
    def rm(y, p, r):
        cy_, sy, cp, sp, cr, sr = math.cos(y), math.sin(y), math.cos(p), math.sin(p), math.cos(r), math.sin(r)
        Rz = np.array([[cr, -sr, 0], [sr, cr, 0], [0, 0, 1]])
        Rx = np.array([[1, 0, 0], [0, cp, -sp], [0, sp, cp]])
        Ry = np.array([[cy_, 0, sy], [0, 1, 0], [-sy, 0, cy_]])
        return Rz @ Rx @ Ry
    Rm = rm(yaw, pitch, roll)
    # camera space: x right, y up, looking down -z; object point X maps to Rm X + t - (0,0,e^logz)
    t = np.array([tx, ty, -math.exp(logz)])
    Rc = Rm.T  # camera axes in object space
    eye = -Rc @ t
    # object (y up) -> Blender (z up): (x, y, z) -> (x, -z, y)
    conv = np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0]])
    M = np.eye(4)
    M[:3, :3] = conv @ Rc
    M[:3, 3] = conv @ eye
    cd = bpy.data.cameras.new(name)
    cd.sensor_fit = "VERTICAL"
    cd.sensor_height = 36
    cd.lens = f / H_ * 36
    cd.shift_x = -(cx - W_ / 2) / H_
    cd.shift_y = (cy - H_ / 2) / H_
    ob = bpy.data.objects.new(name, cd)
    ob.matrix_world = Matrix(M.tolist())
    bpy.context.scene.collection.objects.link(ob)
    return ob, (W_, H_)


def main():
    glass, cap, collar, act, top = build()
    cav, tube, label = interior()
    to_blender_axes([glass, cap, collar, act, cav, tube, label])
    export([glass, cap, collar, act])
    materials(glass, cav, cap, collar, act, tube, label)
    stage()
    blend = os.path.join(HERE, "bottle-2026.blend")
    if "--render" in ARGS:
        cams = json.load(open(os.path.join(HERE, "measure", "cameras.json")))["cams"]
        os.makedirs(os.path.join(HERE, "renders"), exist_ok=True)
        sc = bpy.context.scene
        for name in (ARGS[ARGS.index("--render") + 1:] or list(cams)):
            ob, (w, h) = camera_from_photo("cam_" + name, cams[name])
            sc.camera = ob
            sc.render.resolution_x, sc.render.resolution_y = w // 4, h // 4
            sc.render.filepath = os.path.join(HERE, "renders", name + ".png")
            bpy.ops.render.render(write_still=True)
            print("rendered", name)
    bpy.ops.wm.save_as_mainfile(filepath=blend)
    print("wrote", blend)


main()
