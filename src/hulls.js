import * as T from 'three'
import {fleetSettings} from './fleet-settings.js'

// The Chimera export mixes opposite windings, even among mirrored parts.
// On a double-sided hull, Three flips normals on back faces. Match the
// indices to the authored normals before sharing the geometry with clones.
export function orientChimeraHull(root,allMeshes=false){
	const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3()
	const seen=new Set()
	root.traverse(mesh=>{
		if(!mesh.isMesh||(!allMeshes&&!mesh.material.normalMap))return
		const g=mesh.geometry
		if(!g.index||seen.has(g))return
		seen.add(g)
		const {position,normal,tangent}=g.attributes,indices=g.index.array
		let alignment=0
		for(let j=0;j<indices.length;j+=3){
			a.fromBufferAttribute(position,indices[j])
			b.fromBufferAttribute(position,indices[j+1]).sub(a)
			c.fromBufferAttribute(position,indices[j+2]).sub(a)
			n.fromBufferAttribute(normal,indices[j])
			alignment+=b.cross(c).dot(n)
		}
		if(alignment<0){
			for(let j=0;j<indices.length;j+=3){
				const tmp=indices[j+1]
				indices[j+1]=indices[j+2]
				indices[j+2]=tmp
			}
			g.index.needsUpdate=true
		}
		// The normal-map bitangent must follow the reflection independently.
		if(tangent&&mesh.matrixWorld.determinant()<0){
			for(let j=0;j<tangent.count;j++)tangent.setW(j,-tangent.getW(j))
			tangent.needsUpdate=true
		}
	})
}

// Apply stock glTF material normalization and any tuned fleet finish settings.
export function finishHull(root,id){
	const setting=id!=null?fleetSettings[id]:null
	const [,dark=0,reflect=0,shine=0,contrast=0]=setting||[]
	const tint=dark?Math.pow(1-dark/100,2.2):1
	const hasFinish=!!(reflect||shine||contrast)
	const uniforms=hasFinish?{baseFinish:{value:new T.Vector3(reflect/100,shine/100,contrast/100)}}:null
	const styled=new Set()
	root.traverse(o=>{
		if(!o.isMesh)return
		if(!o.geometry.attributes.normal)o.geometry.computeVertexNormals()
		o.geometry.computeBoundingSphere()
		o.frustumCulled=false
		const m=o.material
		if(m.map)m.map.anisotropy=2
		if(m.isMeshStandardMaterial&&!m.transparent&&!(m.transmission>0)){
			if(!m.roughnessMap)m.roughness=T.MathUtils.clamp(m.roughness,.4,.76)
			if(!m.metalnessMap)m.metalness=T.MathUtils.clamp(m.metalness,.1,.28)
		}
		if(!setting||m.transparent||!m.color||styled.has(m))return
		styled.add(m)
		if(dark)m.color.multiplyScalar(tint)
		if(hasFinish&&m.isMeshStandardMaterial){
			m.onBeforeCompile=shader=>{
				Object.assign(shader.uniforms,uniforms)
				shader.fragmentShader='uniform vec3 baseFinish;\n'+shader.fragmentShader
					.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
						float baseShineTarget = baseFinish.y < 0.0 ? 1.0 : 0.055;
						roughnessFactor = mix(roughnessFactor, baseShineTarget, abs(baseFinish.y));
						if (baseFinish.z != 0.0) {
							vec3 baseSurface = sqrt(max(diffuseColor.rgb,vec3(0.0)));
							baseSurface = max(vec3(0.0), (baseSurface - 0.42) * exp2(baseFinish.z * 1.65) + 0.42);
							diffuseColor.rgb = baseSurface * baseSurface;
						}`)
					.replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
						float baseReflectance = baseFinish.x > 0.0 ? exp2(3.0 * baseFinish.x) : 1.0 + baseFinish.x;
						material.specularColor = min(vec3(1.0), material.specularColor * baseReflectance);
						material.specularF90 *= min(1.0, baseReflectance);`)
			}
			m.customProgramCacheKey=()=>'meridian-base-finish-1'
		}
	})
}

// Probe only the hull. Engine sprites and shields can mask an empty draw.
// Read a small color buffer once when a model first enters a renderer.
const tested=new WeakMap()
export function ensureVisible(renderer,template,name){
	if(!renderer.readRenderTargetPixels)return
	if(!tested.has(renderer))tested.set(renderer,new WeakSet())
	const checked=tested.get(renderer)
	if(checked.has(template))return
	const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10)
	const body=template.clone()
	body.scale.multiplyScalar(1.68/Math.max(...template.userData.extents))
	scene.add(body,new T.HemisphereLight(0xffffff,0xc5dbff,2))
	const key=new T.DirectionalLight(0xffffff,3)
	key.position.set(2,4,1);scene.add(key)
	camera.position.set(1.1,3.2,1.7);camera.lookAt(0,0,0)
	const target=new T.WebGLRenderTarget(64,64)
	const previous=renderer.getRenderTarget()
	const color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
	const pixels=new Uint8Array(64*64*4)
	function drawn(){
		renderer.setRenderTarget(target)
		renderer.setClearColor(0,0)
		renderer.clear()
		renderer.render(scene,camera)
		renderer.readRenderTargetPixels(target,0,0,64,64,pixels)
		let visible=0
		for(let i=0;i<pixels.length;i+=4)if(pixels[i+3]>16&&pixels[i]+pixels[i+1]+pixels[i+2]>12)visible++
		return visible>=12
	}
	try{
		if(!drawn()){
			console.warn('Retrying hull with standard materials',name)
			const basic=new Map()
			template.traverse(o=>{
				if(!o.isMesh)return
				const original=o.material
				if(!basic.has(original))basic.set(original,new T.MeshLambertMaterial({
					color:original.map?0xffffff:0x92abc5,map:original.map||null,side:T.DoubleSide
				}))
				o.material=basic.get(original)
			})
			scene.remove(body)
			const retry=template.clone()
			retry.scale.copy(body.scale);scene.add(retry)
			if(!drawn()){
				for(const m of basic.values()){
					m.map=null;m.color.set(0xa9bed0);m.needsUpdate=true
				}
				if(!drawn())throw new Error('Cannot draw '+name+' on this graphics device')
			}
			for(const m of basic.keys())m.dispose()
		}
		checked.add(template)
	}finally{
		renderer.setRenderTarget(previous)
		renderer.setClearColor(color,alpha)
		target.dispose()
	}
}
