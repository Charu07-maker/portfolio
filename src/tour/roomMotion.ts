import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Use the same diffuse shader across rooms while walking. Preserve the colour
// textures, emissive lamps and baked lighting without compiling each finish's
// clearcoat, normal, sheen and reflection permutations on first sight.
export function walkLighting(scene:T.Scene,illuminate:(material:T.MeshLambertMaterial)=>void){
  const materials=new Map<T.MeshStandardMaterial,T.MeshLambertMaterial>()
  const prepared=new Set<string>()
  // A white texel keeps mapped and plain finishes on the same GPU program.
  // Loading a real map later only changes a sampler, not the shader.
  const white=new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)
  white.needsUpdate=true
  const meshes:T.Mesh[]=[],originals:T.MeshStandardMaterial[]=[]
  function apply(obj:T.Object3D){
    if(!(obj instanceof T.Mesh)||!(obj.material instanceof T.MeshStandardMaterial))return
    const source=obj.material
    let mat=materials.get(source)
    if(!mat){
      mat=new T.MeshLambertMaterial({
        side:source.side,transparent:source.transparent,opacity:source.opacity,
        depthWrite:source.depthWrite,alphaTest:source.alphaTest,vertexColors:source.vertexColors,
        emissive:source.emissive,emissiveIntensity:source.emissiveIntensity,
        emissiveMap:source.emissiveMap,map:source.map??white
      })
      // A glTF metalness factor of one often just multiplies a packed map.
      // Treat mapped finishes as mostly dielectric without that sampler.
      mat.userData.walkFinish=new T.Vector3(source.roughness,source.metalnessMap?source.metalness*.15:source.metalness,source.userData.glazing?1:0)
      illuminate(mat)
      materials.set(source,mat)
    }
    mat.map=source.map??white
    mat.color.copy(source.color)
    meshes.push(obj)
    originals.push(source)
    obj.material=mat
  }
  function restore(){
    for(let i=0;i<meshes.length;i++)meshes[i].material=originals[i]
    meshes.length=originals.length=0
  }
  return {
    warm(renderer:T.WebGLRenderer,camera:T.Camera,nodes:T.Group[]){
      // One example per shader variant. Start compilation on the driver
      // without rendering hidden rooms or uploading all their textures.
      if(!renderer.extensions.has('KHR_parallel_shader_compile'))return
      const shadows=renderer.shadowMap.enabled
      try{
        renderer.shadowMap.enabled=false
        for(const node of nodes)node.traverse(obj=>{
          if(!(obj instanceof T.Mesh)||!(obj.material instanceof T.MeshStandardMaterial))return
          const m=obj.material
          const instances=obj instanceof T.InstancedMesh?(obj.instanceColor?2:1):0
          const key=[instances,!!m.emissiveMap,m.side,m.transparent,m.vertexColors,m.alphaTest>0].join('/')
          if(prepared.has(key))return
          prepared.add(key)
          apply(obj)
          void renderer.compileAsync(obj,camera,scene)
        })
        renderer.getContext().flush()
      }finally{
        restore()
        renderer.shadowMap.enabled=shadows
      }
    },
    draw(renderer:T.WebGLRenderer,camera:T.Camera){
      const background=scene.background,environment=scene.environment
      try{
        // The garden's sky dome already fills the view through the windows.
        scene.background=null
        scene.environment=null
        scene.traverseVisible(apply)
        renderer.render(scene,camera)
      }finally{
        scene.background=background
        scene.environment=environment
        restore()
      }
    },
    dispose(){white.dispose();for(const mat of materials.values())mat.dispose()}
  }
}

// Reuse the original displaced positions, normals and UVs. Sampling a coarser
// grid keeps the folds and edges aligned when the detailed mesh returns.
function fabricGrid(source:T.PlaneGeometry){
  const {widthSegments:w,heightSegments:h}=source.parameters
  const stepX=w>=96?2:3,stepY=h<=24?4:3
  const indices:number[]=[]
  for(let y=0;y<h;y+=stepY){
    for(let x=0;x<w;x+=stepX){
      const a=y*(w+1)+x,b=Math.min(y+stepY,h)*(w+1)+x
      const dx=Math.min(stepX,w-x)
      indices.push(a,b,a+dx,b,b+dx,a+dx)
    }
  }
  const grid=new T.BufferGeometry()
  for(const [key,value] of Object.entries(source.attributes))grid.setAttribute(key,value)
  grid.setIndex(indices)
  return grid
}

export function roomMotion(nodes:T.Group[]){
  const swaps:{mesh:T.Mesh,full:T.BufferGeometry,light:T.BufferGeometry}[]=[]
  const variants=new Map<T.BufferGeometry,T.BufferGeometry>()
  for(const node of nodes)node.traverse(mesh=>{
    if(!(mesh instanceof T.Mesh))return
    const full=mesh.geometry
    let light=variants.get(full)
    if(!light){
      if(full instanceof T.PlaneGeometry&&full.attributes.position.count>1000){
        light=fabricGrid(full)
      }else if(full instanceof T.CylinderGeometry&&full.parameters.radialSegments>=32){
        const p=full.parameters
        // Modified lampshades have a custom profile and must keep their vertices.
        if(p.openEnded)return
        light=new T.CylinderGeometry(p.radiusTop,p.radiusBottom,p.height,14,p.heightSegments,false,p.thetaStart,p.thetaLength)
      }else if(full instanceof T.SphereGeometry&&full.parameters.widthSegments>=16){
        const p=full.parameters
        light=new T.SphereGeometry(p.radius,12,8,p.phiStart,p.phiLength,p.thetaStart,p.thetaLength)
      }else if(full instanceof T.TubeGeometry){
        const p=full.parameters
        light=new T.TubeGeometry(p.path,Math.max(8,Math.ceil(p.tubularSegments/2)),p.radius,6,p.closed)
      }else if(full.type==='RoundedBoxGeometry'&&mesh instanceof T.InstancedMesh&&full.parameters.radius<.04){
        light=new T.BoxGeometry()
      }else return
      variants.set(full,light)
    }
    swaps.push({mesh,full,light})
  })
  // Group small rigid fittings within a single room. Keep original meshes for
  // close-up detail, individual shadow casting and selective bloom at rest.
  const batches:{parts:T.Mesh[],combined:T.Mesh}[]=[]
  for(const node of nodes){
    const groups=new Map<string,T.Mesh[]>()
    for(const child of node.children){
      if(!(child instanceof T.Mesh)||child instanceof T.InstancedMesh||
         !child.castShadow||child.material.transparent||Array.isArray(child.material))continue
      const geometry=child.geometry
      if(!(geometry instanceof T.CylinderGeometry||geometry instanceof T.SphereGeometry||
           geometry instanceof T.TubeGeometry))continue
      const key=[child.material.uuid,Math.floor((child.position.x+4)/4),Math.floor((child.position.z+5)/5)].join('/')
      const parts=groups.get(key)??[]
      parts.push(child)
      groups.set(key,parts)
    }
    for(const parts of groups.values()){
      if(parts.length<3)continue
      const pieces=parts.map(mesh=>{
        mesh.updateMatrix()
        return (variants.get(mesh.geometry)??mesh.geometry).clone().applyMatrix4(mesh.matrix)
      })
      const merged=mergeGeometries(pieces)
      pieces.forEach(piece=>piece.dispose())
      if(!merged)continue
      const combined=new T.Mesh(merged,parts[0].material)
      combined.visible=false
      node.add(combined)
      batches.push({parts,combined})
    }
  }
  let active=false
  function select(moving:boolean){
    if(active===moving)return
    active=moving
    for(const {mesh,full,light} of swaps)mesh.geometry=moving?light:full
    for(const {parts,combined} of batches){
      combined.visible=moving
      for(const part of parts)part.visible=!moving
    }
  }
  return {select,dispose(){
    select(false)
    for(const light of variants.values())light.dispose()
  }}
}
