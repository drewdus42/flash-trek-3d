import * as T from 'three'
import {lightScene,loadShips,makeShip,removeShip,shipIds,unloadOthers} from './fleet.js'
import {canTransfer} from './progression.js'
import {stock} from './progression.js'
import {yardDetails} from './menus.js'

const $=s=>document.querySelector(s)

// Reuse one transparent surface across all inspections. Only decode the most
// recent request if the player changes selections during a previous load.
export function showroom(createRenderer,getGame){
	const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,10)
	lightScene(scene)
	let renderer,canvas,model,selected,loading=false,bay,drag
	let yaw,tilt,spin,lastW,lastH
	const selector=id=>'[data-action="preview-'+id+'"]'
	function rotate(on){
		spin=on
		$('[data-action="spin"]').textContent=on?'Pause rotation':'Resume rotation'
	}
	function createSurface(){
		canvas=document.createElement('canvas')
		renderer=createRenderer(canvas)
		renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))
		canvas.addEventListener('pointerdown',e=>{
			if(!model||drag)return
			drag={id:e.pointerId,x:e.clientX,y:e.clientY}
			canvas.setPointerCapture(e.pointerId)
			rotate(false)
		})
		canvas.addEventListener('pointermove',e=>{
			if(!drag||e.pointerId!==drag.id)return
			yaw+=(e.clientX-drag.x)*.014
			tilt=T.MathUtils.clamp(tilt+(e.clientY-drag.y)*.012,-1.48,1.48)
			drag.x=e.clientX;drag.y=e.clientY
		})
		canvas.addEventListener('lostpointercapture',()=>{drag=null})
	}
	function clear(){
		if(model)removeShip(model)
		model=null;drag=null
		canvas?.remove()
		unloadOthers(shipIds(getGame()))
	}
	function close(){
		selected=null
		clear()
	}
	async function refresh(){
		if(loading)return
		loading=true
		try{
			while(selected!=null){
				const id=selected
				try{
					await loadShips([id])
					if(selected!==id){
						unloadOthers(shipIds(getGame()))
						continue
					}
					if(!renderer)createSurface()
					model=makeShip(id,undefined,renderer)
					model.scale.setScalar(1/model.userData.size)
					scene.add(model)
					bay.appendChild(canvas)
					draw(0)
					$('#model-status').hidden=true
					const s=getGame().save
					$('.transfer button').disabled=s.ship===id||!canTransfer(s,id)
				}catch(err){
					if(selected!==id)continue
					clear()
					$('#model-status').textContent='Preview unavailable. Select to retry.'
					console.error(err)
				}
				break
			}
		}finally{loading=false}
	}
	function inspect(id){
		if(!stock(getGame().save).includes(id))return
		const first=selected==null
		if(!first)$(selector(selected)).setAttribute('aria-pressed','false')
		clear()
		selected=id
		const button=$(selector(id))
		button.setAttribute('aria-pressed','true')
		if(first)button.scrollIntoView({block:'nearest'})
		$('#inspection').innerHTML=yardDetails(getGame().save,id)
		bay=$('#model-bay')
		yaw=1.02;tilt=.65
		rotate(true)
		refresh()
	}
	function draw(dt){
		if(!model)return
		const w=bay.clientWidth,h=bay.clientHeight
		if(!w||!h)return
		if(w!==lastW||h!==lastH){
			renderer.setSize(w,h,false)
			lastW=w;lastH=h
		}
		if(spin)yaw+=dt*.36
		model.rotation.y=yaw
		camera.position.set(0,3*Math.sin(tilt),3*Math.cos(tilt))
		camera.lookAt(0,0,0)
		const [width,height,length]=model.userData.extents
		const radius=Math.hypot(width,length)/(2*length)
		const aspect=w/h
		const half=1.13*Math.max(radius/aspect,radius*Math.abs(Math.sin(tilt))+height/(2*length)*Math.cos(tilt),.32)
		camera.top=half;camera.bottom=-half;camera.right=aspect*half;camera.left=-camera.right
		camera.updateProjectionMatrix()
		renderer.render(scene,camera)
	}
	return {inspect,draw,close,toggle:()=>rotate(!spin),ready:id=>!!model&&selected===id}
}
