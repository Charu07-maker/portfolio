"""Offline Cycles assets for the portfolio. Run at repository root:
blender -b -t 3 -P blender/tour_detail.py -- bath 1440 5 0 1 2 3
blender -b -t 3 -P blender/tour_detail.py -- basin 1440 8 1 2
blender -b -t 3 -P blender/tour_detail.py -- pipe 1500 4 plate fittings
blender -b -t 3 -P blender/tour_detail.py -- home 1500 3
The last arguments select finish sets. See scripts/pack-tour-detail.mjs.
"""
import sys, math, os, random, json
import bpy
from math import sin,cos,pi
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

args=sys.argv[sys.argv.index('--')+1:]
kind,width,samples=args[0],int(args[1]),int(args[2])
out=os.path.abspath('output/tour-detail/')
os.makedirs(out,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
s=bpy.context.scene
s.render.engine='CYCLES'
s.cycles.samples=samples
s.cycles.max_bounces=5
s.cycles.diffuse_bounces=2
s.cycles.glossy_bounces=3
s.cycles.use_denoising=True
s.cycles.sample_clamp_indirect=3
s.render.resolution_x=width
s.render.resolution_y=round(width*2/3)
s.render.resolution_percentage=100
s.render.image_settings.file_format='PNG'
s.render.image_settings.color_mode='RGBA'
s.render.use_persistent_data=True
s.view_settings.view_transform='AgX'
s.view_settings.look='AgX - Medium High Contrast'
s.view_settings.exposure=.28
s.world=bpy.data.worlds.new('Dawn')
s.world.color=(.31,.37,.43)
def rgb(h):
    return tuple((int(h[i:i+2],16)/255)**2.2 for i in (0,2,4))+(1,)
def mat(h,rough=.48,metal=0,tex=None,scale=1,bump=.0006,glow=0,idx=0):
    m=bpy.data.materials.new(h)
    m.use_nodes=True
    m.pass_index=idx
    t=m.node_tree
    new=t.nodes.new
    link=t.links.new
    p=t.nodes.get('Principled BSDF')
    def setv(k,v):p.inputs[k].default_value=v
    setv('Base Color',rgb(h))
    setv('Roughness',rough)
    setv('Metallic',metal)
    if glow:
        setv('Emission Color',rgb(h))
        setv('Emission Strength',glow)
    if tex or bump:
        coords=new('ShaderNodeTexCoord')
        if tex:
            c=new('ShaderNodeTexImage')
            c.image=bpy.data.images.load(os.path.abspath('blender/assets/textures/'+tex+'/color.jpg'),check_existing=True)
            c.projection='BOX'
            mapp=new('ShaderNodeMapping')
            mapp.inputs['Scale'].default_value=(scale,scale,scale)
            link(coords.outputs['Object'],mapp.inputs[0])
            link(mapp.outputs[0],c.inputs[0])
            mix=new('ShaderNodeMixRGB')
            mix.blend_type='MULTIPLY'
            mix.inputs[0].default_value=.84
            mix.inputs[2].default_value=rgb(h)
            link(c.outputs[0],mix.inputs[1])
            link(mix.outputs[0],p.inputs['Base Color'])
        else:
            c=new('ShaderNodeTexNoise')
            c.inputs['Scale'].default_value=scale*170
            c.inputs['Detail'].default_value=3
            link(coords.outputs['Object'],c.inputs[0])
        n=new('ShaderNodeBump')
        n.inputs['Distance'].default_value=bump
        n.inputs['Strength'].default_value=.36
        link(c.outputs[0],n.inputs['Height'])
        link(n.outputs[0],p.inputs['Normal'])
    return m
def finish(obj,m,r=0):
    obj.data.materials.append(m)
    if r:
        b=obj.modifiers.new('Edge','BEVEL')
        b.width=r
        b.segments=3
        b.harden_normals=True
    return obj
def box(x,y,z,w,d,h,m,r=.002):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    ob=bpy.context.object
    ob.scale=(w,d,h)
    for v in ob.data.vertices:v.co=Vector((v.co.x*w,v.co.y*d,v.co.z*h))
    ob.scale=(1,1,1)
    return finish(ob,m,min(r,w*.44,d*.44,h*.44))
def rod(a,b,r,m,edge=.001,n=64):
    u,v=Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=(u-v).length,location=(u+v)*.5)
    o=bpy.context.object
    o.rotation_euler=(v-u).to_track_quat('Z','Y').to_euler()
    for f in o.data.polygons:
        if len(f.vertices)==4:f.use_smooth=True
    return finish(o,m,edge)
def path(points,r,m):
    curve=bpy.data.curves.new('Sweep','CURVE')
    curve.dimensions='3D'
    curve.bevel_resolution=6
    curve.bevel_depth=r
    curve.use_fill_caps=True
    l=curve.splines.new('POLY')
    l.points.add(len(points)-1)
    for p,xyz in zip(l.points,points):p.co=(*xyz,1.)
    obj=bpy.data.objects.new('Sweep',curve)
    s.collection.objects.link(obj)
    return finish(obj,m)
def turn(x,y,z,profile,m,aspect=1):
    pts=[];faces=[];n=96
    for j,(r,h) in enumerate(profile):
        for i in range(n):
            a=i*2*pi/n
            pts.append((x+r*cos(a),y+aspect*r*sin(a),z+h))
            k=j*n+i; nxt=j*n+(i+1)%n
            if j:faces.append((k-n,nxt-n,nxt,k))
    mesh=bpy.data.meshes.new('Porcelain')
    mesh.from_pydata(pts,[],faces)
    obj=bpy.data.objects.new('Porcelain',mesh)
    s.collection.objects.link(obj)
    for f in mesh.polygons:f.use_smooth=True
    return finish(obj,m)
def area(pos,target,power,w,h,color='ffe5c4'):
    bpy.ops.object.light_add(type='AREA',location=pos)
    l=bpy.context.object
    l.visible_glossy=False
    l.data.energy=power;l.data.color=rgb(color)[:3]
    l.data.shape='RECTANGLE'
    l.data.size=w;l.data.size_y=h
    l.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    return l
def camera(pos,target,lens,shift=0):
    bpy.ops.object.camera_add(location=pos)
    s.camera=bpy.context.object
    s.camera.rotation_euler=(Vector(target)-Vector(pos)).to_track_quat('-Z','Y').to_euler()
    s.camera.data.lens=lens
    s.camera.data.shift_y=shift
    bpy.context.view_layer.update()
def render(name):
    s.render.filepath=os.path.join(out,name+'.png')
    bpy.ops.render.render(write_still=True)

gold=mat('e0ad67',.25,.91,bump=.00004)
dark=mat('272322',.34,.5,bump=.00007)
ivory=mat('faf3e6',.22,bump=.00008)
warm=mat('ffce8c',glow=5,bump=0)
stone=mat('fff2df',.31,0,'travertine',.53)
wood=mat('aa927e',.4,0,'teak_wood',.65)
def bathroom():
    camera((-.54,-3.75,1.55),(-.54,0,1.55),30,-.115)
    wall=mat('d2c3ac',.8,idx=1)
    tile=mat('f4eadb',.38,0,'travertine',.48,idx=2)
    panel=mat('a08a79',.42,0,'teak_wood',.52,idx=3)
    ceramic=mat('fff9ef',.2,bump=.00004,idx=4)
    tap=mat('e3ac67',.22,.94,bump=.00003,idx=5)
    box(-.95,.045,1.45,4.95,.08,3,wall)
    box(-2.65,-1.3,1.45,.22,3,3,wood)
    box(0,-1.8,2.84,6,4,.1,ivory)
    box(0,-4.1,1.4,6,.1,3,mat('bcb0a1'))
    box(.5,-4,1.3,1.2,.12,2.6,wood)
    for j in range(16):box(-1.8+j*.064,-4,1.4,.032,.14,2.8,wood)
    box(0,-2,-.062,6,4,.075,mat('756456'))
    for j in range(5):
        for i in range(-4,3):box(.85*i,-.43-.86*j,-.014,.847,.857,.028,tile,.001)
    # Daylight through a screened side window.
    box(1.47,-1.62,1.4,.12,2.19,3,mat('e9e5d7',glow=1.2))
    box(1.47,-.26,1.4,.12,.52,3,wall)
    for j in range(24):
        ob=box(1.34,-.56-j*.067,1.4,.077,.028,2.88,wood)
        ob.rotation_euler.z=-.46
    box(0,-.018,.067,3,.042,.134,stone)
    for j in range(23):box(-1.035-.062*j,-.032,1.42,.051,.062,2.9,wood,.006)
    box(-.99,-.027,1.42,.015,.041,2.84,gold)
    # Solid worktop, floating drawer bank and reeded ply fronts.
    box(0,-.312,.789,1.91,.626,.082,stone,.006)
    box(0,-.265,.527,1.84,.53,.435,panel)
    box(0,-.54,.532,1.835,.022,.431,dark)
    for j in range(3):
        x=(j-1)*.611
        box(x,-.554,.518,.606,.027,.404,panel)
        for i in range(19):box(x+(i-9)*.0317,-.573,.518,.025,.022,.404,panel,.008)
        box(x,-.569,.732,.602,.032,.008,gold)
    box(0,-.31,.303,1.79,.47,.026,wood)
    area((0,-.24,.287),(0,-.3,0),16,1.71,.04,'ffbd70')
    # Backlit mirror and suspended opal globe.
    rod((0,-.048,1.78),(0,-.02,1.78),.53,warm,n=128)
    rod((0,-.08,1.78),(0,-.046,1.78),.524,gold,n=128)
    rod((0,-.084,1.78),(0,-.079,1.78),.514,mat('ecebe5',.052,1,bump=0),n=128)
    halo=area((0,-.021,1.78),(0,.6,1.78),24,1.04,1.04,'ffcf90')
    halo.data.shape='DISK'
    # The mirror reflects a tiled walk-in shower on the opposite wall.
    for i in range(5):
        for j in range(5):box(-1.63+i*.64,-3.982,.32+.64*j,.638,.035,.638,stone)
    for x in [-.36,.82]:
        box(x,-3.69,1.26,.025,.026,2.52,dark)
    box(.23,-3.69,2.5,1.23,.03,.03,dark)
    rod((.2,-3.938,1.03),(.2,-3.938,2.17),.016,gold)
    rod((.2,-3.938,2.17),(.2,-3.48,2.17),.016,gold)
    rod((.2,-3.48,2.16),(.2,-3.48,2.132),.148,gold)
    area((.8,-3,2.64),(0,-4,1),19,1.4,.6)
    for x,h in [(-.77,1.77),(-1.02,1.56)]:
        rod((x,-.4,h),(x,-.4,2.9),.005,dark)
        rod((x,-.4,h),(x,-.4,h+.14),.026,gold)
        bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=28,radius=.091,location=(x,-.4,h-.079))
        finish(bpy.context.object,mat('ffdf9e',glow=3.4))
        area((x,-.38,h-.14),(x,0,h-.37),4,.14,.14)
    # Wall mounted mixer and lever.
    for x in (0,.21):
        rod((x,-.016,1.135),(x,-.09,1.135),.041,tap)
    path([(0,-.08,1.135),(0,-.268,1.135)]+[(0,-.268-.03*sin(i*pi/32),1.105+.03*cos(i*pi/32)) for i in range(1,17)]+[(0,-.298,1.067)],.013,tap)
    rod((.21,-.085,1.135),(.21,-.145,1.135),.026,tap)
    rod((.21,-.142,1.135),(.305,-.142,1.135),.007,tap)
    # Soap dispenser, tray and rolled towels.
    box(-.623,-.34,.843,.343,.221,.018,wood,.008)
    for x,r,h in [(-.69,.045,.165),(-.57,.034,.115)]:
        turn(x,-.325,.852,[(0,0),(r,0),(r,h-.016),(r-.007,h),(.013,h+.004),(.013,h+.027)],mat('543019',.15))
        rod((x,-.325,.852+h),(x,-.325,.89+h),.014,gold)
        rod((x,-.325,.89+h),(x+.034,-.325,.89+h),.006,gold)
        box(x,-.325-r,.922,r*1.38,.005,.06,ivory)
    for i in range(3):box(.677,-.452,.853+i*.038,.293,.225,.04,mat('efe7d9',.9,bump=.007),.018)
    turn(.705,-.16,.83,[(0,0),(.052,.001),(.082,.05),(.086,.14),(.042,.226),(.04,.252),(.033,.253)],mat('786755'))
    random.seed(6)
    for i in range(10):
        x=.7+random.uniform(-.22,.32);y=-.17+random.uniform(-.12,.08);z=1.08+random.uniform(.22,.58)
        path([(.705,-.16,1.028),(x,y,z)],.002,wood)
        green=mat(random.choice(['465035','687342','8a9049']),.66)
        for j in range(9):
            t=.25+j*.095
            side=1 if j%2 else -1
            bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=6,location=(.705+(x-.705)*t+side*.025,-.16+(y+.16)*t,1.028+(z-1.028)*t))
            leaf=bpy.context.object
            leaf.scale=(.017,.007,.048)
            leaf.rotation_euler=(random.random(),side*(.46+random.random()),random.random())
            finish(leaf,green)
    area((1.22,-1.63,1.92),(-.6,0,.81),94,1.35,2.14,'fff4e0')
    area((-.67,-2.79,2.48),(0,0,.68),20,3,1.46,'fff8ec')
    area((-.3,-.29,2.64),(0,-.22,0),22,1.5,.35,'ffdc9b')
    key=area((1.14,-2.39,2.2),(-1,0,1),89,.24,.26,'ffedcb')
    # The ceramic alternatives share the drain location and tap height.
    bowl=turn(0,-.345,.83,[(.001,0),(.127,0),(.158,.011),(.2,.045),(.225,.094),(.23,.137),(.229,.146),(.218,.147),(.208,.099),(.184,.061),(.136,.033),(.023,.024),(.001,.024)],ceramic, .87)
    rod((0,-.345,.852),(0,-.345,.859),.027,dark)
    return [wall,tile,panel,ceramic,tap],bowl
if kind in ['bath','basin']:
    originals,bowl=bathroom()
    s.view_settings.exposure=-.26
    choices=[originals,
        [mat('788674',.77),mat('b7bab6',.56,0,'grey_stone',.76),mat('f4e4cd',.47,0,'dark_wood',.55),mat('343331',.26),mat('eeeeee',.18,.95)],
        [mat('ac715b',.78),mat('ffefe3',.41,0,'terracotta_tile',.53),mat('f9f1df',.47,0,'teak_wood',.37),mat('c9aa8c',.51,0,'travertine',.85),mat('222427',.29,.65)]]
    slots=[(o,originals.index(o.active_material)) for o in s.objects if o.active_material in originals]
    # Render replacements on transparent film. Keeping other surfaces
    # visible to indirect rays preserves reflections and contact lighting.
    if kind=='basin':
        s.render.use_border=True
        s.render.border_min_x=.51;s.render.border_max_x=.74
        s.render.border_min_y=.34;s.render.border_max_y=.51
        s.render.film_transparent=True
        for o in s.objects:
            if o!=bowl and o.type in ['MESH','CURVE']:o.visible_camera=False
        initial=[v.co.copy() for v in bowl.data.vertices]
    for n in map(int,args[3:]):
        if kind=='basin':
            for vertex,p in zip(bowl.data.vertices,initial):
                x,y=p.x,(p.y+.345)/.87
                # Oval vessel and softly squared stone basin.
                factor=math.hypot(x,y)/max(.00001,(x**4+y**4)**.25) if n==2 else 1
                vertex.co=(x*factor*(1.17 if n==2 else 1.39),y*factor*.88-.345,p.z)
            bowl.data.update()
            bowl.active_material=choices[n][3]
            render('vessel'+str(n))
            continue
        if n==3:
            s.cycles.samples=1;s.cycles.use_denoising=False
            s.view_settings.view_transform='Raw'
            s.view_settings.look='None'
            s.view_settings.exposure=0
            s.render.dither_intensity=0
            for o,k in slots:o.active_material=originals[k]
            for m in bpy.data.materials:
                if not m.use_nodes:continue
                tree=m.node_tree
                em=tree.nodes.new('ShaderNodeEmission')
                em.inputs[0].default_value=(m.pass_index/6,)*3+(1,)
                tree.links.new(em.outputs[0],tree.nodes.get('Material Output').inputs[0])
        else:
            for o,k in slots:o.active_material=choices[n][k]
        render('bath'+str(n))

def projected(points):
    def screen(pos):
        v=world_to_camera_view(s,s.camera,Vector(pos))
        return [round(v.x*1500,2),round((1-v.y)*1000,2)]
    return [screen(p) for p in points]
def route(name,paths):
    with open(os.path.join(out,name+'.json'),'w') as f:json.dump([projected(line) for line in paths],f)
def arc(x,z,r,a,b,y):
    return [(x+r*cos(u),y,z+r*sin(u)) for u in [a+(b-a)*j/32 for j in range(33)]]
def detail():
    # Recess under the vanity. The shadow receiver stays put as the
    # fittings move past it during the short camera dolly.
    camera((-.31,-1.35,.54),(-.095,0,.47),46)
    s.camera.data.dof.use_dof=True
    s.camera.data.dof.focus_distance=1.33
    s.camera.data.dof.aperture_fstop=3.2
    s.view_settings.exposure=-.39
    brass=mat('dc9e55',.22,.95,bump=.000023)
    chrome=mat('e2e2dd',.18,.97,bump=.00002)
    pvc=mat('d8d7cd',.32,bump=.000017)
    supply=mat('f4dec2',.32,bump=.000025)
    graphite=mat('423e37',.29,.75,bump=.00004)
    steel=mat('c6bbb0',.3,.94,bump=.00005)
    rubber=mat('202225',.49,bump=.00002)
    edge=mat('ffefde',.43,0,'travertine',1.27)
    backing=mat('928579',.69,0,'exposed_concrete',.84,.001)
    aqua=mat('7aafbb',.115,.28,bump=.00015)
    for j in range(-2,3):box(j*.599,.135,.5,.598,.064,1.8,backing,.001)
    for x in (-.384,.427):
        box(x,.008,.5,.082,.21,1.8,edge,.003)
        box(x,-.095,.5,.006,.012,1.8,gold)
        for i in range(12):
            box(x+(1 if x>0 else -1)*(.057+i*.031),-.081,.5,.024,.048,1.76,wood,.007)
    box(0,-.088,.849,2,.49,.107,edge,.004)
    box(0,.05,.074,2,.38,.061,edge,.003)
    box(.73,-.5,.5,.1,1.4,2,wood)
    box(-.96,-.33,.5,.1,2,2,wood)
    box(.09,-1.75,.5,2,.05,2,mat('34251c'))
    area((-.38,-.68,.88),(.1,0,.41),12,.32,.91,'ffede0')
    area((.49,-.37,.49),(-.3,.11,.4),4,.12,1.12,'fff3de')
    area((0,-.08,.788),(0,.08,.48),3.5,.61,.024,'ffbe7b')
    # Cards reflected in the machined faces of the valve.
    for x in [-.71,.5]:
        box(x,-1.19,.43,.143,.015,1.35,mat('fff9f0',glow=3))
    area((.09,-.75,.14),(0,.01,.5),.86,.72,.07,'e1f2ff')
    bg=[o for o in s.objects if o.type=='MESH']
    y=-.018
    def vertical(x,z,r,h,m,n=64):
        rod((x,y,z-h/2),(x,y,z+h/2),r,m,.0008,n)
    def across(x,z,r,h,m,n=64):
        rod((x-h/2,y,z),(x+h/2,y,z),r,m,.0008,n)
    def clamp(x,z,r):
        box(x,.091,z,r*2.7,.021,.046,graphite)
        rod((x,.085,z),(x,.005,z),.008,steel)
        vertical(x,z,r+.002,.022,rubber)
        vertical(x,z,r+.003,.016,steel)
        for side in [-1,1]:
            box(x+side*r,y,z,.025,.009,.015,steel)
            rod((x+side*(r+.008),y-.007,z),(x+side*(r+.008),y+.008,z),.004,brass,n=6)
    # Supply down from the roof, around a quarter-turn isolation valve, up to the spout.
    a=-.262;b=-.031
    incoming=[(a,y,.84)]+arc(a+.035,.384,.035,pi,pi*1.5,y)+arc(b-.035,.384,.035,-pi*.5,0,y)+[(b,y,.84)]
    path(incoming,.0135,supply)
    for x in [a,b]:
        for z in [.411,.771]:
            vertical(x,z,.018,.035,brass)
            vertical(x,z,.021,.015,brass,6)
            for dz in [-.014,.014]:vertical(x,z+dz,.0186,.0025,chrome)
        clamp(x,.701,.0135)
    # Section through the supply pipe, exposing the water behind the brass ferrules.
    vertical(a,.556,.01364,.176,aqua)
    for z in [.466,.646]:
        vertical(a,z,.017,.016,chrome)
        vertical(a,z,.018,.004,brass)
    mid=-.147
    for side in [-1,1]:
        for j in range(6):across(mid+side*(.056+j*.002),.349,.0157,.0012,steel)
        across(mid+side*.044,.349,.025,.023,brass,6)
        across(mid+side*.03,.349,.021,.015,brass)
        across(mid+side*.022,.349,.0215,.002,rubber)
    across(mid,.349,.026,.048,brass)
    vertical(mid,.376,.014,.046,brass)
    vertical(mid,.397,.019,.013,brass,6)
    vertical(mid,.413,.009,.025,chrome)
    box(mid+.034,y,.428,.119,.024,.008,graphite,.003)
    box(mid+.044,y,.429,.092,.026,.009,brass,.003)
    vertical(mid,.438,.008,.008,steel,6)
    # Metal tailpiece, a genuine water trap and the waste stack.
    x=.066
    vertical(x,.746,.032,.128,chrome)
    vertical(x,.776,.055,.034,chrome)
    vertical(x,.782,.057,.009,rubber)
    for z in [.699,.712,.724]:
        vertical(x,z,.033,.003,steel)
    drain=[(x,y,.81),(x,y,.682)]+arc(x+.061,.463,.061,pi,pi*2,y)+arc(.232,.517,.044,pi,pi*.5,y)+arc(.284,.523,.038,pi*.5,0,y)+[(.322,y,.06)]
    path(drain,.024,pvc)
    for x,z in [(.066,.671),(.188,.49),(.322,.46)]:
        vertical(x,z,.031,.044,pvc)
        vertical(x,z-.019,.032,.005,rubber)
        vertical(x,z,.034,.027,chrome if z>.6 else pvc,12)
    for z in [.558,.221]:clamp(.066 if z>.5 else .322,z,.024)
    across(.256,.561,.029,.036,pvc)
    for z in [.35,.328,.14]:
        vertical(.322,z,.028,.017,pvc)
    for x,z in [(a,.795),(.322,.113),(b,.795)]:
        vertical(x,z,.043,.009,steel)
    route('pipe',[[(x,y-.0137,z) for x,y,z in incoming],[(x,y-.024,z) for x,y,z in drain]])
    fg=[o for o in s.objects if o.type in ['MESH','CURVE'] and o not in bg]
    if 'plate' in args:
        for o in fg:o.visible_camera=False
        render('plate')
        for o in fg:o.visible_camera=True
    if 'fittings' in args:
        for o in bg:o.visible_camera=False
        s.render.film_transparent=True
        render('fittings')
    if 'draft' in args:render('draft')
if kind=='pipe':detail()


def network():
    # Coordinates follow the walkthrough with Three's +Z mapped to Blender -Y.
    s.render.film_transparent=True
    camera((15,-29,24),(0,0,3.96),40)
    s.camera.data.type='ORTHO'
    s.camera.data.ortho_scale=29
    s.view_settings.exposure=.1
    area((-9,-5,16),(0,0,3),3400,8,10,'ffedda')
    area((9,-7,11),(0,0,3),1550,8,10,'fff7ed')
    area((1,7,14),(0,0,5),2600,8,8,'ffe2b8')
    paper=mat('ede5d8',.71,bump=0)
    linen=mat('bdab95',.72,bump=0)
    oak=mat('b4906f',.6,bump=0)
    green=mat('767862',.64,bump=0)
    shade=mat('4a4036',.42,bump=0)
    for f in (0,5.2):
        def block(x,y,z,w,d,h,m=paper):
            box(x,-y,z+h/2+f,w,d,h,m,.017)
        block(0,0,-.38,14.2,10.2,.38)
        block(0,0,.002,14,10,.02,linen)
        block(0,-5,0,14,.18,1.95)
        block(0,5,0,14,.15,.35)
        for sign in [-1,1]:
            block(sign*7,0,0,.15,10,1.18)
            div=-2.65 if f and sign<0 else sign*4.1
            split=-1.45 if f and sign<0 else 0
            block((sign*7+div)/2,split,0,7-abs(div),.14,1.32)
            for a,b in [(-5,-3.37),(-2.34,split+.21),(split+1.33,5)]:
                block(div,(a+b)/2,0,.15,b-a,1.51)
            block(sign*5.62,-4.53,0,2,.66,.74,oak)
            block(sign*5.62,-4.53,.74,2.04,.71,.08)
            block(sign*5.62,-4.5,.83,.58,.4,.14,ivory)
            block(sign*6.5,-2.1,0,.68,.88,.46)
            if sign<0 or f:
                block(sign*5.48,split+1.4,0,2.16,2.45,.28,oak)
                block(sign*5.48,split+1.4,.3,2,2.36,.24)
                block(sign*5.48,split+2,.55,2.08,1,.1,green)
                for dx in [-.46,.46]:block(sign*5.48+dx,split+.65,.55,.86,.45,.15)
            else:block(5.55,2.5,0,2,.75,.86,oak)
        block(-.9,-4.51,0,5.15,.7,.87,oak)
        block(-.9,-4.51,.87,5.16,.72,.07)
        block(-.9,-1.8,0,3.37,1,.85,oak)
        block(-.9,-1.8,.85,3.41,1.04,.07)
        block(-1.78,2,0,.78,2.91,.58,green)
        block(-.51,2,.02,1.02,1.26,.39,oak)
        for i in range(17):
            theta=2*pi*i/17
            o=box(2.48+.78*cos(theta),-.55+.78*sin(theta),f+.064+i*.119,1.18,.33,.086,oak)
            o.rotation_euler.z=theta
        rod((2.48,-.55,f),(2.48,-.55,f+2.17),.1,shade)
        if f:
            block(0,5.98,-.34,14.9,1.9,.33)
            for x in range(-7,8):block(x,6.81,0,.055,.055,.87,shade)
            block(0,6.81,.86,14.1,.044,.055,shade)
    # Roof tank and service deck shown lifted above the upper bathroom.
    box(-5.57,3.25,8.25,2.77,2.73,.18,paper)
    rod((-5.57,3.25,8.34),(-5.57,3.25,9.98),.88,green,.055)
    for i in range(5):rod((-5.57,3.25,8.43+i*.358),(-5.57,3.25,8.5+i*.358),.9,green)
    rod((-5.57,3.25,9.98),(-5.57,3.25,10.12),.59,shade)
    bpy.context.view_layer.update()
    supply=[[(-5.57,2.4,8.64),(-5.57,1.91,8.64),(-5.57,1.91,1.)]]
    drain=[]
    for f in [0,5.2]:
        supply.extend([[(-5.57,1.91,f+1),(-5.57,4.41,f+1),(5.62,4.41,f+1),(5.62,2.25,f+.88)]])
        drain.extend([[(x,4.55,f+.81),(x,4.55,f-.55),(x,1.36,f-.64)] for x in [-5.62,5.62]])
    drain.extend([[(x,1.36,4.56),(x,1.36,-.94),(x,-6,-1.12),(0,-6,-1.27)] for x in [-5.62,5.62]])
    drain.append([(0,-6,-1.27),(0,-8.8,-1.48)])
    power=[[(6.8,-2,.94),(6.8,-2,6.27)]]
    smoke=[];air=[]
    for f in [0,5.2]:
        power.append([(6.8,-2,f+.94),(6.8,-2,f+1.07),(3.9,-2,f+1.07),(3.9,3,f+1.07),(-5,3,f+1.07),(-5,-2,f+1.07)])
        smoke.append([(-5.4,-2.2,f+1.25),(0,-2.2,f+1.25),(0,2.65,f+1.25),(5.45,2.65,f+1.25)])
        air.extend([[(-8.1,-2.3,f+1.09),(-3,-1.9,f+1.15),(1,-1.3,f+1.4),(4,-2.2,f+1.8),(8,-2.6,f+2)],[(.5,-6.6,f+1),(.5,0,f+1),(-.8,3.6,f+1.3),(-.8,5.8,f+1.7)]])
    for name,paths in [('supply',supply),('drain',drain),('power',power),('alarm',smoke),('air',air)]:
        route(name,paths)
    render('network')
if kind=='home':network()
