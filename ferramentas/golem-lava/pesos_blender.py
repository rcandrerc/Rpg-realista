import bpy,sys,json
from mathutils import Vector,Matrix
import os; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__))); from juntas import J,DEFORMA,PONTA
GLB,OUT=sys.argv[sys.argv.index('--')+1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=GLB)
body=[o for o in bpy.data.objects if o.type=='MESH'][0]
mw=body.matrix_world.copy(); body.parent=None; body.matrix_world=mw
bpy.context.view_layer.objects.active=body; body.select_set(True)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
B=lambda p: Vector((p[0],-p[2],p[1]))  # glTF -> Blender
ad=bpy.data.armatures.new('A'); arm=bpy.data.objects.new('A',ad); bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active=arm; bpy.ops.object.mode_set(mode='EDIT')
for n in DEFORMA:
    eb=ad.edit_bones.new(n); eb.head=B(J[n]); eb.tail=B(J[PONTA[n]])
from juntas import PAR
for n in DEFORMA:
    p=PAR.get(n)
    if p in DEFORMA: ad.edit_bones[n].parent=ad.edit_bones[p]
bpy.ops.object.mode_set(mode='OBJECT')
def aplicar(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
K=20
px=body.copy(); px.data=body.data.copy(); bpy.context.scene.collection.objects.link(px); px.scale=(K,K,K); aplicar(px)
m=px.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=0.08
bpy.context.view_layer.objects.active=px; bpy.ops.object.modifier_apply(modifier='r')
a10=arm.copy(); a10.data=arm.data.copy(); bpy.context.scene.collection.objects.link(a10); a10.scale=(K,K,K); aplicar(a10)
bpy.ops.object.select_all(action='DESELECT'); px.select_set(True); a10.select_set(True); bpy.context.view_layer.objects.active=a10
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
print('PROXY',len(px.data.vertices),'SEMPESO',sum(1 for v in px.data.vertices if len(v.groups)==0))
names=[g.name for g in px.vertex_groups]
import numpy as np
co=np.array([tuple(v.co/K) for v in px.data.vertices])
W=np.zeros((len(co),len(DEFORMA)))
for v in px.data.vertices:
    for g in v.groups:
        n=names[g.group]
        if n in DEFORMA: W[v.index,DEFORMA.index(n)]=g.weight
# volta para coordenadas glTF
cog=np.stack([co[:,0],co[:,2],-co[:,1]],1)
np.savez(OUT,co=cog,w=W)
print('OK',W.shape,(W.sum(1)==0).sum())
