import {SPACEDOCK,CUBE,CHIMERA,displaySize,framingSize,stationSize} from './catalog.js'
import {hullScale} from './fleet-settings.js'
import * as T from 'three'
import {makeShip,lightScene,removeShip,classes,flare,setChimeraWarp,transitSeconds} from './fleet.js'
import {space,belt,starlight} from './space.js'
import {createHud} from './overlay.js'
import {station,planet,addShield,shields,tractor,pull} from './orbit.js'
import {clamp} from './simulation.js'

export function warpProfile(t){
	if(t<=0||t>=transitSeconds)return {tunnel:0,stretch:1,flash:0}
	const pulse=(at,w)=>Math.exp(-(((t-at)/w)**2))
	return {
		tunnel:clamp(Math.min(t-1.02,3.98-t)*2.5,0,1),
		stretch:1-.34*pulse(.83,.15)+2.85*pulse(1.14,.11)+2.25*pulse(3.75,.125)-.31*pulse(3.99,.11)+.11*pulse(4.16,.085),
		flash:pulse(1.23,.104)+pulse(3.71,.12)
	}
}
// Both the shader and this projection measure distance in screen heights.
const corner=new T.Vector3()
export function fitWarpBubble(ship,camera,course,bubble){
	const [w,h,l]=ship.userData.warpExtents||ship.userData.extents
	ship.updateWorldMatrix(true,false)
	let bow=0,span=0
	for(let i=0;i<8;i++){
		corner.set(i&1?w/2:-w/2,i&2?h/2:-h/2,i&4?l/2:-l/2)
			.applyMatrix4(ship.matrixWorld).project(camera)
		const x=corner.x*.5*camera.aspect,y=corner.y*.5
		bow=Math.max(bow,x*course.x+y*course.y)
		span=Math.max(span,Math.abs(y*course.x-x*course.y))
	}
	// Fit even the forward corners inside the arc, with room for the animated ripple.
	const radius=Math.max(.132,span+.07)
	const reach=Math.sqrt((radius-.05)**2-span**2)
	bubble.set(Math.max(.012,bow-reach),radius)
}
export function buildView(renderer){
	const scene=new T.Scene(),camera=new T.PerspectiveCamera(45,1,.25,850)
	const sky=space(renderer,scene),stars=starlight(scene,sky),{field,rocks,clearOrbit}=belt(scene)
	const key=lightScene(scene),models=new Map(),beams=new Map()
	const hud=createHud(screen,rocks)
	const temp=new T.Vector3()
	const crateGeo=new T.BoxGeometry(1.2,1.2,1.2)
	const crateMat=new T.MeshStandardMaterial({color:0xf8b63f,emissive:0xb05309})
	const mineBody=new T.IcosahedronGeometry(1.05,0)
	const trigger=new T.ConeGeometry(.32,1.15,6)
	const iron=new T.MeshStandardMaterial({color:0x734f51,metalness:.65,roughness:.45})
	const hot=new T.MeshBasicMaterial({color:0xff493c})
	function mine(){
		const m=new T.Mesh(mineBody,iron)
		for(let axis=0;axis<3;axis++)for(const sign of [-1,1]){
			const point=new T.Mesh(trigger,hot)
			const dir=new T.Vector3().setComponent(axis,sign)
			point.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir)
			point.position.copy(dir).multiplyScalar(1.25)
			m.add(point)
		}
		return m
	}
	const capsule=new T.CapsuleGeometry(.55,1,4,10)
	const white=new T.MeshStandardMaterial({color:0xdbf4ff,emissive:0x25778a})
	// World-space disturbances lie just below the flight plane, so the hull
	// occludes the filaments while they pass under the ship.
	const aperture=new T.PlaneGeometry(64,64).rotateX(-Math.PI/2)
	function disturbance(field){
		const hue={pulse:0xca85ff,shear:0xffac52,ion:0x48caff,hunt:0x54ffba}[field]
		if(!hue)return flare(field==='mines'?0xff534a:0xffc052,5)
		const material=new T.ShaderMaterial({
			uniforms:{t:{value:0},tint:{value:new T.Color(hue)},mode:{value:{pulse:0,shear:1,ion:2,hunt:3}[field]}},
			transparent:true,blending:T.AdditiveBlending,depthWrite:false,
			vertexShader:`varying vec2 q;
			void main(){
				q=uv*2.-1.;
				gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
			}`,
			fragmentShader:`varying vec2 q;
			uniform float t,mode;
			uniform vec3 tint;
			void main(){
				vec2 p=q;
				if(mode>2.5)p.x*=2.2;
				float r=length(p);
				if(r>=1.)discard;
				float a=atan(p.y,p.x+0.00001);
				float wave=sin(5.*a+17.*r-2.*t)+.4*sin(13.*a-8.*r+3.*t);
				float d=r+.045*wave;
				float strands=.5+.5*cos(51.*d-4.*t);
				float falloff=1.-smoothstep(.25,1.,r);
				float light=pow(strands,6.)*.48+.18;
				if(mode<.5)light*=.65+.55*cos(20.*r+t*4.);
				else if(mode<1.5)light+=.35*pow(.5+.5*cos(3.*a+14.*d-t),4.);
				else if(mode<2.5)light+=.6*pow(.5+.5*cos(16.*a+wave+t),10.);
				else light*=.25+.24*sin(11.*r-3.*t);
				gl_FragColor=vec4(tint*light+vec3(.72)*exp(-13.*r),falloff*.77);
			}`
		})
		return new T.Mesh(aperture,material)
	}
	const burst=flare(0xb5ebff,76)
	scene.add(burst)
	const waveGeo=new T.RingGeometry(0.85,1.0,48).rotateX(-Math.PI/2)
	const waveMat=new T.MeshBasicMaterial({color:0x4ce6ff,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})
	const waveMesh=new T.Mesh(waveGeo,waveMat)
	waveMesh.visible=false
	scene.add(waveMesh)
	function screen(t,y=t.y||0){
		temp.set(t.x,y,t.z).project(camera)
		return [(temp.x+1)*innerWidth*.5,(1-temp.y)*innerHeight*.5,temp.z]
	}
	function reset(){
		for(const obj of models.values())dispose(obj)
		for(const beam of beams.values())dispose(beam)
		models.clear();beams.clear()
		hud.reset()
	}
	function dispose(obj){
		if(obj.userData.lights){obj.userData.shield?.material.dispose();removeShip(obj)}
		else {obj.removeFromParent();if(obj.isSprite||obj.material?.isShaderMaterial)obj.material.dispose()}
	}
	function create(t,id,sector){
		if(id!=null){
			const m=makeShip(id,displaySize(id),renderer)
			if(!t.kind)addShield(m,id)
			m.userData.id=id
			return m
		}
		if(t.kind==='station'){
			const m=station(sector%3)
			m.scale.setScalar(stationSize()/[33,25,29][sector%3])
			return m
		}
		if(t.kind==='world')return planet(t,sector,sky)
		if(t.kind==='mine')return mine()
		if(t.kind==='pod')return new T.Mesh(capsule,white)
		if(t.kind==='beacon')return disturbance(t.field)
		if(t.kind==='disruptor'){
			const col=t.weaponType==='bioplasma'?0xffc83d:t.weaponType==='dominion'?0xc46bff:t.weaponType==='phase'?0x5cd6ff:t.weaponType==='pulse_cannon'?0xff9638:0x4dff88
			return flare(col,5.2)
		}
		if(t.target){
			const col=t.weaponType==='quantum'?0x7ae4ff:t.weaponType==='plasma'?0x3dff78:t.weaponType==='transphasic'?0xd98cff:0xff6031
			return flare(col,6)
		}
		return new T.Mesh(crateGeo,crateMat)
	}
	function sync(game,clock,warp,bank,fx){
		const {player:p,save:s}=game,entities=warp&&fx.tunnel>.98?[p]:[p,...game.contacts,...game.installations,...game.shots]
		for(const [t,obj] of models)if(!entities.includes(t)||t===p&&obj.userData.id!==s.ship){
			dispose(obj);models.delete(t)
		}
		for(const [t,b] of beams)if(!t.tractor||!entities.includes(t)){dispose(b);beams.delete(t)}
		for(const t of entities){
			const id=p===t?s.ship:t.type
			let o=models.get(t)
			if(!o){o=create(t,id,s.sector);scene.add(o);models.set(t,o)}
			o.visible=!warp||fx.tunnel<.55||t===p
			o.position.set(t.x,t.y||0,t.z)
			o.rotation.set(0,t.angle,t===p?bank:0,'YXZ')
			if(id===SPACEDOCK)o.position.y=-23*hullScale(SPACEDOCK)
			if(id===CUBE&&t!==p)o.position.y=-12*hullScale(CUBE)
			if(t.kind==='world')o.rotation.y=clock*.013+t.slot*2
			if(t.kind==='pod')o.rotation.x=1.1
			if(t.kind==='mine')o.rotation.set(.52,clock*.65,.4)
			if(t.kind==='beacon'){
				if(o.isSprite)o.scale.setScalar(6+1.4*Math.sin(clock*4))
				else {o.material.uniforms.t.value=game.field?.clock||0;o.position.y=-2.5}
			}
			if(id!=null&&!t.kind){
				shields(o,t,!warp&&(t!==p||game.shields),t===p)
				if(t!==p&&t.cloakAlpha!=null&&t.cloakAlpha<0.999){
					o.traverse(ch=>{
						if(ch.isMesh&&ch.material){
							const mats=Array.isArray(ch.material)?ch.material:[ch.material]
							for(const mat of mats){
								if(mat.userData?.isShield)continue
								mat.transparent=true
								mat.opacity=clamp(t.cloakAlpha,0,1)
							}
						}
					})
				}else if(t!==p&&t.cloakAlpha===1&&o.userData.cloaked){
					o.traverse(ch=>{
						if(ch.isMesh&&ch.material){
							const mats=Array.isArray(ch.material)?ch.material:[ch.material]
							for(const mat of mats){
								if(mat.userData?.isShield)continue
								mat.opacity=1;mat.transparent=false
							}
						}
					})
					o.userData.cloaked=false
				}
				if(t!==p&&t.cloakAlpha!=null&&t.cloakAlpha<0.999)o.userData.cloaked=true
			}
			if(t.tractor){
				if(!beams.has(t)){const b=tractor();scene.add(b);beams.set(t,b)}
				const b=beams.get(t);b.visible=!warp
				pull(b,p,t,clock)
			}
			if(t===p){
				if(id===CHIMERA)setChimeraWarp(o,warp)
				const intensity=.68+Math.hypot(t.vx,t.vz)*.009+Math.sin(clock*5)*.04
				for(const light of o.userData.lights)light.material.opacity=intensity+fx.flash
				const width=1/Math.sqrt(fx.stretch)
				o.scale.set(width,width,fx.stretch)
			}
		}
		burst.position.copy(models.get(p).position);burst.position.y+=4
		burst.visible=fx.flash>.005;burst.material.opacity=fx.flash
		if(game.pulseWave){
			waveMesh.visible=true
			waveMesh.position.set(game.pulseWave.x,1,game.pulseWave.z)
			waveMesh.scale.setScalar(Math.max(1,game.pulseWave.r))
			waveMat.opacity=clamp(game.pulseWave.alpha,0,1)*0.85
		}else{waveMesh.visible=false}
	}
	function render(game,dt,clock,menu,warp,course,bank,zoom){
		const p=game.player,s=game.save
		camera.aspect=innerWidth/innerHeight
		const fx=warpProfile(warp?warp-course.timing.depart:0)
		const shipZoom=clamp(Math.sqrt(16.5/framingSize(s.ship)),.85,1.6)
		const desiredZoom=(menu==='dock'||menu==='yard' ? .83 : zoom*shipZoom)*Math.min(1,camera.aspect*.87)
		camera.zoom+=(desiredZoom-camera.zoom)*(dt>0 ? 1-Math.exp(-dt*7) : 1)
		const shk=game.shake||0
		const sx=shk?(Math.random()-.5)*shk*3.2:0,sz=shk?(Math.random()-.5)*shk*3.2:0
		camera.position.set(p.x+sx,81,p.z+58.6+sz)
		camera.lookAt(p.x+sx*.4,0,p.z+sz*.4)
		camera.updateProjectionMatrix();camera.updateMatrixWorld()
		key.color.set([0xffdfbd,0xb4e7ff,0xf9ceff][game.system.palette])
		sky.aspect.value=camera.aspect;sky.time.value=clock;sky.warp.value=fx.tunnel
		sky.systemId.value=game.system.palette;sky.seed.value=s.sector
		if(course)sky.course.value.set(course.x,course.y)
		field.visible=stars.visible=fx.tunnel<.55
		if(field.visible)clearOrbit(game,camera)
		sync(game,clock,warp,bank,fx)
		if(fx.tunnel>0)fitWarpBubble(models.get(p),camera,course,sky.bubble.value)
		renderer.render(scene,camera)
		hud.draw(game,camera.zoom,dt,clock,!!menu,warp)
	}
	return {reset,render,screen,camera,effect:hud.effect}
}
