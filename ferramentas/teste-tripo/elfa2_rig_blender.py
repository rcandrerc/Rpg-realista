import bpy,sys,math
from mathutils import Vector,Matrix
import numpy as np
# Elfa 2 (André 2026-12-06: menor, careca, olhando para +X no Tripo). Igual ao elfa_rig_blender.py, só a pose medida
# de novo e meia-volta... um quarto de volta para olhar para -Y. Esqueleto Mixamo para a elfa do André (Tripo sem rig). Uso, com o bpy do Blender 5.3:
#   python elfa_rig_blender.py -- ELFA_SEM_RIG.glb MOCA_DO_TRIPO.glb SAIDA.blend   (gera SAIDA.glb)
# A moça (fontes/tripo) só dá a ordem dos 65 ossos mixamorig. Juntas medidas na elfa em pose T; pesos por
# calor num molde fechado (voxel) 10x maior e passados para a malha dela.
ELFA,SRC,OUT=sys.argv[sys.argv.index('--')+1:][:3]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=ELFA)
ms=[o for o in bpy.data.objects if o.type=='MESH']
for o in ms:
    mw=o.matrix_world.copy(); o.parent=None; o.matrix_world=mw
bpy.ops.object.select_all(action='DESELECT')
for o in ms: o.select_set(True)
bpy.context.view_layer.objects.active=ms[0]
bpy.ops.object.join()
body=bpy.context.active_object; body.name='Elfa'
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
import math as _m
body.rotation_mode='XYZ'; body.rotation_euler=(0,0,-_m.pi/2); body.location=(0,0,0.5)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
K=1.62; body.scale=(K,K,K)
bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
for o in list(bpy.data.objects):
    if o.type=='EMPTY': bpy.data.objects.remove(o)
bpy.ops.object.mode_set(mode='EDIT');bpy.ops.mesh.select_all(action='SELECT')
bpy.ops.mesh.remove_doubles(threshold=0.0004*K)
bpy.ops.object.mode_set(mode='OBJECT')
# --- joints (T-pose, Blender coords, front = -Y) ---
J={}
def s(n,x,y,z): J[n]=Vector((x,y,z))*K
s('Hips',0,0.005,0.51)
s('Spine',0,0.005,0.56); s('Spine1',0,0.008,0.62); s('Spine2',0,0.012,0.69)
s('Neck',0,0.018,0.865); s('Head',0,0.012,0.895); s('HeadTop_End',0,0.0,0.999)
for side,k in (('Left',1),('Right',-1)):
    S=lambda n,x,y,z: s(side+n,k*x,y,z)
    S('UpLeg',0.065,0.005,0.49); S('Leg',0.08,-0.005,0.27); S('Foot',0.1,0.012,0.06)
    S('ToeBase',0.105,-0.055,0.015); S('Toe_End',0.108,-0.085,0.015)
    S('Shoulder',0.03,0.02,0.80); S('Arm',0.085,0.025,0.808); S('ForeArm',0.19,0.028,0.81); S('Hand',0.30,0.025,0.808)
    for f,(y,z,ln) in {'Index':(0.012,0.806,0.036),'Middle':(0.024,0.807,0.038),'Ring':(0.034,0.807,0.035),'Pinky':(0.043,0.806,0.03)}.items():
        x0=0.322
        for i in range(4): S('Hand%s%d'%(f,i+1),x0+ln*i/3*0.95,y,z-0.002*i)
    for i,(x,y,z) in enumerate([(0.305,0.005,0.802),(0.315,-0.006,0.798),(0.324,-0.013,0.796),(0.332,-0.018,0.795)]):
        S('HandThumb%d'%(i+1),x,y,z)
par={'Spine':'Hips','Spine1':'Spine','Spine2':'Spine1','Neck':'Spine2','Head':'Neck','HeadTop_End':'Head'}
for sd in ('Left','Right'):
    par.update({sd+'UpLeg':'Hips',sd+'Leg':sd+'UpLeg',sd+'Foot':sd+'Leg',sd+'ToeBase':sd+'Foot',sd+'Toe_End':sd+'ToeBase',
      sd+'Shoulder':'Spine2',sd+'Arm':sd+'Shoulder',sd+'ForeArm':sd+'Arm',sd+'Hand':sd+'ForeArm'})
    for f in ('Index','Middle','Ring','Pinky','Thumb'):
        par[sd+'Hand%s1'%f]=sd+'Hand'
        for i in (2,3,4): par[sd+'Hand%s%d'%(f,i)]=sd+'Hand%s%d'%(f,i-1)
kids={}
for c,p in par.items(): kids.setdefault(p,[]).append(c)
# load source skeleton (to copy rolls/order and the animations)
bpy.ops.import_scene.gltf(filepath=SRC)
src=[o for o in bpy.data.objects if o.type=='ARMATURE'][0]
for o in list(bpy.data.objects):
    if o.type=='MESH' and o!=body: bpy.data.objects.remove(o)
order=[b.name.replace('mixamorig:','') for b in src.data.bones]
ad=bpy.data.armatures.new('Armature'); arm=bpy.data.objects.new('Armature',ad)
bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active=arm
bpy.ops.object.mode_set(mode='EDIT')
for n in order:
    eb=ad.edit_bones.new('mixamorig:'+n); h=J[n]; eb.head=h
    ch=kids.get(n)
    if n=='Hips': t=J['Spine']
    elif ch:
        main={'Hand':'HandMiddle1','Spine2':'Neck'}
        key=next((c for c in ch if c==n.replace(n.lstrip('LeftRigh'),'')+main.get(n.replace('Left','').replace('Right',''),'X')),None)
        t=J[key] if key else J[ch[0]]
        if len(ch)==1: t=J[ch[0]]
    else:
        p=J[par[n]]; t=h+(h-p)*0.5
    if (t-h).length<1e-4: t=h+Vector((0,0,0.01))
    eb.tail=t
for n in order:
    if n in par: ad.edit_bones['mixamorig:'+n].parent=ad.edit_bones['mixamorig:'+par[n]]
# roll: align bone Z with -Y-ish like mixamo
for eb in ad.edit_bones:
    eb.align_roll(Vector((0,-1,0)) if abs(eb.vector.normalized().y)<0.9 else Vector((0,0,1)))
bpy.ops.object.mode_set(mode='OBJECT')
# skin: heat weights on a watertight proxy at x10 scale (heat fails on small models), then transfer
src.name='FonteMixamo'; bpy.data.objects.remove(src)
def aplicar(o):
    bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
px=body.copy(); px.data=body.data.copy(); bpy.context.scene.collection.objects.link(px)
px.scale=(10,10,10); aplicar(px)
m=px.modifiers.new('r','REMESH'); m.mode='VOXEL'; m.voxel_size=0.115
bpy.context.view_layer.objects.active=px; bpy.ops.object.modifier_apply(modifier='r')
a10=arm.copy(); a10.data=arm.data.copy(); bpy.context.scene.collection.objects.link(a10)
a10.scale=(10,10,10); aplicar(a10)
bpy.ops.object.select_all(action='DESELECT'); px.select_set(True); a10.select_set(True); bpy.context.view_layer.objects.active=a10
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
print('PROXY',len(px.data.vertices),'UNW',sum(1 for v in px.data.vertices if len(v.groups)==0))
px.parent=None; px.modifiers.clear(); px.matrix_world=Matrix.Identity(4)
px.scale=(0.1,0.1,0.1); aplicar(px)
bpy.data.objects.remove(a10)
for vg in px.vertex_groups: body.vertex_groups.new(name=vg.name)
dt=body.modifiers.new('dt','DATA_TRANSFER'); dt.object=px; dt.use_vert_data=True
dt.data_types_verts={'VGROUP_WEIGHTS'}; dt.vert_mapping='POLYINTERP_NEAREST'
dt.layers_vgroup_select_src='ALL'; dt.layers_vgroup_select_dst='NAME'
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active=body
bpy.ops.object.modifier_apply(modifier='dt')
bpy.data.objects.remove(px)
import mathutils
ok=[v for v in body.data.vertices if len(v.groups)>0]
kd=mathutils.kdtree.KDTree(len(ok))
for i,v in enumerate(ok): kd.insert(v.co,i)
kd.balance()
for v in body.data.vertices:
    if len(v.groups)==0:
        co,i,d=kd.find(v.co)
        for g in ok[i].groups: body.vertex_groups[g.group].add([v.index],g.weight,'REPLACE')
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL',limit=4)
bpy.ops.object.vertex_group_normalize_all(lock_active=False)
am=body.modifiers.new('Armature','ARMATURE'); am.object=arm; body.parent=arm
print('GROUPS',len(body.vertex_groups),'UNWEIGHTED',sum(1 for v in body.data.vertices if len(v.groups)==0),len(body.data.vertices))
arm.name='Armature'
print('OBJS',[(o.name,o.type) for o in bpy.data.objects])
bpy.ops.wm.save_as_mainfile(filepath=OUT)
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); arm.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT.replace('.blend','.glb'),use_selection=True,export_animations=False,export_yup=True)
