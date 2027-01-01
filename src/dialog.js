// Reusable Star Trek viewscreen / comms dialog queue with branching choices.
import {cast} from './story.js'

export function createDialog({onAdvance,onChoice,onSkip,onEmpty}){
	let queue=[],active=null,choices=null,blocking=false,autoTimer=null,onDone=null

	function clearAuto(){if(autoTimer){clearTimeout(autoTimer);autoTimer=null}}

	function render(){
		const box=document.getElementById('dialogBox')
		if(!box)return
		if(!active){
			box.hidden=true
			box.classList.remove('blocking','toast','alert')
			return
		}
		const c=cast[active.who]||cast.chen
		box.hidden=false
		box.style.setProperty('--dlg-color',c.color||'#87e3ff')
		box.classList.toggle('blocking',blocking)
		box.classList.toggle('toast',!blocking)
		box.classList.toggle('alert',!!active.alert)
		const portrait=box.querySelector('#dlgPortrait')
		if(portrait)portrait.textContent=c.init||c.name.slice(0,2).toUpperCase()
		const meta=box.querySelector('#dlgMeta')
		if(meta)meta.textContent=(c.rank?c.rank+' ':'')+c.name+'  ·  '+c.vessel
		const title=box.querySelector('#dlgTitle')
		if(title){title.textContent=active.title||'';title.hidden=!active.title}
		const text=box.querySelector('#dlgText')
		if(text)text.textContent=active.text||''
		const actWrap=box.querySelector('#dlgActions')
		if(actWrap){
			if(choices&&choices.length){
				actWrap.innerHTML=choices.map((ch,i)=>
					`<button class="${i===0?'primary':''}" data-dlg-choice="${i}">${ch.label}${ch.sub?'<small>'+ch.sub+'</small>':''}</button>`
				).join('')
			}else if(blocking){
				const last=queue.length===0
				actWrap.innerHTML=`<button class="dlg-skip" data-dlg="skip">Skip</button><button class="primary" data-dlg="next">${last?'Continue':'Next ›'}</button>`
			}else{
				actWrap.innerHTML=''
			}
		}
	}

	function nextLine(){
		clearAuto()
		if(choices)return
		if(!queue.length){
			const cb=onDone
			active=null;onDone=null;blocking=false
			render()
			onEmpty?.()
			cb?.()
			return
		}
		active=queue.shift()
		render()
		onAdvance?.(active)
		if(!blocking){
			const ms=Math.max(4200,Math.min(8500,(active.text?.length||60)*52))
			autoTimer=setTimeout(nextLine,ms)
		}
	}

	function show(lines,opts={}){
		clearAuto()
		queue=lines.map(l=>typeof l==='object'?l:{who:l[0],text:l[1],title:l[2],alert:l[3]})
		blocking=opts.blocking??true
		choices=opts.choices||null
		onDone=opts.onDone||null
		active=queue.shift()||null
		render()
		if(active&&!blocking){
			const ms=Math.max(4500,Math.min(8500,(active.text?.length||60)*52))
			autoTimer=setTimeout(nextLine,ms)
		}
	}

	function showChoice(line,choiceList){
		show([line],{blocking:true,choices:choiceList})
	}

	function choose(idx){
		if(!choices||!choices[idx])return
		const picked=choices[idx]
		choices=null;active=null;blocking=false
		clearAuto()
		render()
		onChoice?.(idx,picked)
		picked.run?.()
	}

	function skip(){
		clearAuto()
		const cb=onDone
		queue=[];active=null;choices=null;blocking=false;onDone=null
		render()
		onSkip?.()
		cb?.()
	}

	function clear(){
		clearAuto()
		queue=[];active=null;choices=null;blocking=false;onDone=null
		render()
	}

	return {
		show,showChoice,next:nextLine,choose,skip,clear,
		get open(){return !!active},
		get blocking(){return !!(active&&blocking)},
		get hasChoices(){return !!(choices&&choices.length)}
	}
}
