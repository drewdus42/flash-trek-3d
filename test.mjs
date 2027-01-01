// Exercise the offline module graph, real GLB parser, and simulation without a browser.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {registerHooks} from 'node:module'
const html=readFileSync('Meridian.html','utf8')
const {imports}=JSON.parse(html.match(/<script type="importmap">(.+?)<\/script>/)[1])
registerHooks({
	resolve(name,context,next){
		if(imports[name])return {url:'bundle:'+name,shortCircuit:true}
		return next(name,context)
	},
	load(url,context,next){
		if(!url.startsWith('bundle:'))return next(url,context)
		return {format:'module',source:Buffer.from(imports[url.slice(7)].split(',')[1],'base64').toString(),shortCircuit:true}
	}
})
const assets=new Map([...html.matchAll(/id="asset-([^"]+)">([^<]+)/g)].map(m=>[m[1],m[2]]))
assert.equal(assets.size,89)
globalThis.self=globalThis
globalThis.document={
	createElement:()=>({getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})}),
	getElementById:id=>({textContent:assets.get(id.slice(6)),remove(){}})
}
// Image decoding belongs to the browser, validate the embedded image blobs here.
let textures=0
globalThis.createImageBitmap=async blob=>{
	assert.ok(blob.size>0)
	assert.match(blob.type,/image\//)
	textures++
	return {width:1024,height:1024}
}
globalThis.ProgressEvent=class {}
const {loadShips,makeShip,classes,removeShip,unloadOthers,setChimeraWarp,jumpTiming}=await import('src/fleet.js')
const T=await import('three')
const {ensureVisible}=await import('src/hulls.js')
const {footprint:shipOutline,contact,hullImpact}=await import('src/collision.js')
// Model a blank draw after shader compilation, then an unusable texture.
for(const failures of [0,1,2,3]){
	const model=new T.Group(),original=new T.MeshStandardMaterial({map:new T.Texture()})
	const hull=new T.Mesh(new T.BoxGeometry(),original)
	model.add(hull)
	model.userData.extents=[1,1,1]
	const previous={},color=new T.Color(0x010203)
	let target=previous,alpha=.45,draws=0
	const renderer={
		getRenderTarget:()=>target,setRenderTarget:t=>target=t,
		getClearColor:c=>c.copy(color),getClearAlpha:()=>alpha,
		setClearColor(c,a){color.set(c);alpha=a},clear(){},
		render(s){
			const mat=s.children.find(o=>o.isGroup).children[0].material
			if(draws===0)assert.equal(mat,original)
			else{
				assert(mat.isMeshLambertMaterial)
				assert.equal(mat.map,draws===1?original.map:null)
			}
			draws++
		},
		readRenderTargetPixels(t,x,y,w,h,p){p.fill(draws>failures?255:0)}
	}
	const check=()=>ensureVisible(renderer,model,'test hull')
	if(failures===3)assert.throws(check,/Cannot draw/)
	else{check();check()}
	assert.equal(target,previous)
	assert.equal(color.getHex(),0x010203)
	assert.equal(alpha,.45)
	assert.equal(draws,Math.min(3,failures+1))
}
console.log('Hull fallback, per-renderer caching and render state recovery passed.')
const {activeIds,yard,vertical,stations,CUBE,displaySize,framingSize,hullRadius,stationSize,OBERTH,CHIMERA,PROMETHEUS}=await import('src/catalog.js')
const {fleetSettings}=await import('src/fleet-settings.js')
const {fitWarpBubble,warpProfile}=await import('src/view.js')
const cam=new T.PerspectiveCamera(45,1,.25,850)
cam.position.set(0,81,58.6);cam.lookAt(0,0,0);cam.updateMatrixWorld()
const cap=new T.Vector2(),heading=new T.Vector2(),vertex=new T.Vector3()
let warpChecks=0
function checkBubble(ship){
	const [w,h,l]=ship.userData.warpExtents||ship.userData.extents
	for(const aspect of [.56,1.9])for(let a=0;a<6.28;a+=Math.PI/8){
		cam.aspect=aspect;cam.zoom=Math.min(1,.87*aspect);cam.updateProjectionMatrix()
		ship.rotation.y=a
		heading.set(Math.sin(a),-.8102*Math.cos(a)).normalize()
		for(const t of [1.14,2.2,3.75,3.96]){
			const z=warpProfile(t).stretch,k=1/Math.sqrt(z)
			ship.scale.set(k,k,z)
			fitWarpBubble(ship,cam,heading,cap)
			for(const side of [-1,1])for(const up of [-1,1]){
				vertex.set(side*w/2,up*h/2,l/2).applyMatrix4(ship.matrixWorld).project(cam)
				const x=vertex.x*.5*aspect,y=vertex.y*.5
				const reach=Math.max(0,x*heading.x+y*heading.y-cap.x)
				const span=y*heading.x-x*heading.y
				assert(cap.y-Math.hypot(reach,span)>=.04999)
				warpChecks++
			}
		}
	}
}
const {addShield}=await import('src/orbit.js')
assert.equal(activeIds.length,assets.size)
assert.equal(yard.length,25)
for(const i of activeIds){
	const [name,,size]=classes[i]
	assert(assets.has(classes[i][1]))
	await loadShips([i])
	const ship=makeShip(i)
	const body={type:i,x:0,z:0,angle:0}
	for(let heading=0;heading<64;heading++){
		body.angle=heading*Math.PI/32
		const a=shipOutline(body),hit=hullImpact({x:100,z:0},body)
		assert(hit.x>0&&hit.x<=a.radius+.001,'Surface impact '+i)
		const b=shipOutline({...body,x:a.radius*.2})
		const shift=contact(a,b)
		assert(shift,'Overlap '+i)
		b.body.x-=shift.x;b.body.z-=shift.z
		assert(!contact(a,b),'Hull separation '+i)
	}
	if(yard.includes(i))assert.equal(ship.userData.lights.length,0)
	if(i===PROMETHEUS){
		const tint=Math.pow(1-fleetSettings[PROMETHEUS][1]/100,2.2)
		const plating=new Set()
		ship.traverse(mesh=>{
			if(!mesh.isMesh)return
			const m=mesh.material
			if(m.emissiveMap||m.name==='prmainmat_prwhite.jpg'||m.name==='prmainmat_symbol.jpg'){
				const expected=m.transparent?1:tint
				assert(Math.abs(m.color.r-expected)<1e-6&&Math.abs(m.color.g-expected)<1e-6&&Math.abs(m.color.b-expected)<1e-6)
			}
			if(Math.abs(m.color.r-.76*tint)<1e-6){
				assert(Math.abs(m.color.g-m.color.r)<1e-6)
				assert(Math.abs(m.color.b-m.color.r)<1e-6)
				plating.add(m.name)
			}
		})
		assert.equal(plating.size,16)
	}
	if(i===CHIMERA){
		const a={type:i,x:0,z:0,angle:0},b={type:i,x:9,z:0,angle:0}
		assert(!contact(shipOutline(a),shipOutline(b)),'Side-by-side hulls should clear')
		b.angle=Math.PI/2
		assert(contact(shipOutline(a),shipOutline(b)),'Rotating the bow into a hull should collide')
		const shot={x:0,z:20}
		assert(!hullImpact(shot,a,10))
		const impact=hullImpact(shot,a,11)
		assert(impact&&impact.z>9&&impact.z<9.4)
		// Reversed faces on a two-sided material turn the authored normals inward.
		let sections=0
		ship.traverse(mesh=>{
			if(mesh.isMesh&&mesh.material.transparent)assert.equal(mesh.material.color.getHex(),0xffffff)
			if(!mesh.isMesh||!mesh.material.normalMap)return
			const {color,emissiveMap,emissiveIntensity}=mesh.material
			const tint=Math.pow(1-fleetSettings[CHIMERA][1]/100,2.2)
			assert(color.r>.07*tint&&color.r<color.g&&color.g<color.b&&color.b<.2*tint,'Chimera plating')
			assert(emissiveMap&&emissiveIntensity===1.55,'Chimera running lights')
			const {attributes:{position,normal},index}=mesh.geometry
			const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),n=new T.Vector3()
			let area=0,reversed=0
			for(let j=0;j<index.count;j+=3){
				a.fromBufferAttribute(position,index.getX(j))
				b.fromBufferAttribute(position,index.getX(j+1)).sub(a)
				c.fromBufferAttribute(position,index.getX(j+2)).sub(a)
				n.fromBufferAttribute(normal,index.getX(j))
				const weight=b.cross(c).length()
				area+=weight
				if(b.dot(n)<0)reversed+=weight
			}
			assert(reversed<area*.01,'Inverted hull section '+mesh.parent.name)
			sections++
		})
		assert.equal(sections,11)
		const baseline=16.5*(440/686)**.63
		assert(Math.abs(framingSize(i)-baseline)<1e-8)
		assert(Math.abs(displaySize(i)-1.5*baseline)<1e-8)
		const flight=makeShip(i,displaySize(i))
		addShield(flight,i)
		assert(Math.abs(flight.userData.shield.scale.z-displaySize(i)*.65)<1e-6)
		assert(flight.userData.warpExtents[2]>displaySize(i))
		removeShip(flight)
		const panels=[]
		ship.traverse(o=>{if(/^Mset0(06|11|14|17|20)_/.test(o.name))panels.push(o)})
		assert.equal(panels.length,5)
		for(const part of panels)assert(Math.abs(part.quaternion.x+Math.SQRT1_2)<1e-5)
		const engine=o=>o.getObjectByName('Mset050_22').position.y
		const bow=o=>o.getObjectByName('Mset020_18').position.z
		const preview=makeShip(i),rest=engine(preview),nose=bow(preview)
		const sample=(o,t)=>{setChimeraWarp(o,t);return [engine(o),bow(o)]}
		const {deployBy,depart,arrive,closeAt,end}=jumpTiming(i)
		assert(Math.abs(depart-deployBy-1)<1e-9&&Math.abs(closeAt-arrive-1)<1e-9)
		assert(Math.abs(arrive-depart-4.35)<1e-9)
		const mid=sample(ship,.4),full=sample(ship,deployBy)
		assert(full[0]<mid[0]&&mid[0]<rest&&full[1]>nose)
		for(let f=0;f<60;f++){
			const t=deployBy+f/60
			assert.deepEqual(sample(ship,t),full)
			assert.deepEqual(warpProfile(t-depart),{tunnel:0,stretch:1,flash:0})
		}
		assert.deepEqual(sample(ship,depart+2.5),full)
		assert.equal(engine(preview),rest)
		const arrival=makeShip(i)
		assert.deepEqual(sample(arrival,depart+2.51),full)
		assert.deepEqual(sample(arrival,depart+3.75),full)
		for(let f=0;f<60;f++){
			const t=arrive+f/60
			assert.deepEqual(sample(arrival,t),full)
			assert.deepEqual(warpProfile(t-depart),{tunnel:0,stretch:1,flash:0})
		}
		const closing=sample(arrival,closeAt+.54)
		assert(closing[0]>full[0]&&closing[0]<rest&&Math.abs(closing[1]-nose)<1e-5)
		sample(arrival,end)
		assert(Math.abs(engine(arrival)-rest)<1e-5&&Math.abs(bow(arrival)-nose)<1e-5)
		assert.deepEqual(sample(arrival,0),[rest,nose])
		assert.deepEqual(sample(ship,0),[rest,nose])
		assert.equal(jumpTiming(OBERTH).end,4.35)
		removeShip(preview);removeShip(arrival)
		console.log('Chimera deployment, sector reload, retraction and independent preview passed.')
	}
	const box=new T.Box3().setFromObject(ship.children[0],true)
	const footprint=ship.userData.warpExtents||ship.userData.extents
	assert(Math.hypot(footprint[0],footprint[2])*.5*displaySize(i)/size<=hullRadius(i),name)
	assert(Math.abs(box.getSize(new T.Vector3())[vertical(i)?'y':'z']-size)<.0001,name)
	assert(box.getCenter(new T.Vector3()).length()<.0001,name)
	let mapped=0
	ship.traverse(o=>{if(o.isMesh&&o.material.map)mapped++})
	assert(mapped,name+' missing diffuse texture')
	if(yard.includes(i)){
		const flight=makeShip(i,displaySize(i))
		checkBubble(flight)
		removeShip(flight)
	}
	const raster=[]
	const camera=new T.OrthographicCamera(-1,1,1,-1,.01,10)
	camera.position.set(1.1,3.2,1.7);camera.lookAt(0,0,0);camera.updateMatrixWorld()
	const transform=camera.projectionMatrix.clone().multiply(camera.matrixWorldInverse)
	transform.multiply(new T.Matrix4().makeScale(...Array(3).fill(1.68/Math.max(...ship.userData.extents))))
	const setting=fleetSettings[i]
	const hasFinish=!!(setting&&(setting[2]||setting[3]||setting[4]))
	ship.traverseVisible(o=>{
		if(!o.isMesh)return
		if(hasFinish&&!o.material.transparent&&o.material.isMeshStandardMaterial){
			const shader={fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}}
			o.material.onBeforeCompile(shader)
			assert(shader.fragmentShader.includes('baseFinish'))
			assert.deepEqual(shader.uniforms.baseFinish.value.toArray(),[setting[2]/100,setting[3]/100,setting[4]/100])
		}else{
			assert.equal(o.material.onBeforeCompile,T.Material.prototype.onBeforeCompile)
		}
		assert(o.material.visible&&o.geometry.attributes.normal)
		if(!process.env.MERIDIAN_DRAW_TEST)return
		const m=transform.clone().multiply(o.matrixWorld)
		const v=o.geometry.attributes.position
		const positions=new Float32Array(v.count*3)
		const point=new T.Vector3()
		for(let j=0;j<v.count;j++)point.fromBufferAttribute(v,j).applyMatrix4(m).toArray(positions,3*j)
		const index=o.geometry.index?.array
		const packed=new Float32Array((index?.length||v.count)*3)
		for(let j=0;j<packed.length;j+=3){
			const a=index?index[j/3]*3:j
			packed[j]=positions[a];packed[j+1]=positions[a+1];packed[j+2]=positions[a+2]
		}
		raster.push(Buffer.from(packed.buffer))
	})
	if(raster.length)writeFileSync(process.env.MERIDIAN_DRAW_TEST+'/'+i+'.bin',Buffer.concat(raster))
	addShield(ship,i)
	assert(ship.userData.shield.scale.toArray().every(n=>n>0))
	removeShip(ship);unloadOthers([])
}
console.log(assets.size,'GLBs loaded and centered. Embedded textures:',textures)
const {Simulation,systems,newRun,MAP_RADIUS,ARRIVAL_EDGE}=await import('src/simulation.js')
const {defaultShipStats,effectivePower,powerFactors,shiftPower}=await import('src/combat-stats.js')
// Verify power shifting, drain order (Shields -> Weapons -> Engines), weapon scaling, and disruptors.
{
	const alloc={s:2,w:2,e:2}
	assert.deepEqual(effectivePower(alloc,0),{s:2,w:2,e:2,lost:0})
	assert.deepEqual(effectivePower(alloc,2),{s:0,w:2,e:2,lost:2})
	assert.deepEqual(effectivePower(alloc,3),{s:0,w:1,e:2,lost:3})
	assert.deepEqual(effectivePower(alloc,5),{s:0,w:0,e:1,lost:5})
	const fullW=powerFactors({s:2,w:3,e:3}),lowW=powerFactors({s:0,w:1,e:1})
	assert(lowW.weaponDamage<fullW.weaponDamage&&lowW.weaponReload<fullW.weaponReload&&lowW.weaponRange<fullW.weaponRange)
	assert(lowW.engineSpeed<fullW.engineSpeed&&lowW.engineTurn<fullW.engineTurn)
	const shifted=shiftPower({s:2,w:2,e:2},'w',6)
	assert.equal(shifted.w,3);assert.equal(shifted.s+shifted.w+shifted.e,6)
	const fed=defaultShipStats(0),bop=defaultShipStats(5),defiant=defaultShipStats(31)
	assert(fed.phasers.shieldDmg>fed.phasers.hullDmg,'Phasers stronger vs shields')
	assert(fed.torpedoes.hullDmg>fed.torpedoes.shieldDmg,'Torpedoes stronger vs hull')
	assert(bop.disruptors.on&&bop.disruptors.shieldDmg===bop.disruptors.hullDmg,'Disruptors even vs shields and hull')
	assert(defiant.disruptors.on,'Defiant has disruptors')
	const dg=new Simulation({...newRun(),ship:31,owned:[2,31]})
	dg.player.angle=0
	for(let i=0;i<2;i++)dg.step(1/60,{disruptor:true})
	assert(dg.shots.some(s=>s.kind==='disruptor'&&s.angle===0),'Disruptor fires forward')
	dg.player.lostPower=2;dg.player.powerDelay=0
	for(let i=0;i<180;i++)dg.step(1/60,{})
	assert(dg.player.lostPower<2,'Power bars recover slowly when not taking hits')
}
console.log('Passed power shifting, hit-drain order, weapon/engine scaling, and forward disruptors.')
const {panels}=await import('src/menus.js')

const {route}=await import('src/galaxy.js')
console.log('Projected bow clearance checks:',warpChecks)
const {belt}=await import('src/space.js')
const {field,batches,clearOrbit}=belt(new T.Scene())
for(const mesh of field.children){
	mesh.geometry.computeBoundingSphere()
	for(let i=0;i<mesh.count;i++){
		const m=new T.Matrix4()
		mesh.getMatrixAt(i,m)
		const sphere=mesh.geometry.boundingSphere.clone().applyMatrix4(m)
		assert(sphere.center.y+sphere.radius<0)
	}
}
for(const a of systems)for(const b of systems){
	if(a===b)continue
	const {x,y,angle}=route(a.id,b.id)
	const vx=Math.sin(angle),vy=-Math.cos(angle)*.8102
	assert(Math.abs(vx*y-vy*x)<.0001&&vx*x+vy*y>0)
}
assert(warpProfile(.83).stretch<1&&warpProfile(1.14).stretch>3&&warpProfile(3.75).stretch>3&&warpProfile(3.99).stretch<1)
const step=(sim,input={},n=1)=>{for(let i=0;i<n;i++)sim.step(1/60,input)}
function approach(sim,t){
	sim.approach(t)
	for(let i=0;i<4000&&sim.auto;i++)sim.step(1/60,{})
	assert(!sim.auto,'Could not approach '+t.name)
}
let checked=0,fades=0
const initialMatrices=batches.map(b=>b.mesh.instanceMatrix.array.slice())
for(const system of systems){
	const game=new Simulation(newRun())
	game.enter(system.id)
	for(const t of game.contacts)if(t.type!=null)assert(classes[t.type])
	assert(game.bodies[0].radius>displaySize(CUBE))
	for(const [x,z] of [[0,0],[200,200],[-250,0],[-200,-150],[0,325]]){
		cam.position.set(x,81,z+58.6)
		clearOrbit(game,cam)
		batches.forEach(({mesh,belts},k)=>{
			assert.deepEqual(mesh.instanceMatrix.array,initialMatrices[k])
			belts.forEach((r,i)=>{
				assert(Math.abs((mesh.geometry.attributes.uv.getX(i)-.25)*2-r.factor)<1e-6)
				if(r.factor>0&&r.factor<1)fades++
			})
		})
		for(const {belts} of batches)for(const r of belts)if(r.factor>0){
			const ray=new T.Vector3().subVectors(r,cam.position).normalize()
			for(const body of game.bodies){
				assert(Math.hypot(r.x-body.x,r.z-body.z)>body.radius+r.size*2)
				const toWorld=new T.Vector3().subVectors(body,cam.position)
				const along=toWorld.dot(ray)
				if(along>0)assert(toWorld.addScaledVector(ray,-along).length()>body.radius)
				checked++
			}
		}
	}
	assert(!panels('campaign',game,0).includes('undefined'))
}
assert(fades>0)
console.log('Asteroid orbit and sightline checks:',checked,'Fixed-scale fades:',fades)
let arrivals=0
for(const id of yard)for(const system of systems)for(let k=0;k<8;k++){
	const g=new Simulation(newRun()),heading=k*Math.PI/4
	g.save.ship=id
	g.enter(system.id,true,heading)
	// Revisit after a patrol has occupied the old entry point.
	const entryX=-Math.sin(heading)*ARRIVAL_EDGE,entryZ=-Math.cos(heading)*ARRIVAL_EDGE
	if(k%2){
		Object.assign(g.allies[0],{x:entryX,z:entryZ})
		g.enter((system.id+1)%systems.length)
		g.enter(system.id,true,heading)
		assert.equal(g.allies[0].x,entryX)
		assert.equal(g.allies[0].z,entryZ)
	}
	const p=g.player
	assert(g.engaged&&p.angle===heading&&Math.hypot(p.x,p.z)<MAP_RADIUS)
	assert(Math.hypot(p.x-entryX,p.z-entryZ)<=250,'Warp entry should be on inbound edge')
	assert.equal(g.save.vitals.x,p.x)
	assert.equal(g.save.vitals.z,p.z)
	for(const a of [...(g.port?[g.port]:[]),...g.allies,...g.enemies]){
		const dx=a.x-p.x,dz=a.z-p.z
		const along=Math.abs(dx*Math.sin(heading)+dz*Math.cos(heading))
		const cross=Math.abs(dx*Math.cos(heading)-dz*Math.sin(heading))
		const radius=a===g.port?stationSize(a.type)/2:hullRadius(a.type)
		const reach=displaySize(id)*warpProfile(3.75).stretch*(id===CHIMERA ? .54 : .5)
		assert(Math.hypot(Math.max(0,along-reach),Math.max(0,cross-hullRadius(id)*.7))>radius+3)
	}
	const mover=g.allies[0],start=[mover.x,mover.z]
	step(g,{},10)
	assert(g.time>0)
	assert.notDeepEqual([mover.x,mover.z],start)
	arrivals++
}
console.log('Clear warp arrivals with automatic traffic:',arrivals)
const sim=new Simulation(newRun())
assert.equal(sim.save.ship,OBERTH)
assert.deepEqual(sim.save.owned,[OBERTH])
for(const id of [22,24,25,26,30,34,38]){
	const old=newRun()
	old.ship=id;old.owned=[id,8]
	old.fleet[2]=[{type:id,serial:2,hp:39,hostile:true}]
	const g=new Simulation(old)
	assert.equal(g.save.ship,id)
	assert.equal(old.fleet[2][0].type,id)
	assert(old.fleet[2][0].hostile&&old.fleet[2][0].hp===39)
	assert(panels('yard',g,1).includes('preview-'+id+'"'))
}
for(const [removed,target] of [[9,40],[20,19],[36,33],[39,8]]){
	const old=newRun()
	old.ship=removed;old.owned=[removed]
	old.fleet[2]=[{type:removed,serial:2,hp:39,hostile:true}]
	const g=new Simulation(old)
	assert.equal(g.save.ship,target)
	assert(g.save.owned.includes(target)&&!g.save.owned.includes(removed))
	assert.equal(old.fleet[2][0].type,target)
	assert(!panels('yard',g,1).includes('preview-'+removed+'"'))
}
for(const id of yard){
	const g=new Simulation(newRun())
	g.save.ship=id
	step(g,{gas:1,turn:1},4)
	assert(Number.isFinite(g.player.x+g.player.angle))
	assert(panels('yard',g,1).includes('fly-'+id))
}
for(const [sector,id] of Object.entries(stations)){
	const g=new Simulation(newRun())
	g.enter(+sector)
	assert.equal(g.port.type,id)
	pacify(g);approach(g,g.port);assert(g.dock())
}
for(const m of ['chart','ship','credits','pause','dock','lost','log','jobs','contacts'])assert.ok(panels(m,sim,1).length>100)
const waitingPatrol=sim.allies[0].z
step(sim,{},600)
assert.notEqual(sim.allies[0].z,waitingPatrol)
assert.equal(sim.player.shield,100)
assert.equal(sim.time,0)
sim.cycle();assert.equal(sim.target,sim.enemies[1])
sim.cycle();assert.equal(sim.target,sim.allies[0])
while(sim.enemies.length&&Math.hypot(sim.player.x-sim.enemies[0].x,sim.player.z-sim.enemies[0].z)>70){
	sim.select(sim.enemies[0])
	approach(sim,sim.enemies[0])
}
sim.select(sim.enemies[0]||sim.allies[0])
step(sim,{torp:true})
assert.equal(sim.player.ammo,11)
while(sim.enemies.length){
	sim.select(sim.enemies[0])
	approach(sim,sim.enemies[0])
	step(sim,{fire:true},500)
}
assert.equal(sim.enemies.length,0)
assert.equal(sim.save.voyage.records[0].step,1)
const item=sim.drops[0]
sim.player.x=item.x+30;sim.player.z=item.z
step(sim)
assert(item.tractor)
step(sim,{},150)
assert(!sim.drops.includes(item))
assert(sim.save.parts)
const friend=sim.allies[0]
sim.player.x=friend.x;sim.player.z=friend.z+25
sim.select(friend);sim.hail()
assert(sim.result.length>20)
step(sim,{fire:true})
assert(friend.hostile&&sim.enemies.includes(friend)&&sim.save.rep[friend.faction]<0)
sim.store()
const restored=new Simulation(JSON.parse(JSON.stringify(sim.save)))
assert(restored.enemies.some(t=>t.traitor))
const hp=restored.player.hp
restored.damage(restored.player,20,restored.target)
assert.equal(restored.player.hp,hp)
restored.save.lowered=true
restored.damage(restored.player,20,restored.target)
assert.equal(restored.player.hp,hp-20)
restored.damage(restored.player,200,restored.target)
assert.equal(restored.player.hp,0)
function pacify(g){
	for(const t of [...g.enemies]){
		g.select(t)
		if(t.type===7||t.type===CUBE||g.save.reputation<g.truceAt)g.damage(t,1000,g.player)
		else g.parley()
	}
	assert.equal(g.enemies.length,0)
}
// Full playthroughs and endings run in tools/check-campaign.mjs.
const {clearance,canCommand,canTransfer,portsFor,soldAt,assignmentAt}=await import('src/progression.js')
const {track}=await import('src/operations.js')
const recruit=new Simulation(newRun())
assert.deepEqual(yard.filter(i=>canCommand(recruit.save,i)),[OBERTH])
for(const i of yard){
	assert(Number.isFinite(clearance[i]))
	assert(portsFor(i).length>=1,'Every shipyard hull must be sold at least at one port: '+i)
}
assert(clearance[28]===1000&&clearance[4]===2000&&clearance[27]===3000)
assert(clearance[26]>clearance[1]&&clearance[26]<clearance[25],'Miranda mixed with Constitution')
assert(clearance[38]>clearance[3],'Essex above Constitution tier')
assert(soldAt(0,31)&&!soldAt(4,31),'Defiant available at DS9, not Sol')
recruit.accept(2);assert.equal(recruit.save.job,null)
track(recruit,2);assert.equal(recruit.save.voyage.active,0)
recruit.player.ammo=2;recruit.player.reload=1
assert(!recruit.dock());assert.equal(recruit.player.ammo,2)
approach(recruit,recruit.port);assert(recruit.dock())
assert.equal(recruit.save.vitals.ammo,12);assert.equal(recruit.player.reload,0)
recruit.stationService('grid');assert.equal(recruit.save.grid,0)
recruit.award(24000,'Test')
assert(canCommand(recruit.save,1))
assert(!canTransfer(recruit.save,1),'Constitution not stocked at Bajor')
track(recruit,-1);assert.equal(recruit.save.voyage.active,-1)
recruit.stationService('grid');assert.equal(recruit.save.grid,1)
assert.equal(recruit.save.reputation,6000)
const veteran=new Simulation({...newRun(),xp:441,credits:200,owned:[21]})
assert.equal(veteran.save.reputation,441)
assert(canCommand(veteran.save,21))
assert(!('credits' in veteran.save))
for(const m of ['chart','ship','dock','yard','campaign','jobs','lost']){
	assert.doesNotMatch(panels(m,recruit,1),/\bCR\b|\bBuy\b|\bSell\b|\bPurchase\b|\bcredits\b/i)
}
for(let type=0;type<4;type++){
	const g=new Simulation(newRun())
	g.save.reputation=assignmentAt[type]
	g.accept(type)
	if(g.save.sector!==g.save.job.id)g.enter(g.save.job.id)
	pacify(g)
	if(type===0){approach(g,g.port);g.dock()}
	if(type===1){approach(g,g.bodies[1]);g.away(0)}
	if(type===3){approach(g,g.drops.find(d=>d.kind==='pod'));step(g,{},160)}
	assert.equal(g.save.job,null,'Contract '+type)
}
const siege=new Simulation(newRun())
for(let i=1;i<=8;i++)siege.enter(i)
assert(siege.save.fallen.includes(0))
siege.enter(0)
assert(siege.offline)
pacify(siege)
assert(!siege.offline)
console.log('Passed warp vectors, asteroid bounds, shields, friendly betrayal, save reload, contracts, sieges and campaign start.')

// Run the packed entry point with a no-op drawing surface. The renderer is
// the only substituted Three class. Scene graph, matrices, loader and HUD run.
for(let i=0;i<systems.length;i++){
	const run=new Simulation(newRun())
	run.enter(i)
	const first=run.allies[0]
	run.select(first);run.hail()
	assert(run.result.length>30)
	assert(panels('request',run,i).includes(run.encounter[0]))
	run.resolve(i%2)
	const amount=run.save.reputation
	run.resolve(i%2)
	assert.equal(run.save.reputation,amount)
	assert.equal(run.encounter,null)
	for(const contact of run.contacts){
		run.select(contact)
		if(contact.kind==='world')assert(panels('away',run,i).includes(contact.name))
		if(!contact.kind){
			assert(classes[contact.type])
			for(let topic=0;topic<3;topic++){
				run.hail(topic)
				assert(!run.result.includes('undefined'))
			}
		}
	}
	for(const kind of ['contacts','log','ship','chart',...(run.port?['dock']:[]),'jobs']){
		assert(!panels(kind,run,i).includes('undefined'))
	}
	assert.equal(!!run.port,!!systems[i].port)
	run.player.x=11.3;run.store()
	const resumed=new Simulation(JSON.parse(JSON.stringify(run.save)))
	assert.equal(resumed.player.x,11.3)
	assert.equal(resumed.save.sector,i)
	assert.equal(resumed.save.contacts[i],i%2)
}
console.log('Checked 14 systems, local encounters, hails, landing sites, station panels and persistent position.')
const eventsByName={},elements=new Map(),frames=[]
const fakeCanvas=new Proxy({}, {get:(t,key)=>t[key]??(()=>({addColorStop(){}}))})
const element=selector=>{
	if(!elements.has(selector)){
		const el={selector,style:{setProperty(){}},classList:{toggle(){}},clientWidth:190,clientHeight:190,
			getContext:()=>fakeCanvas,addEventListener(){},appendChild(){},remove(){},setAttribute(){},scrollIntoView(){},textContent:'',innerHTML:''}
		elements.set(selector,el)
	}
	return elements.get(selector)
}
const listener=(name,fn)=>{eventsByName[name]=fn}
const store=new Map([['meridian.exchange.slot.0',JSON.stringify({...newRun(),reputation:15000})],['meridian.echo.v2',JSON.stringify({xp:3})]])
Object.defineProperty(globalThis,'localStorage',{value:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,String(v)),removeItem:k=>store.delete(k)}})
Object.assign(globalThis,{window:globalThis,innerWidth:1440,innerHeight:900,devicePixelRatio:1,addEventListener:listener,requestAnimationFrame:fn=>frames.push(fn)})
Object.assign(document,{createElement:tag=>element('new-'+tag),querySelector:element,addEventListener:listener})
let draws=0
globalThis.DummyRenderer=class {
	setPixelRatio(){} setSize(){} setRenderTarget(){}
	render(scene,camera){scene.updateMatrixWorld();draws++}
}
const main=Buffer.from(imports['src/main.js'].split(',')[1],'base64').toString()
imports['src/main.js']='data:text/javascript;base64,'+Buffer.from(main.replaceAll('new T.WebGLRenderer','new globalThis.DummyRenderer')).toString('base64')
await import('src/main.js')
for(let i=0;i<500&&!frames.length;i++)await new Promise(r=>setTimeout(r,20))
assert.ok(frames.length,element('#loading').textContent)
let tick=0
const advance=n=>{for(let i=0;i<n;i++)frames.shift()(tick+=1000/60)}
const press=code=>eventsByName.keydown({code,preventDefault(){}})
const release=code=>eventsByName.keyup({code})
const click=action=>eventsByName.click({target:{closest:()=>({dataset:{action}})}})
advance(2)
assert.equal(element('#menu').hidden,false)
assert.match(element('#menu').innerHTML,/MERIDIAN/)
assert.match(element('#menu').innerHTML,/Continue · Slot 1/)
assert.match(element('#menu').innerHTML,/New Game/)
assert.match(element('#menu').innerHTML,/Slot 1/)
assert.match(element('#menu').innerHTML,/Slot 2/)
assert.match(element('#menu').innerHTML,/Slot 3/)
click('continue')
advance(2)
assert.equal(element('#menu').hidden,true)
assert.equal(element('#location').textContent,'Bajor')
assert.equal(element('#repCount').textContent,'15000')
press('Escape')
assert.match(element('#menu').innerHTML,/Save \/ Load/)
assert.match(element('#menu').innerHTML,/Main menu/)
click('slots')
assert.match(element('#menu').innerHTML,/Save & Load/)
click('saveslot-1')
assert(store.has('meridian.exchange.slot.1'))
click('newslot-2')
for(let i=0;i<250&&!element('#loader').hidden;i++)await new Promise(r=>setTimeout(r,15))
assert.equal(element('#menu').hidden,false)
assert.match(element('#menu').innerHTML,/The last shuttle/)
assert.match(element('#menu').innerHTML,/Oberth-class/)
assert.match(element('#menu').innerHTML,/Begin watch/)
assert.equal(JSON.parse(store.get('meridian.exchange.slot.2')).ship,OBERTH)
click('close')
assert.equal(element('#menu').hidden,true)
assert(store.has('meridian.exchange.slot.2'))
press('Escape');click('title')
assert.match(element('#menu').innerHTML,/Slot 3/)
click('delslot-2');click('delslot-2')
assert(!store.has('meridian.exchange.slot.2'))
click('loadslot-0')
for(let i=0;i<250&&!element('#loader').hidden;i++)await new Promise(r=>setTimeout(r,15))
assert.equal(element('#menu').hidden,true)
advance(2)
press('KeyI')
assert.match(element('#menu').innerHTML,/Specialties/)
press('Escape')
press('KeyM')
assert.match(element('#menu').innerHTML,/Stellar cartography/)
assert.match(element('#menu').innerHTML,/Planet:/)
assert.match(element('#menu').innerHTML,/Moon:/)
click('sector-6');click('warp');advance(155)
for(let i=0;i<500&&element('#jump').hidden!==true;i++){
	await new Promise(r=>setTimeout(r,10))
	advance(10)
}
assert.equal(element('#location').textContent,'Andoria')
assert.equal(element('#flight').hidden,false)
for(let attempt=0;attempt<4;attempt++){
	for(let tries=0;tries<10&&element('#team').textContent!=='Hostile'&&element('#team').textContent!=='Friendly';tries++){press('Tab');advance(1)}
	press('KeyG');advance(1)
	for(let i=0;i<3500&&element('#track').textContent==='Cancel';i++)advance(1)
	if(!element('#distance').textContent.includes('KM')||parseFloat(element('#distance').textContent)<1.5)break
}
press('KeyQ');release('KeyQ')
advance(2)
assert.equal(element('#ammo').textContent,'11')
const pointer={button:0,pointerId:1,target:{id:'world',closest:()=>null}}
eventsByName.pointerdown(pointer);eventsByName.pointerup(pointer)
advance(2)
assert.notEqual(element('#laser i').style.width,'100%')
press('Space');advance(820);release('Space')
press('KeyF')
for(let i=0;i<3500&&element('#dock').hidden!==false;i++)advance(1)
assert.equal(element('#dock').hidden,false)
press('KeyF')
assert.match(element('#menu').innerHTML,/12 \/ 12 · Restocked/)
click('repair')
click('yard')
assert.match(element('#menu').innerHTML,/yard-rep/)
assert.match(element('#menu').innerHTML,/REP<\/strong>/)
for(const label of ['Miranda','Protostar','Dedication','Essex'])assert(element('#menu').innerHTML.includes(label))
for(const label of ['Thunderchild','Intrepid type','Excelsior II','Heracles'])assert(!element('#menu').innerHTML.includes(label))
assert.match(element('#menu').innerHTML,/Oberth/)
async function inspect(id){
	element('.transfer button').disabled=true
	click('preview-'+id)
	assert(element('#inspection').innerHTML.includes(classes[id][0]))
	for(let i=0;i<450&&element('.transfer button').disabled;i++)await new Promise(r=>setTimeout(r,12))
	assert.equal(element('.transfer button').disabled,false)
	advance(2)
}
click('preview-18');click('preview-21');click('preview-40')
await inspect(8)
click('spin')
assert.match(element('[data-action="spin"]').textContent,/Resume/)
click('fly-1')
assert.equal(element('#loader').hidden,true)
assert.match(element('#inspection').innerHTML,/Akira/)
click('fly-8')
for(let i=0;i<250&&!element('#loader').hidden;i++)await new Promise(r=>setTimeout(r,15))
click('close')
advance(2)
press('KeyI')
assert.match(element('#menu').innerHTML,/Akira class/)
press('Escape')
click('contacts');click('comm-0')
assert.match(element('#menu').innerHTML,/Captain/)
click('close')
click('log');click('jobs');click('job-0')
assert.match(element('#menu').innerHTML,/Medical run/)
console.log('Passed offline entry, overlay, warp, fire, autopilot, dock, resupply, Akira transfer and hail.',draws,'mock draws.')

// Stream a large yard asset into a previously visited system and check
// that the old ship, station, and their textures can be released.
click('close')
async function warpTo(i){
	press('KeyM')
	click('sector-'+i);click('warp')
	advance(155)
	for(let n=0;n<500&&!element('#jump').hidden;n++){
		await new Promise(r=>setTimeout(r,10))
		advance(10)
	}
	assert.equal(element('#location').textContent,systems[i].name)
	assert.equal(element('#jump').hidden,true)
}
await warpTo(4)
press('KeyF')
for(let i=0;i<3500&&element('#dock').hidden!==false;i++)advance(1)
press('KeyF')
assert.match(element('#menu').innerHTML,/Earth Spacedock/)
click('yard')
assert.match(element('#menu').innerHTML,/yard-rep/)
assert.match(element('#menu').innerHTML,/REP<\/strong>/)
assert.match(element('#menu').innerHTML,/25 total/)
await inspect(OBERTH)
click('fly-'+OBERTH)
for(let i=0;i<250&&!element('#loader').hidden;i++)await new Promise(r=>setTimeout(r,15))
click('close');advance(5)
for(const i of [6,3,8,13]){
	await warpTo(i)
	click('contacts')
	assert.match(element('#menu').innerHTML,new RegExp(['Shran Terminal','Borg cube','Species 8472 bioship','Dominion battleship'][[6,3,8,13].indexOf(i)]))
	click('close')
}
const legacy=newRun()
legacy.fleet[0]=[{type:8,name:'Veteran',serial:1,hp:17}]
const migrated=new Simulation(legacy)
assert.equal(migrated.allies[0].hp,17)
assert.equal(migrated.allies[1].type,14)
migrated.store()
assert.equal(new Simulation(legacy).allies.length,2)
// Verify stationless frontier systems, low-level traffic dominance, and allies engaging enemies.
assert(systems.filter(s=>!s.port).length>=5,'Some systems should have no station or drydock')
{
	const fight=new Simulation(newRun())
	const enemy=fight.enemies[0],ally=fight.allies.find(a=>defaultShipStats(a.type).phasers.on||defaultShipStats(a.type).disruptors.on)
	assert(ally&&enemy)
	ally.x=enemy.x+30;ally.z=enemy.z;ally.cool=0
	const before=enemy.hp+enemy.shield
	fight.engaged=true
	for(let k=0;k<60;k++)fight.step(1/60,{})
	assert(enemy.hp+enemy.shield<before,'Local allies should fight enemies without needing manual support')
}
console.log('Passed station streaming, restored commands, return visits, three new threats, stationless systems, ally combat and old save migration.')

click('log');click('campaign')
assert.match(element('#menu').innerHTML,/The last shuttle/)
assert.doesNotMatch(element('#menu').innerHTML,/Captain requests|Fleet operations/)
click('pausepath')
assert.match(element('#menu').innerHTML,/Resume campaign/)
click('path-0')
click('side')
assert.doesNotMatch(element('#menu').innerHTML,/The last shuttle/)
click('jobs')
assert.match(element('#menu').innerHTML,/Systems under attack/)
click('record')
assert.match(element('#menu').innerHTML,/The Kestrel Convoy/)
click('close');press('Escape')
assert.match(element('#menu').innerHTML,/Load sound clips/)
click('mute')
assert.match(element('#menu').innerHTML,/Enable audio/)
click('mute')
press('Escape')
const audio=await import('src/sound.js')
let starts=0
const param=()=>({setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){},setTargetAtTime(){}})
const activeLoops=new Set()
const audioNode=()=>({frequency:param(),Q:param(),gain:param(),threshold:param(),ratio:param(),connect(){},start(){starts++;if(this.loop)activeLoops.add(this)},stop(){activeLoops.delete(this)}})
window.AudioContext=class {
	currentTime=1;state='running';sampleRate=44100
	createOscillator=audioNode;createGain=audioNode;createBufferSource=audioNode;createBiquadFilter=audioNode;createDynamicsCompressor=audioNode
	createBuffer(){return {getChannelData:()=>new Float32Array(500)}}
	async decodeAudioData(){return {duration:.5,numberOfChannels:1,length:100,sampleRate:200,getChannelData:()=>new Float32Array(100).fill(.25)}}
}
audio.unlock()
for(const channel of audio.channels){
	const prev=starts;audio.sound(channel)
	assert(starts>prev,channel)
}
assert.equal(await audio.loadClips([{name:'tractor.wav',arrayBuffer:async()=>new ArrayBuffer(2)}]),1)
const {effects,channelFor}=await import('src/sound-files.js')
const files=Object.entries(effects).map(([key,path])=>{
	const name=path.split('/').pop()
	assert.equal(channelFor(name),key)
	assert.equal(channelFor(name.replace('.mp3',' (1).MP3')),key)
	return {name,arrayBuffer:async()=>new ArrayBuffer(10)}
})
assert.equal(await audio.loadClips([...files,{name:'unrelated.mp3'}]),16)
assert.match(audio.clipStatus(),/16 session only/)
await audio.resetClips()
assert.match(audio.clipStatus(),/^0 effects/)
const packedClips=new Map([...html.matchAll(/id="clip-([^"]+)">([^<]+)/g)].map(m=>[m[1],m[2]]))
for(const file of readdirSync('assets/audio').filter(f=>/\.(mp3|wav|ogg)$/i.test(f))){
	const key=channelFor(file)
	assert(key,file)
	assert(packedClips.get(key)===readFileSync('assets/audio/'+file).toString('base64'),file)
}
document.getElementById=id=>({textContent:packedClips.get(id.slice(5))})
await audio.resetClips()
assert.equal(audio.availableClips().length,packedClips.size)
press('Escape');click('sounds')
await audio.audioReady()
assert.match(element('#menu').innerHTML,/Sound preview/)
for(const key of audio.availableClips()){
	assert(element('#menu').innerHTML.includes('listen-'+key))
	const prev=starts
	click('listen-'+key)
	assert.equal(starts,prev+1,key)
}
click('stopSound');click('pause')
assert.match(element('#menu').innerHTML,/Load sound clips/)
const beforeEngine=starts
audio.engineSound('engine1');audio.engineSound('engine1');audio.engineSound(null)
assert.equal(starts,beforeEngine+1)
audio.flightAudio('engine1',true,true,'federation')
assert.equal(activeLoops.size,4)
const loopingStarts=starts
for(let n=0;n<240;n++)audio.flightAudio('engine1',true,true,'federation')
assert.equal(starts,loopingStarts)
audio.flightAudio('engine1',false,false,'federation')
assert.equal(activeLoops.size,2)
audio.flightAudio(null)
assert.equal(activeLoops.size,0)
console.log(packedClips.size,'bundled clips verified, previewed and tested for menu navigation.')
console.log('Campaign selection and pause, mute, Web Audio scheduling and optional clip loader passed with mocked audio.')
