import { drawingSurface, drawingContext } from './platform'
import { EffectComposer, RenderPass, EffectPass, SelectiveBloomEffect, SMAAEffect, ToneMappingEffect, ToneMappingMode, VignetteEffect } from 'postprocessing'
import { N8AOPostPass } from 'n8ao'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { HDRLoader } from 'three/addons/loaders/HDRLoader.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const base='/exterior-assets/photo/'
export const cushionShape=()=>new RoundedBoxGeometry(1,1,1,3,.16)
export const joineryShape=()=>new RoundedBoxGeometry(1,1,1,1,.021)

export function woven(){
  const c=drawingSurface()
  c.width=c.height=512
  const ctx=drawingContext(c)
  const pixels=ctx.createImageData(512,512)
  for(let i=0;i<pixels.data.length;i+=4){
    const x=i/4%512,y=Math.floor(i/2048)
    const n=226+Math.random()*23-((x%4===0||y%4===0)?31:0)
    pixels.data.set([n,n,n,255],i)
  }
  ctx.putImageData(pixels,0,0)
  const map=new T.CanvasTexture(c)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// Soft, local occlusion under furniture and along wall/floor intersections.
// These are flat shadow receivers, independent of the moving daylight shadow.
export function contactShadows(){
  const patch=drawingSurface()
  patch.width=patch.height=128
  const c=drawingContext(patch)
  const pixels=c.createImageData(128,128)
  for(let i=0;i<128*128;i++){
    const x=(i%128-63.5)/64,y=(Math.floor(i/128)-63.5)/64
    const alpha=(1-Math.abs(x)**3)*(1-Math.abs(y)**3)
    pixels.data.set([255,255,255,Math.round(220*alpha*alpha)],i*4)
  }
  c.putImageData(pixels,0,0)
  const map=new T.CanvasTexture(patch)
  const plane=new T.PlaneGeometry().rotateX(-Math.PI/2)
  const mat=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,color:0x2f1b11,opacity:.69})
  return (parent:T.Group,x:number,z:number,w:number,d:number,y=.012)=>{
    const mesh=new T.Mesh(plane,mat)
    mesh.scale.set(w,1,d)
    mesh.position.set(x,y,z)
    mesh.renderOrder=1
    parent.add(mesh)
  }
}

// A soft quilt with a rolled upper seam, side drape and a folded throw.
export function duvet(parent:T.Group,x:number,z:number,direction:number,accent:number,fabric:T.MeshPhysicalMaterial){
  for(const folded of [false,true]){
    const g=new T.PlaneGeometry(1,1,70,54)
    const p=g.getAttribute('position')
    for(let i=0;i<p.count;i++){
      const u=p.getX(i)*2,v=p.getY(i)+.5
      const edge=Math.max(0,(Math.abs(u)-.84)/.16)
      const end=folded?0:Math.max(0,(v-.925)/.075)
      const distance=folded?1.5+.55*v+.027*Math.cos(u*6):.58+1.72*v-.064*end
      const phase=folded?(distance-.58)/1.72:v
      const folds=.013*Math.sin(10*u+phase*5)+.007*Math.sin(32*u-2*Math.sin(7*phase))+.008*Math.sin(11*phase+u*4)+.004*Math.cos(40*u+13*phase)*Math.sin(16*phase)
      const drop=.29*edge**1.6+.24*end**1.65-.19*edge*end
      const height=(folded?.706:.679)+folds*.85-drop+.022*Math.exp(-((v-.05)**2)/.001)
      p.setXYZ(i,x+u*(1.045-.067*edge+(folded?.012:0)),height,z+direction*distance)
    }
    g.computeVertexNormals()
    const mat=fabric.clone()
    mat.color.set(folded?accent:0xfff6e9)
    mat.side=T.DoubleSide
    const uv=g.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i),p.getZ(i))
    const cloth=new T.Mesh(g,mat)
    cloth.castShadow=cloth.receiveShadow=true
    parent.add(cloth)
  }
}

type Placement=[number,number,number,number,number,number,number]
export function surroundings(scene:T.Scene,refresh:()=>void,gpu:boolean){
  let disposed=false
  const maps=new Set<T.Texture>()
  const gltf=new GLTFLoader()
  const loader=typeof document==='undefined'?new T.ImageBitmapLoader().setOptions({imageOrientation:'flipY',colorSpaceConversion:'none'}):new T.TextureLoader()
  function load(url:string,apply:(texture:T.Texture)=>void){
    if(loader instanceof T.TextureLoader)loader.load(url,apply,undefined,errors)
    else loader.load(url,image=>{
      if(disposed){image.close();return}
      const t=new T.Texture(image)
      t.flipY=false
      t.needsUpdate=true
      t.addEventListener('dispose',()=>image.close())
      apply(t)
    },undefined,errors)
  }
  const errors=(error:unknown)=>{if(!disposed)console.warn('Optional tour asset unavailable',error)}
  // Keep real diffuse scans available on devices with WebGL disabled.
  // Limit CPU readback to one small texture per surface.
  function softwareMap(mat:T.MeshStandardMaterial,url:string,repeat:number){
    if(typeof createImageBitmap==='undefined')return
    load(url,source=>{
      if(disposed){source.dispose();return}
      const tile=drawingSurface()
      tile.width=tile.height=512
      const ctx=tile.getContext('2d')!
      // ImageBitmapLoader requests flipped rows for WebGL.
      if(source.image instanceof ImageBitmap){
        ctx.translate(0,512);ctx.scale(1,-1)
      }
      ctx.drawImage(source.image as ImageBitmap|HTMLImageElement,0,0,512,512)
      source.dispose()
      const map=new T.CanvasTexture(tile)
      map.repeat.setScalar(repeat)
      mat.map=map;mat.color.setHex(0xffffff)
      maps.add(map)
      refresh()
    })
  }
  function surface(mat:T.MeshStandardMaterial,file:string,tiles:number,normal=false){
    if(!gpu){
      if(file==='lawn-Diffuse.jpg')mat.color.setHex(0x779252)
      if(file.endsWith('-Diffuse.jpg'))softwareMap(mat,base+file,tiles)
      return
    }
    load(base+file,t=>{
      if(disposed){t.dispose();return}
      maps.add(t)
      t.wrapS=t.wrapT=T.RepeatWrapping
      t.repeat.set(tiles,tiles);t.anisotropy=4
      if(normal){mat.normalMap=t;mat.normalScale.setScalar(.28)}
      else if(file.endsWith('-Rough.jpg'))mat.roughnessMap=t
      else {t.colorSpace=T.SRGBColorSpace;mat.map=t}
      mat.needsUpdate=true
      refresh()
    })
  }
  function scan(name:string,roughness:number){
    const mat=new T.MeshStandardMaterial({roughness,color:name.startsWith('oak')?0xbc9572:0xe5ddce})
    if(!gpu){
      softwareMap(mat,'/tour/materials/'+name+'-Diffuse.jpg',1)
      return mat
    }
    for(const [kind,slot] of [['Diffuse','map'],['Rough','roughnessMap'],['nor_gl','normalMap']] as const){
      load('/tour/materials/'+name+'-'+kind+'.jpg',t=>{
        if(disposed){t.dispose();return}
        maps.add(t)
        t.wrapS=t.wrapT=T.RepeatWrapping
        t.anisotropy=4
        if(slot==='map'){t.colorSpace=T.SRGBColorSpace;mat.color.set(0xffffff)}
        mat[slot]=t
        mat.normalScale.setScalar(.52)
        mat.needsUpdate=true
        refresh()
      })
    }
    return mat
  }
  if(gpu)new HDRLoader().load(base+'industrial_sunset_puresky-environment.hdr',t=>{
    if(disposed){t.dispose();return}
    maps.add(t);t.mapping=T.EquirectangularReflectionMapping
    scene.environment=t;scene.background=t
    scene.environmentIntensity=.37
    scene.backgroundIntensity=.86
    scene.backgroundBlurriness=.045
    refresh()
  },undefined,errors)

  async function place(parent:T.Group,path:string,locations:Placement[],onReady?:()=>void){
    try{
      if(!gpu)return
      const source=await gltf.loadAsync(path)
      const model=source.scene
      const original=new Map<string,T.MeshStandardMaterial>()
      source.scene.traverse(m=>{
        if(m instanceof T.Mesh){
          original.set(m.material.name,m.material)
          for(const t of Object.values(m.material))if(t instanceof T.Texture)maps.add(t)
        }
      })
      if(disposed){
        model.traverse(m=>{if(m instanceof T.Mesh)m.geometry.dispose()})
        for(const m of original.values())m.dispose()
        maps.forEach(t=>t.dispose());return
      }
      const bounds=new T.Box3().setFromObject(model)
      const size=bounds.getSize(new T.Vector3()),mid=bounds.getCenter(new T.Vector3())
      model.traverse(child=>{
        if(!(child instanceof T.Mesh))return
        let material=original.get(child.material.name)??child.material
        if(material.name.startsWith('Automotive paint')){
          const paint=new T.MeshPhysicalMaterial({color:0x32505c,metalness:.58,roughness:.25,clearcoat:1,clearcoatRoughness:.09})
          material.dispose()
          material=paint
        }
        if(material.name==='sofa_02'){
          // Keep the scan's stitched normal detail but use a pale woven cover.
          material.map=woven()
          material.map.repeat.set(7,7)
          maps.add(material.map)
          material.color.set(0xd7c6ae)
          material.metalness=0
          material.roughness=.91
        }
        if(material.name==='ceramic_vase_01'){
          const glaze=new T.MeshPhysicalMaterial({map:material.map,normalMap:material.normalMap,roughnessMap:material.roughnessMap,aoMap:material.aoMap,clearcoat:.88,clearcoatRoughness:.14})
          material.dispose()
          material=glaze
        }
        if(material.transparent||material.alphaTest>0){
          material.transparent=false;material.alphaTest=.38;material.depthWrite=true
          material.side=T.DoubleSide
        }
        // A single tree mesh around the entire property is always in the
        // frustum. Split by garden sector without moving any instance.
        const sectors=new Map<string,Placement[]>()
        for(const location of locations){
          const key=locations.length>8?Math.floor(location[0]/11)+'/'+Math.floor(location[2]/11):'all'
          const batch=sectors.get(key)??[]
          batch.push(location)
          sectors.set(key,batch)
        }
        for(const batch of sectors.values()){
          const copies=new T.InstancedMesh(child.geometry,material,batch.length)
          batch.forEach(([x,y,z,w,h,d,angle],i)=>{
            const m=new T.Matrix4().makeTranslation(x,y,z)
            m.multiply(new T.Matrix4().makeRotationY(angle))
            m.multiply(new T.Matrix4().makeScale(w/size.x,h/size.y,d/size.z))
            m.multiply(new T.Matrix4().makeTranslation(-mid.x,-bounds.min.y,-mid.z))
            copies.setMatrixAt(i,m.multiply(child.matrixWorld))
            if(locations.length>8){
              const tint=.9+.1*Math.sin(2.73*x+z)
              copies.setColorAt(i,new T.Color(tint*.98,tint,tint*.94))
            }
          })
          copies.castShadow=copies.receiveShadow=true
          parent.add(copies)
        }
      })
      onReady?.()
      refresh()
    }catch(error){errors(error)}
  }
  function landscape(parent:T.Group){
    const trees:Placement[]=[],shrubs:Placement[]=[]
    for(const sign of [-1,1]){
      for(let i=0;i<7;i++){
        const h=5.2+1.4*Math.cos(i*3.77)+i*.37
        trees.push([sign*(12.8+Math.sin(i*4)),0,i*5.2-15,h*.86,h,h*.84,i*4.3])
      }
      for(let i=0;i<15;i++){
        const height=6.2+2.2*Math.cos(i*1.6)+i%4
        trees.push([(i-7)*4.37,0,sign*(28.4+Math.sin(i*2.88)*3),height*.95,height,height*.87,1.3*i])
        if(i%2===0)trees.push([sign*(13+i*.57),0,18.5+Math.sin(i)*4,height,height*1.1,height,i])
      }
      for(let i=0;i<6;i++){
        const h=5.8+Math.cos(i*3.25)*2
        trees.push([sign*(4.1+4*i),0,sign>0?24.5+2*Math.sin(i*3.65):-18.8,h,h*1.13,h,i*2.5])
      }
      for(let i=0;i<19;i++){
        const h=2.5+Math.sin(i*2)
        shrubs.push([(i-9)*2.09,0,sign*23,h*1.8,h,h*1.43,i*.73])
      }
      for(let i=0;i<11;i++){
        shrubs.push([sign*(2.98+i*.457),.01,5.9+.35*Math.sin(i*4),1.22,.75+.36*Math.cos(i*1.5),1.18,i*3.3])
        if(sign<0||i<2||i>8)shrubs.push([sign*(1.86+i*.8),.01,15.4,1.7,1.1+.27*Math.sin(i),1.4,i*2])
      }
    }
    for(const side of [-1,1]){
      for(let j=0;j<13;j++){
        shrubs.push([side*8.54,.01,-8+j*1.93,2.23,1.88+Math.sin(j)*.39,1.52,j*.9])
      }

    }
    // Crossed cutouts rendered from the same GLBs keep the planting in place
    // without submitting every leaf while the camera travels.
    function planting(name:string,locations:Placement[]){
      // Beyond the perimeter wall, keep the two crossed planes even at rest.
      // Put them first so one instance count can select either distance tier.
      const distant=([x,,z]:Placement)=>Math.abs(z)>17.5||Math.abs(x)>14
      const far=locations.filter(distant),near=locations.filter(p=>!distant(p))
      const ordered=[...far,...near]
      const detail=new T.Group(),cards=new T.Group()
      parent.add(detail,cards)
      let planes:T.InstancedMesh|undefined
      let moving=false
      function select(fast:boolean){
        moving=fast
        detail.visible=!fast||!planes
        if(planes)planes.count=2*(fast||!detail.children.length?ordered.length:far.length)
      }
      load('/tour/garden-'+name+'.webp',map=>{
        if(disposed){map.dispose();return}
        maps.add(map)
        map.colorSpace=T.SRGBColorSpace
        const material=new T.MeshBasicMaterial({map,side:T.DoubleSide,alphaTest:.38})
        const mesh=new T.InstancedMesh(new T.PlaneGeometry(),material,locations.length*2)
        const transform=new T.Object3D()
        ordered.forEach(([x,y,z,w,h,d,angle],i)=>{
          transform.position.set(x,y+h/2,z)
          for(let j=0;j<2;j++){
            transform.rotation.y=angle+j*Math.PI/2
            transform.scale.set(j?d:w,h,1)
            transform.updateMatrix()
            mesh.setMatrixAt(i*2+j,transform.matrix)
          }
        })
        mesh.computeBoundingSphere()
        planes=mesh
        cards.add(mesh)
        select(moving)
        refresh()
      })
      void place(detail,'/tour/garden-'+name+'.glb',near,()=>select(moving))
      return select
    }
    const tree=planting('tree',trees),shrub=planting('shrub',shrubs)
    return (moving:boolean)=>{tree(moving);shrub(moving)}
  }
  return {surface,scan,landscape,place,dispose(){disposed=true;maps.forEach(t=>t.dispose())}}
}

// Combine depth on opposite sides of each pixel. A flat or sloping wall has
// cancelling slopes. A nearby return or piece of furniture darkens the corner.
export function daylight(renderer:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera){
  const buffer=new T.WebGLRenderTarget(1,1,{
    type:T.HalfFloatType,
    depthTexture:new T.DepthTexture(1,1,T.UnsignedIntType),
    samples:Math.min(2,renderer.capabilities.maxSamples)
  })
  const screen=new T.Scene()
  const lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
  const material=new T.ShaderMaterial({
    depthTest:false,depthWrite:false,
    uniforms:{
      source:{value:buffer.texture},depthMap:{value:buffer.depthTexture},
      clip:{value:new T.Vector2(camera.near,camera.far)},
      size:{value:new T.Vector2()},taps:{value:16},projection:{value:1},strength:{value:1}
    },
    vertexShader:`
      varying vec2 vUv;
      void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }
    `,
    fragmentShader:`
      uniform sampler2D source,depthMap;
      uniform vec2 clip,size;
      uniform float projection,strength;
      uniform int taps;
      varying vec2 vUv;
      float depthAt(vec2 uv){
        float z=texture2D(depthMap,uv).r;
        return clip.x*clip.y/(clip.y+z*(clip.x-clip.y));
      }
      float slope(float z,float other,float radius){
        float delta=z-other;
        return delta*inversesqrt(delta*delta+radius*radius)*(1.-smoothstep(.15,.85,abs(delta)));
      }
      void main(){
        vec3 color=texture2D(source,vUv).rgb;
        float z=depthAt(vUv), occlusion=0.;
        if(strength>0.&&z<30.){
          float rotation=fract(dot(floor(gl_FragCoord.xy),vec2(.75487766,.56984029)))*3.14159;
          vec2 axis=vec2(cos(rotation),sin(rotation));
          for(int i=0;i<16;i++){
            if(i>=taps)break;
            float t=(float(i)+1.)/float(taps);
            float radius=.012+.26*t*t;
            vec2 offset=axis*clamp(radius*projection/z,1.,75.)/size;
            float a=slope(z,depthAt(vUv+offset),radius);
            float b=slope(z,depthAt(vUv-offset),radius);
            occlusion+=max(0.,a+b-.035);
            axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
          }
        }
        color*=exp(-min(1.18,occlusion*1.408/float(taps))*strength);
        // Subtle cool shadows, warm highlights. Zero on the drafting table.
        float luma=dot(color,vec3(.2126,.7152,.0722));
        vec3 balance=mix(vec3(.955,.99,1.035),vec3(1.035,1.005,.972),smoothstep(.06,1.1,luma));
        color*=mix(vec3(1.),balance,strength);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  })
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material)
  screen.add(quad)
  // Cache graded linear colour directly. Copying the browser's multisampled
  // canvas can produce a black frame on some WebGL drivers.
  const still=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
  const restore=new T.ShaderMaterial({
    depthFunc:T.AlwaysDepth,
    uniforms:{colour:{value:null},depthMap:{value:null}},
    vertexShader:material.vertexShader,
    fragmentShader:`
      uniform sampler2D colour,depthMap;
      varying vec2 vUv;
      void main(){
        gl_FragColor=texture2D(colour,vUv);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragDepth=texture2D(depthMap,vUv).r;
      }`
  })
  const background=new T.Scene()
  background.add(new T.Mesh(quad.geometry,restore))
  let cached=false
  let weight=0
  let emitters:T.Mesh[]=[]
  let pipeline:ReturnType<typeof createPipeline>|undefined
  function createPipeline(){
    const composer=new EffectComposer(renderer,{frameBufferType:T.HalfFloatType})
    composer.addPass(new RenderPass(scene,camera))
    const ao=new N8AOPostPass(scene,camera)
    Object.assign(ao.configuration,{aoRadius:.32,distanceFalloff:.48,intensity:2.55,gammaCorrection:false,aoSamples:16,denoiseSamples:8})
    composer.addPass(ao)
    const glow=new SelectiveBloomEffect(scene,camera,{luminanceThreshold:1.12,luminanceSmoothing:.16,intensity:.14,mipmapBlur:true})
    glow.selection.set(emitters)
    glow.ignoreBackground=true
    composer.addPass(new EffectPass(camera,glow))
    const vignette=new VignetteEffect({darkness:.29,offset:.29})
    composer.addPass(new EffectPass(camera,new ToneMappingEffect({mode:ToneMappingMode.ACES_FILMIC}),vignette))
    const smaa=new SMAAEffect()
    if(typeof Image==='undefined'){
      // A worker has no HTMLImageElement. Decode the same two lookup tables as bitmaps.
      const lookup=async(url:string,search:boolean)=>{
        const response=await fetch(url)
        const image=await createImageBitmap(await response.blob(),{
          imageOrientation:search?'flipY':'none',colorSpaceConversion:'none'
        })
        const texture=new T.Texture(image)
        texture.flipY=false
        texture.minFilter=texture.magFilter=search?T.NearestFilter:T.LinearFilter
        texture.generateMipmaps=false;texture.needsUpdate=true
        texture.addEventListener('dispose',()=>image.close())
        if(search)smaa.weightsMaterial.searchTexture=texture
        else smaa.weightsMaterial.areaTexture=texture
      }
      void Promise.all([lookup(SMAAEffect.searchImageDataURL,true),lookup(SMAAEffect.areaImageDataURL,false)])
    }
    composer.addPass(new EffectPass(camera,smaa))
    return {composer,glow,vignette}
  }
  const supported=renderer.extensions.has('EXT_color_buffer_float')
  const screenSize=new T.Vector2()
  return {
    canCachePool:supported,
    select(meshes:T.Mesh[]){emitters=meshes},
    interior(value:number){weight=value},
    ripple(pool:T.Scene){
      if(!cached)return
      const auto=renderer.autoClear
      try{
        renderer.render(background,lens)
        renderer.autoClear=false
        renderer.render(pool,camera)
      }finally{renderer.autoClear=auto}
    },
    draw(strength:number,moving=false,cachePool=false){
      cached=false
      renderer.toneMappingExposure=1.09*(1-.09*weight)
      // Keep the canvas resolution and native antialiasing during motion.
      // Skip the post passes and avoid upscaling a smaller colour buffer.
      if(moving||!supported){renderer.render(scene,camera);return}
      if(weight>.001){
        const tone=renderer.toneMapping,exposure=renderer.toneMappingExposure,auto=renderer.autoClear
        try{
          renderer.toneMapping=T.NoToneMapping
          pipeline??=createPipeline()
          const {composer,glow,vignette}=pipeline
          glow.intensity=.18*weight
          vignette.darkness=.29*weight
          const size=renderer.getSize(screenSize)
          composer.setSize(size.x,size.y,false)
          composer.render()
        }finally{
          renderer.autoClear=auto
          renderer.toneMapping=tone
          renderer.toneMappingExposure=exposure
        }
        return
      }
      if(strength===0){renderer.render(scene,camera);return}
      const size=renderer.getDrawingBufferSize(material.uniforms.size.value)
      buffer.setSize(size.x,size.y)
      material.uniforms.source.value=buffer.texture
      material.uniforms.depthMap.value=buffer.depthTexture
      material.uniforms.projection.value=size.y*camera.projectionMatrix.elements[5]*.5
      material.uniforms.strength.value=strength
      renderer.setRenderTarget(buffer)
      renderer.render(scene,camera)
      if(cachePool){
        still.setSize(size.x,size.y)
        renderer.setRenderTarget(still)
        renderer.render(screen,lens)
        restore.uniforms.colour.value=still.texture
        restore.uniforms.depthMap.value=buffer.depthTexture
        cached=true
      }
      renderer.setRenderTarget(null)
      renderer.render(cachePool?background:screen,lens)
    },
    dispose(){pipeline?.composer.dispose();still.dispose();restore.dispose();buffer.dispose();quad.geometry.dispose();material.dispose()}
  }
}

// Abstract, layered landscape prints share a horizon across the three frames.
export function print(parent:T.Group,index:number,x:number,y:number,z:number,w:number,h:number,angle:number){
  const sheet=drawingSurface()
  sheet.width=512;sheet.height=640
  const ctx=drawingContext(sheet)
  const palette=index<3?['#e9dec7','#d4b092','#b18569','#817768','#3f5550','#273b35']:
    ['#e3d5b7','#bcbdae','#9ca8a0','#66817d','#495f61','#263f48']
  ctx.fillStyle=palette[0];ctx.fillRect(0,0,512,640)
  if(index===1||index>2){ctx.fillStyle='#fdf4df';ctx.beginPath();ctx.arc(index===1?256:342,175,65,0,Math.PI*2);ctx.fill()}
  for(let n=1;n<6;n++){
    ctx.fillStyle=palette[n]
    ctx.beginPath();ctx.moveTo(0,640)
    for(let i=0;i<=512;i++){
      const u=i+index*512
      ctx.lineTo(i,194+59*n+61*Math.sin(u*.006+n*3.21)+18*Math.cos(u*.027+n)+6*Math.sin(u*.067+n)+Math.random()*4)
    }
    ctx.lineTo(512,640);ctx.fill()
  }
  // Apply paper grain in one pass instead of thousands of individual strokes.
  const grain=ctx.getImageData(0,0,512,640)
  for(let i=0;i<grain.data.length;i+=4){
    const offset=(Math.random()-.5)*26
    grain.data[i]+=offset;grain.data[i+1]+=offset;grain.data[i+2]+=offset
  }
  ctx.putImageData(grain,0,0)
  const image=new T.CanvasTexture(sheet)
  image.colorSpace=T.SRGBColorSpace
  const frame=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:image,roughness:.86}))
  frame.position.set(x,y,z);frame.rotation.y=angle;frame.receiveShadow=true
  parent.add(frame)
}
