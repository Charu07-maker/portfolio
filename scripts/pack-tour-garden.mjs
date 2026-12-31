import fs from 'node:fs'

// Bundle the existing light meshes with their original colour/alpha maps.
// The full models remain available to the separate design workspace.
function read(name){
  const file=fs.readFileSync('public/exterior-assets/photo/garden-'+name+'.glb')
  const end=20+file.readUInt32LE(12)
  return {json:JSON.parse(file.toString('utf8',20,end)),bin:file.subarray(end+8)}
}
function padded(buffer,fill=0){
  return Buffer.concat([buffer,Buffer.alloc((4-buffer.length%4)%4,fill)])
}
for(const name of ['tree','shrub']){
  const {json:g,bin}=read(name+'-motion')
  const {json:src,bin:raw}=read(name)
  const parts=[padded(bin)]
  let length=parts[0].length
  g.images=[]
  g.textures=[]
  g.samplers=src.samplers
  g.extensionsUsed=src.extensionsUsed
  g.materials=g.materials.map(({name})=>{
    const material=src.materials.find(m=>m.name===name)
    const color=material.pbrMetallicRoughness.baseColorTexture
    const texture=src.textures[color.index]
    const image=src.images[texture.source]
    const {byteOffset=0,byteLength}=src.bufferViews[image.bufferView]
    const bytes=padded(raw.subarray(byteOffset,byteOffset+byteLength))
    const bufferView=g.bufferViews.push({buffer:0,byteOffset:length,byteLength})-1
    const source=g.images.push({mimeType:image.mimeType,bufferView})-1
    const index=g.textures.push({...texture,source})-1
    parts.push(bytes)
    length+=bytes.length
    return {name,doubleSided:material.doubleSided,alphaMode:material.alphaMode,
      alphaCutoff:material.alphaCutoff,pbrMetallicRoughness:{baseColorTexture:{...color,index},metallicFactor:0,roughnessFactor:.87}}
  })
  g.buffers[0].byteLength=length
  const json=padded(Buffer.from(JSON.stringify(g)),32)
  const header=Buffer.alloc(20),chunk=Buffer.alloc(8)
  header.write('glTF');header.writeUInt32LE(2,4)
  header.writeUInt32LE(28+json.length+length,8)
  header.writeUInt32LE(json.length,12);header.write('JSON',16)
  chunk.writeUInt32LE(length);chunk.write('BIN',4)
  const out=Buffer.concat([header,json,chunk,...parts])
  fs.writeFileSync('public/tour/garden-'+name+'.glb',out)
  console.log(name,out.length)
}
