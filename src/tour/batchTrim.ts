import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

// Keep each phase separate so its construction animation is unchanged.
// Cluster by room to preserve frustum culling on the walk through the house.
export function batchTrim(node:T.Group,lights:T.Mesh[]){
  const batches=new Map<string,T.Mesh[]>()
  for(const mesh of node.children){
    if(!(mesh instanceof T.Mesh)||mesh instanceof T.InstancedMesh||mesh.material.transparent||
       lights.includes(mesh)||!mesh.castShadow||mesh.geometry.type!=='RoundedBoxGeometry')continue
    const {x,z}=mesh.position
    const key=[mesh.material.uuid,Math.floor((x+4)/4),Math.floor((z+5)/5)].join('/')
    const batch=batches.get(key)??[]
    batch.push(mesh)
    batches.set(key,batch)
  }
  for(const batch of batches.values()){
    if(batch.length<3)continue
    const parts=batch.map(mesh=>{
      mesh.updateMatrix()
      const geometry=mesh.geometry.clone().applyMatrix4(mesh.matrix)
      return geometry.index?geometry.toNonIndexed():geometry
    })
    const merged=mergeGeometries(parts)
    if(merged){
      const result=new T.Mesh(merged,batch[0].material)
      result.castShadow=result.receiveShadow=true
      node.add(result)
      for(const mesh of batch)mesh.removeFromParent()
    }
    parts.forEach(g=>g.dispose())
  }
}
