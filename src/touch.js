// Pointer IDs are independent. Releasing the stick must never unlatch a weapon.
export const mobile=()=>document.documentElement?.classList.contains('touch')??false
export function setupTouch(){
	if(window.matchMedia?.('(pointer:coarse)').matches||navigator.maxTouchPoints>0)
		document.documentElement?.classList.add('touch')
}
export function bindHelm({pad,stick,held,allowed,unlock,aim,zoom,fire,torpedo}){
	const points=new Map(),buttons=new Map()
	const codes={boost:'ShiftLeft',reverse:'KeyS',brake:'KeyX',fire:'Space',torpedo:'KeyQ'}
	let pilot=null,spread=0,mouse=null
	function pressMouse(button){
		if(button===0){held.set('mouse0','Space');fire()}
		if(button===2){held.set('mouse2','KeyQ');torpedo()}
	}
	// Pointer events only send down/up for the first and last buttons.
	// Mouse events also report the intermediate transitions of a chord.
	window.addEventListener('mousedown',e=>{
		if(mouse==null||!allowed()||e.target.id!=='world'||(e.buttons&3)!==3)return
		pressMouse(e.button)
		if(!held.has('mouse0'))pressMouse(0)
	})
	window.addEventListener('mouseup',e=>held.delete('mouse'+e.button))
	const knob=pad.firstElementChild||document.querySelector('#stick div')
	function steer(e){
		const r=pad.getBoundingClientRect(),dx=e.clientX-r.left-r.width/2,dy=e.clientY-r.top-r.height/2
		const range=Math.min(r.width,r.height)*.31,d=Math.hypot(dx,dy)
		const amount=Math.min(1,d/range)
		stick.steer=amount<.12?null:Math.atan2(dx,dy/.81)
		stick.gas=Math.max(0,(amount-.12)/.88)
		const s=range*amount/Math.max(d,.01)
		knob.style.transform='translate('+dx*s+'px,'+dy*s+'px)'
	}
	function gap(){
		const [a,b]=points.values()
		return Math.hypot(a.x-b.x,a.y-b.y)
	}
	function release(e){
		const id=e.pointerId
		if(id===mouse){
			mouse=null;held.delete('mouse0');held.delete('mouse2')
		}
		if(id===pilot){
			pilot=null;stick.gas=0;stick.steer=null;knob.style.transform=''
		}
		const button=buttons.get(id)
		buttons.delete(id)
		if(button&&![...buttons.values()].includes(button))button.classList.remove('held')
		held.delete(id)
		const p=points.get(id)
		points.delete(id)
		if(points.size<2)spread=0
		if(p&&p.tap&&e.type==='pointerup'&&allowed()&&Math.hypot(e.clientX-p.startX,e.clientY-p.startY)<13)
			aim(e,false)
	}
	function reset(){
		pilot=mouse=null;stick.steer=null;stick.gas=0;knob.style.transform=''
		for(const b of buttons.values())b.classList.remove('held')
		points.clear();buttons.clear();held.clear();spread=0
	}
	document.addEventListener('pointerdown',e=>{
		unlock()
		if(e.pointerType==='touch')document.documentElement?.classList.add('touch')
		if(!allowed())return
		const id=e.pointerId,button=e.target.closest('[data-action]'),cmd=button?.dataset.action
		if(e.target.closest('#stick')){
			if(pilot!=null)return
			pilot=id;pad.setPointerCapture(id);steer(e);return
		}
		if(codes[cmd]){
			button.setPointerCapture(id)
			held.set(id,codes[cmd]);buttons.set(id,button);button.classList.add('held')
			if(cmd==='fire')fire()
			if(cmd==='torpedo')torpedo()
			return
		}
		if(e.target.id!=='world')return
		if(e.pointerType!=='touch'){
			if(e.button!==0&&e.button!==2)return
			mouse=id
			e.target.setPointerCapture?.(id)
			const hostile=aim(e,true)
			if(e.button===2||hostile)pressMouse(e.button)
			return
		}
		e.target.setPointerCapture(id)
		points.set(id,{x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,tap:true})
		if(points.size>=2){
			for(const p of points.values())p.tap=false
			spread=gap()
		}
	})
	window.addEventListener('pointermove',e=>{
		if(!allowed())return
		if(e.pointerId===pilot){steer(e);return}
		const p=points.get(e.pointerId)
		if(!p)return
		p.x=e.clientX;p.y=e.clientY
		if(Math.hypot(p.x-p.startX,p.y-p.startY)>12)p.tap=false
		if(points.size===2){
			const next=gap()
			if(spread>12&&next>12)zoom(next/spread)
			spread=next
		}
	})
	for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,release)
	return reset
}
