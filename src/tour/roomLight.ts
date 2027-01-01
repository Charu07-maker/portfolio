import * as T from 'three'

// A single world-space light volume shared by the shell and furnishings.
// The red channel measures sky access and green measures local openness.
export function roomLight(refresh:()=>void){
  const volume=new T.Data3DTexture(new Uint8Array(2),1,1,1)
  volume.format=T.RGFormat
  volume.minFilter=volume.magFilter=T.LinearFilter
  volume.needsUpdate=true
  const indirect=new T.Data3DTexture(new Uint8Array(4),1,1,1)
  indirect.minFilter=indirect.magFilter=T.LinearFilter
  indirect.needsUpdate=true
  const intensity={value:0}
  const boxes:number[][]=[]
  let worker:Worker|undefined
  let ready=false
  function bake(){
    if(typeof Worker==='undefined')return
    worker=new Worker(new URL('./illumination.worker.ts',import.meta.url),{type:'module'})
    worker.onmessage=({data})=>{
      volume.dispose()
      indirect.dispose()
      indirect.image={data:data.indirect,width:120,height:60,depth:88}
      indirect.needsUpdate=true
      volume.image={data:data.light,width:120,height:60,depth:88}
      volume.needsUpdate=true
      ready=true
      worker?.terminate()
      refresh()
    }
    worker.postMessage(boxes)
  }
  function illuminate(material:T.MeshStandardMaterial|T.MeshLambertMaterial){
    const previous=material.onBeforeCompile
    material.onBeforeCompile=(shader,renderer)=>{
      previous.call(material,shader,renderer)
      shader.uniforms.indirectField={value:indirect}
      shader.uniforms.roomField={value:volume}
      shader.uniforms.bounce=intensity
      shader.vertexShader='varying vec3 roomPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
        #include <project_vertex>
        vec4 pHouse=vec4(transformed,1.);
        #ifdef USE_INSTANCING
          pHouse=instanceMatrix*pHouse;
        #endif
        roomPos=(modelMatrix*pHouse).xyz;
      `)
      shader.fragmentShader='varying vec3 roomPos; uniform highp sampler3D roomField,indirectField; uniform float bounce;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 surfaceN=transformDirectionByInverseViewMatrix(normal,viewMatrix);
        vec3 probe=roomPos+surfaceN*.14;
        vec3 uvw=(probe+vec3(7.5,.375,5.5))/vec3(15.,7.5,11.);
        vec3 edgeDist=min(uvw,1.-uvw);
        float inside=smoothstep(.008,.037,min(edgeDist.x,min(edgeDist.y,edgeDist.z)))*bounce;
        vec2 exposure=texture(roomField,uvw).rg;
        float sky=smoothstep(.0,.36,exposure.r);
        float openness=smoothstep(.04,.86,exposure.g);
        vec3 ambient=vec3(.26,.21,.17)+vec3(.36,.35,.34)*openness+vec3(.79,.89,1.01)*sky;
        vec3 houseDirectRadiance=reflectedLight.directDiffuse+reflectedLight.directSpecular;
        outgoingLight=mix(outgoingLight,(outgoingLight-houseDirectRadiance)*ambient+houseDirectRadiance*(.6+.4*openness),inside);
        float localY=mod(roomPos.y,3.4);
        float upper=step(3.34,roomPos.y);
        // Warm practical lights on either side of each headboard.
        vec2 bedside=vec2(roomPos.x<0.?-5.55+upper*.28:5.55,roomPos.x<0.?mix(.65,3.77,upper):.65);
        vec3 toLamp=vec3(1.15-abs(roomPos.x-bedside.x),.83-localY,bedside.y-roomPos.z);
        float lampDistance=dot(toLamp,toLamp);
        float pool=(1.-smoothstep(.0,1.55,lampDistance))*.19/(.09+lampDistance);
        pool*=max(upper,step(roomPos.x,0.));
        // Continuous concealed LED below the wall cupboards.
        float strip=length(vec2(localY-1.655,roomPos.z+4.73));
        pool+=(1.-upper)*(1.-smoothstep(.0,.96,strip))*(1.-smoothstep(2.58,2.82,abs(roomPos.x+.85)))*1.16;
        // Overlapping cones from the three pendants above the island.
        vec2 island=roomPos.xz-vec2(-1.03,-1.66);
        float dx=island.x-clamp(floor(island.x/1.1+.5),-1.,1.)*1.1;
        float drop=2.118-roomPos.y;
        float cone=length(vec2(dx,island.y))/max(.16,drop);
        pool+=.71*(1.-smoothstep(.16,.68,cone))*smoothstep(.0,.24,drop)
          *max(0.,surfaceN.y)/(1.+.55*drop*drop);
        // Light reflected from the oak floor warms the underside of furniture.
        vec3 indirectLight=texture(indirectField,uvw).rgb;
        float reflectedFloor=max(0.,-surfaceN.y)*(1.-smoothstep(.0,2.1,localY));
        outgoingLight+=diffuseColor.rgb*(indirectLight*.51+
          vec3(.093,.056,.03)*reflectedFloor*openness)*inside;
        // Cool light from the glazed frontage, attenuated by the baked sky field.
        float windowLight=smoothstep(1.25,5.,roomPos.z)*sky*max(0.,surfaceN.z+.28);
        outgoingLight+=diffuseColor.rgb*vec3(.135,.18,.24)*windowLight*inside;
        // Warm wall wash from the bedroom valances and task lighting.
        float bedX=roomPos.x<0.?-5.55+.28*upper:5.55;
        float valance=length(vec2(localY-2.85,roomPos.z-(roomPos.x<0.?mix(.27,4.15,upper):.27)));
        pool+=2.15*exp(-5.*valance)*(1.-smoothstep(1.29,1.45,abs(roomPos.x-bedX)))*max(upper,step(roomPos.x,0.));
        float task=length(roomPos-vec3(6.002,1.29,1.024));
        pool+=.32*(1.-smoothstep(.2,.95,task))*smoothstep(1.31,1.4,2.62-roomPos.y);
        float ledDistance=length(vec2(roomPos.z+1.195,roomPos.y-.902));
        pool+=1.1*exp(-8.*ledDistance)*(1.-smoothstep(1.6,1.76,abs(roomPos.x+1.)));
        float wallStrip=length(vec2(roomPos.z-.135,roomPos.y-1.49));
        pool+=.88*exp(-5.*wallStrip)*(1.-smoothstep(.87,1.,abs(roomPos.x-5.48)));
        float cove=length(vec2(roomPos.x+3.96,roomPos.y-3.075));
        pool+=2.15*exp(-cove*7.)*(1.-smoothstep(2.92,3.16,abs(roomPos.z-.64)));
        outgoingLight+=diffuseColor.rgb*vec3(1.,.55,.22)*pool*inside;
        #include <opaque_fragment>
      `)
    }
  }
  return {boxes,bake,illuminate,update(t:number){intensity.value=ready?t:0},dispose(){worker?.terminate();volume.dispose();indirect.dispose()}}
}
