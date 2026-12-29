"""Blender 4.5 LTS: the turned, bevelled fusuma pull. Reproducible GLB."""
import bpy, json, math, pathlib
from mathutils import Vector

ROOT=pathlib.Path(__file__).resolve().parents[1]
OUT=ROOT/'public/models/error'
OUT.mkdir(parents=True,exist_ok=True)
bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
bases=json.loads((ROOT/'assets/blender/error-bases.json').read_text())
objects=[]
for name,data in bases.items():
    verts=[(data['positions'][i],-data['positions'][i+2],data['positions'][i+1]) for i in range(0,len(data['positions']),3)]
    faces=[data['indices'][i:i+3] for i in range(0,len(data['indices']),3)]
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj;obj.select_set(True)
    uv=mesh.uv_layers.new(name='UVMap');col=mesh.color_attributes.new(name='Col',type='FLOAT_COLOR',domain='POINT')
    for loop in mesh.loops:uv.data[loop.index].uv=data['uvs'][loop.vertex_index*2:loop.vertex_index*2+2]
    for i,c in enumerate(col.data):c.color=(*data['colors'][i*3:i*3+3],1)
    # Weld authored face corners before calculating bevels and smooth normals.
    bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT');bpy.ops.mesh.remove_doubles(threshold=0.000001);bpy.ops.object.mode_set(mode='OBJECT')
    bevel=obj.modifiers.new('Turned lip edge','BEVEL');bevel.width=.00075;bevel.segments=2;bevel.limit_method='ANGLE';bevel.angle_limit=.22
    bpy.ops.object.modifier_apply(modifier=bevel.name)
    for p in obj.data.polygons:p.use_smooth=True
    # Export local modelling coordinates. Blender's glTF exporter restores web Y-up.
    bpy.ops.export_scene.gltf(filepath=str(OUT/(name+'.glb')),export_format='GLB',use_selection=True,export_materials='NONE',export_vertex_color='NAME',export_vertex_color_name='Col',export_all_vertex_colors=True,export_active_vertex_color_when_no_material=True)
    print('ASSET',name,'triangles',sum(len(p.vertices)-2 for p in obj.data.polygons))
    obj.select_set(False);objects.append(obj)

# Keep an editable modelling file, separate from the light runtime export.
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'assets/blender/error-models.blend'))
