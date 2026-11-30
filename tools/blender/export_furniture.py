"""Export every piece of furniture in the open Blender scene as its own GLB file, ready for the walkthrough.

How to use (in Blender): Scripting tab > Open this file > Run Script.
  - If you have objects selected, only those are exported.
  - Otherwise everything in a collection named "Furniture" is exported, or, if there is none, every top-level object that has geometry.
Each piece is moved so its base centre sits at the origin and exported with Y-up, in metres (1 Blender unit = 1 m).
The front of a piece should face Blender's -Y (the "Front" view); it will face +Z in the walkthrough.
Files go to a "furniture_glb" folder next to the .blend (or your home folder if the file is not saved), with a report.json listing sizes.
Then upload that folder, or send the files to Claude, and they can be added to the walkthrough.
Check that you have the licence to use and publish every model you export.
"""
import bpy, os, json
from mathutils import Vector

def has_mesh(o):
    return o.type == 'MESH' or any(has_mesh(c) for c in o.children)

def descendants(o):
    out = [o]
    for c in o.children:
        out += descendants(c)
    return out

def pick():
    sel = [o for o in bpy.context.selected_objects if o.parent is None or o.parent not in bpy.context.selected_objects]
    if sel:
        return sel
    col = bpy.data.collections.get('Furniture')
    if col:
        objs = [o for o in col.all_objects if o.parent is None]
        if objs:
            return objs
    return [o for o in bpy.context.scene.objects if o.parent is None and has_mesh(o)]

def world_bbox(objs):
    pts = []
    for r in objs:
        for o in descendants(r):
            if o.type == 'MESH':
                pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    if not pts:
        return None
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi

base = os.path.dirname(bpy.data.filepath) if bpy.data.filepath else os.path.expanduser('~')
out_dir = os.path.join(base, 'furniture_glb')
os.makedirs(out_dir, exist_ok=True)
report = []
roots = pick()
used = set()
for r in roots:
    if not has_mesh(r):
        continue
    bb = world_bbox([r])
    if bb is None:
        continue
    lo, hi = bb
    shift = Vector((-(lo.x + hi.x) / 2, -(lo.y + hi.y) / 2, -lo.z))
    keep = r.location.copy()
    r.location += shift
    bpy.context.view_layer.update()
    bpy.ops.object.select_all(action='DESELECT')
    for o in descendants(r):
        o.select_set(True)
    name = ''.join(ch if ch.isalnum() or ch in '-_' else '_' for ch in r.name).strip('_') or 'piece'
    n, i = name, 2
    while n in used:
        n = '%s_%d' % (name, i); i += 1
    used.add(n)
    path = os.path.join(out_dir, n + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True)
    r.location = keep
    bpy.context.view_layer.update()
    report.append({'file': n + '.glb', 'width_m': round(hi.x - lo.x, 3), 'depth_m': round(hi.y - lo.y, 3), 'height_m': round(hi.z - lo.z, 3)})
with open(os.path.join(out_dir, 'report.json'), 'w') as f:
    json.dump(report, f, indent=2)
print('Exported %d pieces to %s' % (len(report), out_dir))
