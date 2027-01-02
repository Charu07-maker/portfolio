"""Cycles open-plan shot. From the repository root run:
blender -b -t 3 -P blender/tour_lounge.py -- 3264 6
The two room views share one optical centre so even the reflections join.
"""
import bpy, math, random, sys, os
from math import cos, sin, pi, radians
from mathutils import Vector
from pathlib import Path

root = Path.cwd()
out = root / 'output/lounge'
out.mkdir(parents=True, exist_ok=True)
width, samples = map(int, sys.argv[sys.argv.index('--')+1:])
random.seed(16)
bpy.ops.wm.read_factory_settings(use_empty=True)
s = bpy.context.scene
s.render.engine = 'CYCLES'
s.cycles.samples = samples
s.cycles.use_denoising = True
s.cycles.max_bounces = 5
s.cycles.diffuse_bounces = 3
s.cycles.glossy_bounces = 2
s.cycles.transparent_max_bounces = 12
s.cycles.sample_clamp_indirect = 4
s.cycles.use_adaptive_sampling = True
s.cycles.adaptive_threshold = .072
s.cycles.adaptive_min_samples = min(5,samples)
s.view_settings.view_transform = 'AgX'
s.view_settings.look = 'AgX - Medium High Contrast'
s.view_settings.exposure = -.52
s.render.resolution_percentage = 100
s.render.resolution_x = width
s.render.resolution_y = width // 2
s.render.image_settings.file_format = 'PNG'
s.render.filepath = str(out / ('pan-%d.png' % width))

def rgb(h):
    return tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)

def material(color, rough=.5, metal=0, image=None, scale=(1,1,1), grain=0, emission=0):
    m=bpy.data.materials.new(color)
    m.use_nodes=True
    t=m.node_tree
    add=t.nodes.new
    link=t.links.new
    p=t.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=rgb(color)
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    if emission:
        p.inputs['Emission Strength'].default_value=emission
        p.inputs['Emission Color'].default_value=rgb(color)
    if image or grain:
        uv=add('ShaderNodeTexCoord').outputs['Object']
        if image:
            mapping=add('ShaderNodeMapping')
            mapping.inputs['Scale'].default_value=scale
            link(uv,mapping.inputs[0])
            c=add('ShaderNodeTexImage')
            c.image=bpy.data.images.load(str(root/image),check_existing=True)
            c.projection='BOX'
            link(mapping.outputs[0],c.inputs[0])
            tint=add('ShaderNodeMixRGB')
            tint.blend_type='MULTIPLY'
            tint.inputs[0].default_value=1
            tint.inputs[2].default_value=rgb(color)
            link(c.outputs[0],tint.inputs[1])
            link(tint.outputs[0],p.inputs['Base Color'])
        else:
            c=add('ShaderNodeTexNoise')
            c.inputs['Scale'].default_value=grain
            c.inputs['Detail'].default_value=3
            link(uv,c.inputs[0])
        n=add('ShaderNodeBump')
        n.inputs['Distance'].default_value=.00075 if image else .002
        n.inputs['Strength'].default_value=.4
        link(c.outputs[0],n.inputs['Height'])
        link(n.outputs[0],p.inputs['Normal'])
        ramp=add('ShaderNodeMapRange')
        ramp.inputs['To Min'].default_value=rough-.085
        ramp.inputs['To Max'].default_value=rough+.12
        link(c.outputs[0],ramp.inputs[0])
        link(ramp.outputs[0],p.inputs['Roughness'])
    return m

def mesh(name,verts,faces,m,edge=0,smooth=False):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.materials.append(m)
    ob=bpy.data.objects.new(name,data)
    s.collection.objects.link(ob)
    if smooth:
        for p in data.polygons:p.use_smooth=True
    if edge:
        bev=ob.modifiers.new('Soft edges','BEVEL')
        bev.width=edge
        bev.segments=3
        bev.harden_normals=True
    return ob

def box(x,y,z,w,d,h,m,r=.002):
    verts=[(i*w*.5,j*d*.5,k*h*.5) for k in (-1,1) for j in (-1,1) for i in (-1,1)]
    faces=[(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)]
    ob=mesh('Joinery',verts,faces,m,min(r,w*.44,d*.44,h*.44))
    ob.location=(x,y,z)
    return ob

def turn(x,y,z,profile,m,n=48):
    verts=[]; faces=[]
    for r,h in profile:
        for i in range(n):
            a=2*pi*i/n
            j=len(verts)
            v=j+1 if i+1<n else j+1-n
            if j>=n:faces.append((j-n,v-n,v,j))
            verts.append((r*cos(a),r*sin(a),h))
    ob=mesh('Turned',verts,faces,m,smooth=True)
    ob.location=(x,y,z)
    return ob

def rod(a,b,r,m,n=24):
    u,v=Vector(a),Vector(b)
    h=(v-u).length
    fillet=min(.002,r/4,h/5)
    ob=turn(*a,[(0,0),(r-fillet,0),(r,fillet),(r,h-fillet),(r-fillet,h),(0,h)],m,n)
    ob.rotation_euler=(v-u).to_track_quat('Z','Y').to_euler()
    return ob

def curve(points,r,m):
    data=bpy.data.curves.new('Stem','CURVE')
    data.dimensions='3D'
    data.bevel_depth=r
    data.bevel_resolution=3
    line=data.splines.new('POLY')
    line.points.add(len(points)-1)
    for point,co in zip(line.points,points):point.co=(*co,1)
    ob=bpy.data.objects.new('Stem',data)
    s.collection.objects.link(ob)
    ob.data.materials.append(m)
    return ob

def asset(name,loc,size,angle=0):
    path='public/tour/materials/'+name+'/model.gltf' if not name.endswith('glb') else name
    before=set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(root/path))
    objs=set(bpy.data.objects)-before
    parent=bpy.data.objects.new(name,None)
    s.collection.objects.link(parent)
    for o in objs:
        if o.parent is None:o.parent=parent
    bpy.context.view_layer.update()
    pts=[o.matrix_world@Vector(v) for o in objs if o.type=='MESH' for v in o.bound_box]
    low=Vector([min(v[i] for v in pts) for i in range(3)])
    high=Vector([max(v[i] for v in pts) for i in range(3)])
    centre=(low+high)*.5
    centre.z=low.z
    for o in parent.children:o.location-=centre
    parent.scale=tuple(size[i]/(high[i]-low[i]) for i in range(3))
    parent.rotation_euler.z=angle
    parent.location=loc
    return parent

def light(pos,target,w,h,power,color):
    l=bpy.data.lights.new('Softbox','AREA')
    l.shape='RECTANGLE'
    l.size=w;l.size_y=h
    l.color=rgb(color)[:3];l.energy=power
    ob=bpy.data.objects.new('Softbox',l)
    ob.location=pos
    ob.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    ob.visible_glossy=False
    s.collection.objects.link(ob)

tex='public/tour/materials/'
oak='blender/assets/textures/teak_wood/color.jpg'
wall=material('eee6d8',.74,grain=95)
cream=material('fcf7eb',.44,grain=130)
trim=material('e6ded1',.47)
black=material('292623',.34,.65)
brass=material('d1a063',.32,.92)
lightbulb=material('ffcd87',emission=4)
wood=material('957e71',.38,0,oak,(.68,.68,.36))
walnut=material('796956',.36,0,oak,(.57,.57,.32))
marble=material('f0edeb',.25,0,tex+'marble_01-Diffuse.jpg',(.47,.47,.47))
planks=material('bcb6ad',.39,0,tex+'oak_wood_planks-Diffuse.jpg',(.36,.36,.36))
linen=material('d6c5ae',.84,grain=430)
sage=material('70775a',.79,grain=350)
terracotta=material('a84e2b',.77,grain=320)
espresso=material('3f342a',.68,grain=110)
# Walls, full-height side glazing and a rear window over the worktop.
box(0,0,-.09,8.45,10.3,.18,planks)
box(0,0,3.23,8.45,10.3,.18,cream)
box(-4.14,0,1.57,.2,10,3.14,wall)
box(-4.02,0,.063,.047,10,.126,trim)
box(-4.01,0,3.082,.08,10,.116,trim)
box(0,5.1,.55,8.4,.2,1.10,wall)
box(0,5.1,2.96,8.4,.2,.4,wall)
for x,w in [(-3.02,2.36),(1.97,4.46)]:
    box(x,5.1,1.94,w,.2,1.68,wall)
for x in [-1.84,-1.05,-.26]:
    box(x,5.02,1.934,.038,.1,1.7,black)
for z in [1.12,2.73]:
    box(-1.05,5.02,z,1.64,.1,.05,black)
for x in [-3.9,-2.7,-1.5,-.3,.9,2.1,3.3,3.9]:
    box(x,-4.89,1.56,.05,.08,3.12,black)
for z in [.04,2.55,3.1]:box(0,-4.89,z,8,.09,.06,black)
# Sunlight enters through the front and the windows on the right.
for y in [-4.8,-3.4,-2,-.6,.8,2.2,3.6,5]:
    box(4,y,1.57,.065,.09,3.14,black)
for z in [.04,2.55,3.1]:box(4,0,z,.08,10,.055,black)
def curtain(axis,x,y,width):
    verts=[];faces=[]
    for k in range(33):
        h=k/32
        for i in range(145):
            u=i/144
            a=u*18*pi
            d=.064*cos(a+.18*sin(h*5+u*4))+.012*cos(2*a)
            along=(u-.5)*width*(1.12-.15*h)
            pts=(x+d,y+along) if axis else (x+along,y+d)
            j=len(verts)
            verts.append((*pts,.012+3.117*h+.01*sin(2*a)*(1-h)))
            if k and i:faces.append((j-146,j-145,j,j-1))
    mesh('Linen folds',verts,faces,linen,smooth=True)
curtain(False,-3.52,-4.65,1.03)
curtain(False,3.37,-4.65,1.13)
curtain(True,3.76,4.51,.96)
box(0,0,-.18,50,50,.1,material('899366',.85,0,'public/exterior-assets/photo/lawn-Diffuse.jpg',(.27,.27,.27)))
# Plant trees as linked instances outside the windows.
def grove(kind,positions,dimensions):
    tree=asset('public/tour/garden-'+kind+'.glb',positions[0],dimensions)
    for i,pos in enumerate(positions[1:]):
        copy=tree.copy()
        s.collection.objects.link(copy)
        copy.location=pos
        copy.rotation_euler.z=i*1.84
        copy.scale*=random.uniform(.84,1.25)
        for child in tree.children:
            instance=child.copy()
            instance.parent=copy
            s.collection.objects.link(instance)
grove('tree',[(x,y,-.6) for y in (10,-11) for x in range(-10,12,4)]+[(10,y,-.6) for y in (-5,0,5)],(5.,5.,6.8))
grove('shrub',[(x,y,-.2) for y in (7,-8) for x in range(-8,9,2)]+[(7,y,-.15) for y in range(-6,7,2)],(2.5,2.4,1.88))
# Side light and sky fill. All meshes, including the timber frames, cast shadows.
world=s.world=bpy.data.worlds.new('Sky')
world.use_nodes=True
env=world.node_tree.nodes.new('ShaderNodeTexEnvironment')
env.image=bpy.data.images.load(str(root/'public/exterior-assets/photo/suburban_field_01-environment.hdr'))
sky=world.node_tree.nodes.get('Background')
world.node_tree.links.new(env.outputs[0],sky.inputs[0])
# Expose the garden for the interior camera, while retaining lower sky fill inside.
path=world.node_tree.nodes.new('ShaderNodeLightPath')
gain=world.node_tree.nodes.new('ShaderNodeMapRange')
gain.inputs['To Min'].default_value=.42
gain.inputs['To Max'].default_value=1.55
world.node_tree.links.new(path.outputs['Is Camera Ray'],gain.inputs[0])
world.node_tree.links.new(gain.outputs[0],sky.inputs[1])
sun=bpy.data.lights.new('Late afternoon','SUN')
sun.energy=10.5
sun.angle=radians(1.15)
sun.color=rgb('ffebcf')[:3]
day=bpy.data.objects.new('Sun',sun)
day.rotation_euler=Vector((-.96,.53,-.236)).to_track_quat('-Z','Y').to_euler()
s.collection.objects.link(day)
light((3.95,0,1.9),(-3.3,1,1.1),6,2.5,215,'f4f8ff')
light((-.8,-4.8,1.8),(-2,1,.75),5,2.65,165,'ffecd5')
# Living room. Wrapped rug edges, oak frames, linen cushions, a reading light.
rug=material('c6b59d',.89,grain=208)
box(-1.87,-1.74,.014,3.82,3.6,.028,rug,.012)
for a in [.12,.14,.15]:
    for side in [-1,1]:
        box(-1.87+side*(1.91-a),-1.74,.029,.004,3.6-2*a,.002,walnut,0)
        box(-1.87,-1.74+side*(1.8-a),.029,3.82-2*a,.004,.002,walnut,0)
asset('sofa_02',(-3.29,-1.68,.03),(3.12,1.08,.92),pi/2)
# Keep the scanned upholstery seams and normals, tint the leather warm taupe.
sofa=bpy.data.materials.get('sofa_02')
if sofa and sofa.use_nodes:
    tree=sofa.node_tree
    shader=next(n for n in tree.nodes if n.type=='BSDF_PRINCIPLED')
    tint=tree.nodes.new('ShaderNodeMixRGB')
    tint.inputs[0].default_value=.80
    tint.inputs[2].default_value=rgb('ad9b82')
    socket=shader.inputs['Base Color']
    if socket.links:tree.links.new(socket.links[0].from_socket,tint.inputs[1])
    tree.links.new(tint.outputs[0],socket)
    shader.inputs['Sheen Weight'].default_value=.33

def pillow(y,z,size,m,tilt):
    verts=[];faces=[]
    n=32
    for side in (-1,1):
        for i in range(n+1):
            v=i*2/n-1
            for j in range(n+1):
                u=j*2/n-1
                centre=((1-u*u)*(1-v*v))**.45
                wrinkle=(sin(u*21+v*3)+cos(v*19+u*4))*(1-centre)**2
                x=side*size*(.027+.255*centre+.021*wrinkle)
                verts.append((x,u*size*(.454+.048*v*v),v*size*(.46+.041*u*u)))
                k=len(verts)-1
                if i and j:
                    face=(k-n-2,k-n-1,k,k-1)
                    faces.append(face if side>0 else face[::-1])
    for k in range(n):
        for a,b in [(k,k+1),(n*(n+1)+k+1,n*(n+1)+k),((k+1)*(n+1),k*(n+1)),(k*(n+1)+n,(k+1)*(n+1)+n)]:
            q=(n+1)**2
            faces.append((a,b,b+q,a+q))
    obj=mesh('Cushion',verts,faces,m,smooth=True)
    obj.location=(-3.29,y,z)
    obj.rotation_euler=(tilt,-.28,.04)
pillow(-2.72,.735,.52,linen,.21)
pillow(-2.39,.70,.43,terracotta,-.07)
pillow(-.68,.746,.51,sage,-.16)
# A folded woven throw following the seat edge, with a scalloped hem.
verts=[];faces=[]
for i in range(81):
    a=i/80
    for j in range(73):
        b=j/72
        ripple=sin(b*7*pi+.52*cos(a*8+b*3))*.014+sin(b*15*pi+.6*a)*.006
        bend=min(1,max(0,(a-.41)*4))*pi/2
        x=-3.22+.41*min(a/.41,1)+(.11+ripple)*sin(bend)+.045*max(0,a-.65)
        z=.545-(.11+ripple)*(1-cos(bend))-.29*max(0,(a-.66)/.34)+ripple+.015*cos(b*4*pi)*a
        y=-1.57+.45*b-.06*a
        k=len(verts)
        verts.append((x,y,z))
        if i and j:faces.append((k-74,k-1,k,k-73))
mesh('Handwoven throw',verts,faces,linen,smooth=True)
for j in range(1,73,2):
    x,y,z=verts[-j]
    rod((x,y,z),(x+.009,y+.006*random.random(),z-random.uniform(.035,.062)),.0019,linen,6)
asset('modern_coffee_table_01',(-1.61,-1.62,.03),(.86,1.51,.418))
asset('potted_plant_02',(-3.36,.56,0),(1.18,1.18,1.92),.25)
asset('ceramic_vase_01',(-1.64,-1.32,.45),(.19,.19,.285))
def book(x,y,z,l,w,m,angle=0):
    for dz,h,cover in [(.003,.006,m),(.023,.034,cream),(.043,.006,m)]:
        box(x,y,z+dz,l,w,h,cover).rotation_euler.z=angle
book(-1.56,-1.97,.45,.33,.42,espresso,-.19)
book(-1.58,-1.97,.496,.29,.39,linen,.07)
turn(-1.58,-1.97,.544,[(0,0),(.05,0),(.095,.044),(.094,.049),(.08,.043),(0,.016)],brass)
leaf=material('495535',.63)
def sprigs(x,y,z):
    for j in range(7):
        a=j*2.4
        end=Vector((x+cos(a)*random.uniform(.17,.35),y+sin(a)*.25,z+.41+random.random()*.3))
        base=Vector((x,y,z))
        rod(base,end,.0027,espresso,8)
        for i in range(7):
            c=base.lerp(end,.32+i*.106)
            b=a+i*2.5
            tip=Vector((cos(b)*.1,sin(b)*.1,random.uniform(.02,.1)))
            side=Vector((-sin(b)*.016,cos(b)*.016,0))
            mid=c+tip*.53
            verts=[c,mid-side,mid+Vector((0,0,.009)),mid+side,c+tip]
            mesh('Olive',verts,[(0,1,2),(0,2,3),(1,4,2),(2,4,3)],leaf)
sprigs(-1.64,-1.32,.692)
# Three layers of hills under a warm, paper-coloured sky.
for i in range(3):
    y=-2.69+i*1.01
    box(-4.003,y,1.875,.062,.884,1.23,walnut)
    box(-3.968,y,1.875,.009,.845,1.19,cream)
    box(-3.961,y,1.875,.006,.72,1.02,linen)
    rod((-3.955,y-.17+.17*i,2.075),(-3.952,y-.17+.17*i,2.075),.127,terracotta)
    for k,m in enumerate([sage,espresso,walnut]):
        pts=[(-3.95+.002*k,y-.36,1.37),(-3.95+.002*k,y+.36,1.37)]
        for j in range(41):
            a=j/40
            h=1.99-k*.157+.085*cos(a*4+i*2+k)+.048*sin(a*6+k*3)+random.random()*.009
            pts.append((-3.95+.002*k,y+.36-a*.72,h))
        mesh('Ink landscape',pts,[tuple(range(len(pts)))],m)
rod((-3.56,-3.71,.0),(-3.56,-3.71,.05),.21,black)
rod((-3.56,-3.71,.04),(-3.56,-3.71,1.74),.016,brass)
turn(-3.56,-3.71,1.4,[(.295,0),(.30,.005),(.19,.36),(.186,.36),(.29,0)],material('ffdeaf',.68,emission=.52))
light((-3.56,-3.71,1.45),(-3.32,-3.54,.2),.37,.37,24,'ffce85')
# Kitchen millwork, inset faces, solid marble waterfall, and solid brass fittings.
box(-.85,4.61,.448,5.59,.74,.83,espresso)
box(-.85,4.59,.909,5.64,.81,.069,marble,.005)
box(-.85,4.963,1.01,5.6,.061,.16,marble)
for x,w in [(-2.76,1.8),(.91,2.28)]:box(x,4.963,1.375,w,.061,.57,marble)
for i in range(8):
    x=-3.3+i*.7
    for z,height in [(.3,.39),(.687,.373)]:
        box(x,4.219,z,.695,.05,height,wood,.004)
        rod((x-.135,4.162,z+.086),(x+.135,4.162,z+.086),.006,brass)
        for dx in [-.11,.11]:rod((x+dx,4.16,z+.086),(x+dx,4.2,z+.086),.005,brass)
    if i in [2,3,4]:continue
    box(x,4.77,2.344,.7,.445,1.283,espresso)
    box(x,4.53,2.344,.696,.049,1.279,walnut)
    box(x,4.516,1.72,.48,.065,.013,brass)
    box(x,4.65,1.696,.69,.025,.014,lightbulb)
    light((x,4.63,1.68),(x,4.78,1.01),.69,.08,8,'ffc588')
box(2.68,4.626,1.506,1.45,.75,3.01,espresso)
for x in [2.33,3.04]:
    box(x,4.222,1.52,.703,.06,2.92,walnut)
    box(x+(2.68-x)*.8,4.15,1.39,.024,.073,.72,brass,.006)
box(-1.046,4.56,.946,.81,.47,.014,black,.006)
curve([(-1.15,4.85,.95)]+[(-1.15,4.69+.16*cos(pi*i/24),1.247+.16*sin(pi*i/24)) for i in range(25)]+[(-1.15,4.53,1.18)],.014,brass)
rod((-1.15,4.85,.949),(-1.15,4.85,1.11),.026,brass)
for i in range(3):
    x=.56+i*.26;h=.18+.045*i
    rod((x,4.55,.945),(x,4.55,.945+h),.094,cream,48)
    rod((x,4.55,.945+h),(x,4.55,.962+h),.094,wood)
asset('potted_plant_02',(-2.98,4.55,.945),(.54,.55,.64),2)
box(-1,1.68,.485,3.53,.881,.962,walnut)
for i in range(64):
    box(-2.718+i*.0545,1.218,.493,.035,.06,.899,wood,.009)
box(-1,1.64,.989,3.73,1.205,.082,marble,.007)
for x in [-2.827,.827]:box(x,1.64,.48,.076,1.205,.96,marble,.006)
box(-1.83,1.76,1.035,.827,.487,.014,black,.005)
for x in [-2.04,-1.62]:
    for y in [1.645,1.874]:rod((x,y,1.043),(x,y,1.047),.099,espresso)
# A small place setting on the breakfast bar.
for i in range(3):
    turn(-.78,1.34,1.035+i*.013,[(0,0),(.068,0),(.135,.021),(.136,.025),(.08,.01),(0,.009)],cream)
turn(-.46,1.39,1.035,[(0,0),(.033,0),(.042,.085),(.039,.087),(.034,.012),(0,.01)],wall)
curve([(-.42+.028*sin(t*pi/16),1.39,1.078+.026*cos(t*pi/16)) for t in range(17)],.005,wall)
for x in [-2.13,-1.03,.07]:
    # Upholstered seat with turned legs, rounded foot rest and brass ferrules.
    rod((x,.68,.646),(x,.68,.706),.239,walnut)
    turn(x,.68,.703,[(0,0),(.223,.001),(.232,.02),(.232,.061),(.215,.082),(.18,.09),(0,.095)],sage)
    for dx in [-1,1]:
        for dy in [-1,1]:
            rod((x+dx*.198,.68+dy*.198,.022),(x+dx*.13,.68+dy*.13,.67),.021,walnut)
            rod((x+dx*.198,.68+dy*.198,0),(x+dx*.196,.68+dy*.196,.051),.0215,brass)
        rod((x+dx*.172,.51,.24),(x+dx*.172,.85,.24),.01,brass)
        rod((x-.172,.68+.17*dx,.24),(x+.172,.68+.17*dx,.24),.01,brass)
    rod((x,1.65,2.27),(x,1.65,3.14),.007,black)
    rod((x,1.65,3.102),(x,1.65,3.14),.07,black)
    turn(x,1.65,2.03,[(.224,0),(.228,.018),(.19,.067),(.106,.14),(.05,.19),(.045,.263),(0,.263)],brass)
    rod((x,1.65,2.028),(x,1.65,2.034),.214,lightbulb)
    light((x,1.65,2.01),(x,1.65,1),.32,.32,16,'ffdc9c')
turn(-.014,1.62,1.033,[(0,0),(.112,0),(.24,.074),(.252,.1),(.243,.101),(.221,.085),(.104,.021),(0,.021)],espresso)
fruit=[material(h,.47,grain=150) for h in ['d98625','ba5424','b5ae56']]
for j in range(8):
    a=pi*j/3
    d=.138 if j<6 else .054
    x,y=-.014+cos(a)*d,1.62+sin(a)*d
    z=1.142+(.073 if j>=6 else 0)
    turn(x,y,z,[(.054*sin(pi*i/16),-.051*cos(pi*i/16)) for i in range(17)],fruit[j%3])
    rod((x,y,z+.047),(x+.002,y,z+.058),.003,espresso,8)
# One camera, identical exposure across both rooms, no temporal denoiser flicker.
bpy.ops.object.camera_add(location=(1.05,-1.92,1.39),rotation=(pi/2,0,0))
s.camera=bpy.context.object
cam=s.camera.data
cam.type='PANO'
cam.panorama_type='EQUIRECTANGULAR'
cam.longitude_min=radians(-137)
cam.longitude_max=radians(43)
cam.latitude_min=radians(-49)
cam.latitude_max=radians(41)
bpy.ops.render.render(write_still=True)
