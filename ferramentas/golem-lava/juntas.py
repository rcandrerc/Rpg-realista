# juntas do golem de lava (unidades do .glb do Tripo, y para cima, frente +z)
J={}
def s(n,x,y,z): J[n]=(x,y,z)
s('Hips',0,0.355,0.0); s('Spine',0,0.40,0.0); s('Spine1',0,0.45,0.0); s('Spine2',0,0.50,-0.005)
s('Neck',0,0.595,0.02); s('Head',0,0.63,0.05); s('HeadTop_End',0,0.745,0.07); s('RightEye',-0.022,0.665,0.105)
for sd,k in (('Left',1),('Right',-1)):
    S=lambda n,x,y,z: s(sd+n,k*x,y,z)
    S('Shoulder',0.05,0.58,0.0); S('Arm',0.16,0.565,0.0); S('ForeArm',0.29,0.535,0.0); S('Hand',0.40,0.505,0.0)
    for f,dz in (('Index',0.03),('Middle',0.0),('Ring',-0.02),('Pinky',-0.04)):
        for i in range(4): S('Hand%s%d'%(f,i+1),0.44+0.018*i,0.495-0.01*i,dz)
    for i in range(4): S('HandThumb%d'%(i+1),0.41+0.012*i,0.49-0.012*i,0.035+0.015*i)
    S('UpLeg',0.085,0.325,0.0); S('Leg',0.14,0.18,0.02); S('Foot',0.15,0.06,-0.005); S('ToeBase',0.15,0.015,0.07); S('Toe_End',0.15,0.015,0.14)
PAR={'Spine':'Hips','Spine1':'Spine','Spine2':'Spine1','Neck':'Spine2','Head':'Neck','HeadTop_End':'Head','RightEye':'Head'}
for sd in ('Left','Right'):
    PAR.update({sd+'UpLeg':'Hips',sd+'Leg':sd+'UpLeg',sd+'Foot':sd+'Leg',sd+'ToeBase':sd+'Foot',sd+'Toe_End':sd+'ToeBase',
      sd+'Shoulder':'Spine2',sd+'Arm':sd+'Shoulder',sd+'ForeArm':sd+'Arm',sd+'Hand':sd+'ForeArm'})
    for f in ('Index','Middle','Ring','Pinky','Thumb'):
        PAR[sd+'Hand%s1'%f]=sd+'Hand'
        for i in (2,3,4): PAR[sd+'Hand%s%d'%(f,i)]=sd+'Hand%s%d'%(f,i-1)
# ossos que deformam (dedos, olho e pontas ficam presos na mão/cabeça)
DEFORMA=['Hips','Spine','Spine1','Spine2','Neck','Head']+[sd+n for sd in ('Left','Right') for n in ('Shoulder','Arm','ForeArm','Hand','UpLeg','Leg','Foot','ToeBase')]
# ponta de cada osso que deforma
PONTA={'Hips':'Spine','Spine':'Spine1','Spine1':'Spine2','Spine2':'Neck','Neck':'Head','Head':'HeadTop_End'}
for sd in ('Left','Right'):
    PONTA.update({sd+'Shoulder':sd+'Arm',sd+'Arm':sd+'ForeArm',sd+'ForeArm':sd+'Hand',sd+'Hand':sd+'HandMiddle4',sd+'UpLeg':sd+'Leg',sd+'Leg':sd+'Foot',sd+'Foot':sd+'ToeBase',sd+'ToeBase':sd+'Toe_End'})
