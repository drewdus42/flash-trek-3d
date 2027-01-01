import {finishHull,ensureVisible,orientChimeraHull} from './hulls.js'
import {measureHull} from './collision.js'
import * as T from 'three'
import {GLTFLoader} from '../vendor/three/loaders/GLTFLoader.js'

import {classes,vertical,reversed,CHIMERA,PROMETHEUS} from './catalog.js'
import {hullRotation} from './fleet-settings.js'
import {missionShipIds} from './operations.js'
export {classes,METRES} from './catalog.js'
const templates=new Map()
// The embedded Chimera clip runs at 24 fps. Skip the long idle sections
// before deployment and after retraction, retaining both authored motions.
const chimera={fps:24,closed:100,open:160,retract:245,rest:305}
export const transitSeconds=4.35
const holdSeconds=1
const deployBy=.94
const depart=deployBy+holdSeconds
const arrive=depart+transitSeconds
const closeAt=arrive+holdSeconds
const closeBy=closeAt+1
const chimeraTiming={deployBy,depart,arrive,closeAt,end:closeBy}
const standardTiming={deployBy:0,depart:0,arrive:transitSeconds,closeAt:transitSeconds,end:transitSeconds}
export const jumpTiming=id=>id===CHIMERA?chimeraTiming:standardTiming
const mixers=new WeakMap()
function drive(root,clip){
	const mixer=new T.AnimationMixer(root)
	mixer.clipAction(clip).play()
	return mixer
}
export function setChimeraWarp(ship,elapsed){
	const {fps,closed,open,retract,rest}=chimera
	let state=mixers.get(ship)
	if(!state){
		if(!elapsed)return
		const body=ship.children[0]
		state={mixer:drive(body,body.animations[0]),frame:closed}
		mixers.set(ship,state)
	}
	// Seek from the jump clock, including after a sector load recreates the ship.
	const frame=elapsed<closeAt
		? T.MathUtils.mapLinear(Math.min(deployBy,elapsed),0,deployBy,closed,open)
		: T.MathUtils.mapLinear(Math.min(closeBy,elapsed),closeAt,closeBy,retract,rest)
	if(frame!==state.frame){
		state.mixer.setTime(frame/fps)
		state.frame=frame
	}
}
const reduced=new Set([21,23,30,35,38,40,41])
const loader=new GLTFLoader()
// Restore the diffuse channel from older Sketchfab exports before Three parses them.
loader.register(parser=>({
	name:'KHR_materials_pbrSpecularGlossiness',
	beforeRoot(){
		for(const m of parser.json.materials){
			const old=m.extensions?.KHR_materials_pbrSpecularGlossiness
			if(old)m.pbrMetallicRoughness={baseColorTexture:old.diffuseTexture,metallicFactor:.14,roughnessFactor:.69}
		}
	}
}))
async function decode(element){
	const str=element.textContent
	const chunk=4*1024*1024
	const chunks=[]
	for(let i=0;i<str.length;i+=chunk){
		const part=str.slice(i,i+chunk)
		if(Uint8Array.fromBase64)chunks.push(Uint8Array.fromBase64(part))
		else{
			const data=atob(part),bytes=new Uint8Array(data.length)
			for(let n=0;n<data.length;n++)bytes[n]=data.charCodeAt(n)
			chunks.push(bytes)
		}
	}
	const stream=new Blob(chunks).stream().pipeThrough(new DecompressionStream('gzip'))
	return new Response(stream).arrayBuffer()
}
async function loadModel(id){
	const [,path,size]=classes[id]
	const packed=document.getElementById('asset-'+path)
	const {scene,animations}=packed?await loader.parseAsync(await decode(packed),''):
		await loader.loadAsync('./assets/models/'+(id>=46||reduced.has(id)?'runtime/':'wholock/')+path+'.glb')
	// The Chimera's bind transforms leave the bow panels and engines rotated.
	const pose=id===CHIMERA?drive(scene,animations[0]):null
	if(pose)pose.setTime(chimera.closed/chimera.fps)
	// The scene already contains Sketchfab's root transform. Rotate above it.
	const aligned=new T.Group()
	aligned.add(scene)
	if(reversed.has(id))aligned.rotation.y=Math.PI
	if(id===37)aligned.rotation.y=-Math.PI/2
	const rotDeg=hullRotation(id)
	if(rotDeg)aligned.rotation.y+=rotDeg*Math.PI/180
	aligned.updateMatrixWorld(true)
	if(id===CHIMERA)orientChimeraHull(aligned)
	else if(id===51)orientChimeraHull(aligned,true)
	const rigged=[],treated=new Set()
	aligned.traverse(o=>{
		if(o.isLight||o.isLine)o.visible=false
		if(!o.isMesh)return
		if(o.isSkinnedMesh)rigged.push(o)
		const m=o.material
		if(treated.has(m))return
		treated.add(m)
		m.metalness=Math.min(.27,m.metalness)
		m.emissiveIntensity=Math.min(1.55,m.emissiveIntensity*1.55)
		// Dark blue-grey plating in linear RGB. Keep the emissive map and
		// transparent window and insignia layers at their original levels.
		if(id===CHIMERA&&m.normalMap&&!m.transparent){
			m.color.setRGB(.10,.11,.16)
			m.roughness=.60
		}
		// Prometheus has separate plating, markings and light materials.
		if(id===PROMETHEUS&&!m.emissiveMap&&/^prmainmat(?:$|_NONE|_pr(?:top|bottom|side|gray|up[234]))/.test(m.name)){
			m.color.multiplyScalar(.76)
		}
		if(m.transparent){m.depthWrite=false;m.polygonOffset=true;m.polygonOffsetFactor=-1;m.polygonOffsetUnits=-1}
	})
	// Bake the articulated Thunderchild in its rest pose so clones share no bones.
	for(const o of rigged){
		const g=o.geometry.clone(),v=new T.Vector3()
		for(let i=0;i<g.attributes.position.count;i++){
			o.getVertexPosition(i,v)
			g.attributes.position.setXYZ(i,v.x,v.y,v.z)
		}
		g.computeBoundingSphere();g.computeBoundingBox()
		const replacement=new T.Mesh(g,o.material)
		replacement.applyMatrix4(o.matrix)
		o.parent.add(replacement);o.removeFromParent()
	}
	const box=new T.Box3()
	aligned.updateMatrixWorld(true)
	aligned.traverse(o=>{if(o.isMesh)box.expandByObject(o,true)})
	const dim=box.getSize(new T.Vector3())
	const parent=new T.Group()
	aligned.position.copy(box.getCenter(new T.Vector3())).negate()
	finishHull(aligned,id)
	parent.add(aligned)
	const factor=size/dim[vertical(id)?'y':'z']
	parent.scale.setScalar(factor)
	parent.userData.extents=dim.multiplyScalar(factor).toArray()
	if(pose){
		parent.animations=[animations[0]]
		// Keep the impulse origin fixed while the bow extends and the pylons move.
		pose.setTime(chimera.open/chimera.fps)
		const deployed=new T.Box3().setFromObject(parent,true)
		parent.userData.warpExtents=deployed.max.max(deployed.min.negate()).multiplyScalar(2)
			.toArray().map((v,i)=>Math.max(v,parent.userData.extents[i]))
		pose.setTime(chimera.closed/chimera.fps)
		parent.updateMatrixWorld(true)
	}
	measureHull(id,parent,size)
	templates.set(id,parent)
}
export function shipIds(game){
	return [...new Set([game.save.ship,...([1,6,9,12].includes(game.save.sector)?[5,14]:[]),...missionShipIds(game.save),...game.installations.map(t=>t.type),...game.contacts.map(t=>t.type)].filter(id=>id!=null))]
}
export function unloadOthers(ids){
	for(const [id,template] of templates){
		if(ids.includes(id))continue
		const resources=new Set()
		template.traverse(o=>{
			if(o.geometry)resources.add(o.geometry)
			if(o.material){
				resources.add(o.material)
				for(const x of Object.values(o.material))if(x?.isTexture)resources.add(x)
			}
		})
		for(const res of resources){
			res.dispose()
			if(res.isTexture)res.image?.close?.()
		}
		templates.delete(id)
	}
}
const pending=new Map()
export async function loadShips(ids,progress=()=>{}){
	let done=0
	for(const id of ids){
		if(!templates.has(id)){
			if(!pending.has(id))pending.set(id,loadModel(id).finally(()=>pending.delete(id)))
			await pending.get(id)
		}
		progress(++done/ids.length,classes[id][0])
	}
}
const lightCanvas=document.createElement('canvas')
lightCanvas.width=lightCanvas.height=128
const c=lightCanvas.getContext('2d')
const gradient=c.createRadialGradient(64,64,0,64,64,64)
for(const [n,a] of [[0,1],[.075,.94],[.23,.36],[.52,.08],[1,0]])gradient.addColorStop(n,'rgba(255,255,255,'+a+')')
c.fillStyle=gradient;c.fillRect(0,0,128,128)
const glowMap=new T.CanvasTexture(lightCanvas)
export function flare(color,size){
	const s=new T.Sprite(new T.SpriteMaterial({map:glowMap,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
	s.scale.setScalar(size)
	return s
}
export function makeShip(id,size=classes[id][2],renderer){
	if(renderer)ensureVisible(renderer,templates.get(id),classes[id][0])
	const ship=new T.Group()
	const [,,sourceLength,x,y,z]=classes[id]
	const ratio=size/sourceLength,body=templates.get(id).clone()
	body.scale.multiplyScalar(ratio)
	ship.add(body)
	const lights=[]
	const color=[12,44].includes(id)?0x24ff72:[5,6,11,42,43].includes(id)?0xff552a:null
	if(color&&x!=null)for(const sign of x?[-1,1]:[1]){
		const light=flare(color,Math.max(.6,size*.24))
		light.position.set(x*size*sign,y*size,z*size)
		ship.add(light)
		lights.push(light)
	}
	ship.userData={size,lights,extents:templates.get(id).userData.extents.map(n=>n*ratio)}
	if(id===CHIMERA)ship.userData.warpExtents=body.userData.warpExtents.map(n=>n*ratio)
	return ship
}
export function removeShip(ship){
	ship.removeFromParent()
	for(const light of ship.userData.lights)light.material.dispose()
}
export function lightScene(scene){
	const key=new T.DirectionalLight(0xffdec3,3.35)
	key.position.set(5,4,-6)
	const fill=new T.DirectionalLight(0xb4d9ff,1.6)
	fill.position.set(-5,3,2)
	const rim=new T.DirectionalLight(0x619aff,2.1)
	rim.position.set(-2,-.8,6)
	scene.add(key,fill,rim,new T.HemisphereLight(0xc4d7ff,0x645482,1.12))
	return key
}
