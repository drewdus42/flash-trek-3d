import {setupTouch,bindHelm,mobile} from './touch.js'
import {campaign,objective,missionTarget,onDialogDone,onInteract,retryCheckpoint} from './operations.js'
import {createDialog} from './dialog.js'
import {scripts} from './episodes.js'
import {showroom} from './showroom.js'
import * as T from 'three'
import {unlock,sound,loadClips,toggleAudio,clipStatus,resetClips,audioReady,previewClip,stopPreview,flightAudio} from './sound.js'
import {canTransfer,commission,stock} from './progression.js'
import {yard,stationSize,displaySize,CUBE} from './catalog.js'
import {loadShips,classes,shipIds,unloadOthers,jumpTiming} from './fleet.js'
import {Simulation,systems,clamp,newRun,wrap,dist} from './simulation.js'
import {route} from './galaxy.js'
import {buildView} from './view.js'
import {panels} from './menus.js'
import {readSlot,writeSlot,deleteSlot,getActiveSlot,setActiveSlot,firstEmptySlot,listSlots} from './saves.js'
const $=s=>document.querySelector(s)
let activeSlot=getActiveSlot(),loadedSlot=activeSlot
let save=readSlot(activeSlot)||newRun()
function persist(){
	if(loadedSlot<0||loadedSlot!==activeSlot)return
	if(!writeSlot(activeSlot,save))game.storageError=true
}
let notice,commTimer
function notify(msg){
	clearTimeout(notice)
	$('#notice').textContent=msg
	notice=setTimeout(()=>$('#notice').textContent='',3200)
}
function showComm(data){
	if(!data)return
	clearTimeout(commTimer)
	const el=$('#commBanner')
	el.setAttribute('data-action',data.channel?'channel-'+data.channel:'log')
	el.style.setProperty('--comm-color',data.color||'#87e3ff')
	$('#commMeta').textContent=data.rank+' '+data.name+'  ·  '+data.vessel
	$('#commTitle').textContent=data.title||''
	$('#commText').textContent=data.text||''
	el.hidden=false
	commTimer=setTimeout(()=>{el.hidden=true},8500)
}
let menu='',warp=0,course,destination,game,view,zoom=1,clock=0,last=0,bank=0
let confirmDelete=null,confirmNew=null,slotsFull=false,fromTitle=false
let autoFire=false
try{autoFire=localStorage.getItem('meridian.autofire')==='1'}catch{}
const dialog=createDialog({})
const preview=showroom(canvas=>new T.WebGLRenderer({canvas,antialias:true,alpha:true}),()=>game)
const keys=new Set(),stick={gas:0},touch=new Map()
let tapTorp=false,tapFire=false,tapDisruptor=false,resetHelm=()=>{}
let wheel=null
function renderPowerWheel(){
	if(!wheel||!game)return
	const alloc=game.powerAlloc,eff=game.effectivePower
	$('#pwTotal').textContent=String(game.shipStats.powerBars)
	for(const [k,id,node] of [['s','#pwS','#pwNodeS'],['w','#pwW','#pwNodeW'],['e','#pwE','#pwNodeE']]){
		let html=''
		for(let i=0;i<3;i++)html+='<em class="'+(i<eff[k]?'on':i<alloc[k]&&(k!=='s'||game.shields)?'lost':'')+'"></em>'
		$(id).innerHTML=html
		$(node).classList.toggle('active',wheel.dir===k)
	}
}
function closeWheel(){
	if(!wheel)return
	wheel=null
	$('#powerWheel').hidden=true
}
function resetControls(){closeWheel();resetHelm();keys.clear();touch.clear();tapTorp=tapFire=tapDisruptor=false;stick.gas=0;stick.steer=null;$('#stick div').style.transform=''}
function panel(name='',keepConfirm=false){
	if(menu==='sounds')stopPreview()
	if(menu==='yard')preview.close()
	if(!keepConfirm){confirmDelete=null;confirmNew=null;slotsFull=false}
	menu=name;resetControls()
	$('#flight').hidden=!!menu||!!warp
	$('#menu').hidden=!name
	$('#menu').classList.toggle('docking',name==='dock')
	$('#notice').textContent=''
	if(name||warp)$('#commBanner').hidden=true
	if(name==='title')dialog.clear()
	if(name)$('#menu').innerHTML=panels(name,game,destination,{activeSlot,confirmDelete,confirmNew,slotsFull,fromTitle,autoFire})
	if(name==='settings')audioReady().then(()=>{
		if(menu==='settings'&&!$('#clip-count').dataset?.confirm)$('#clip-count').textContent=clipStatus()
	})
	if(name==='chart'&&mobile())$('.chart-select')?.addEventListener('change',e=>action('sector-'+e.target.value))
	if(name==='yard')preview.inspect(save.ship)
}
async function activateSlot(slotIndex,fresh=false){
	transferring=true
	const nextSave=fresh?newRun():(readSlot(slotIndex)||newRun())
	activeSlot=slotIndex
	loadedSlot=slotIndex
	save=nextSave
	setActiveSlot(activeSlot)
	game=new Simulation(save,event)
	if(fresh)game.store()
	$('#loading').textContent='Loading '+game.system.name
	$('#loader').hidden=false
	try{
		const ids=shipIds(game)
		await loadShips(ids,(_,name)=>{$('#loading').textContent='Loading '+name})
		view.reset()
		unloadOthers(ids)
		zoom=1;bank=0;warp=0;clock=0;checkpoint=0
		firstLaunch=fresh||!save.vitals
		fromTitle=false
		panel('')
		if(fresh)sound('spawn')
	}catch(error){
		console.error(error)
		panel('title');notify('Could not load save slot.')
	}finally{
		transferring=false
		$('#loader').hidden=true
	}
}
function interact(){
	const t=game.target
	if(!t)return
	if(onInteract(game,t))return
	if(!t.kind){game.hail();sound('hail');return panel('hail')}
	if(t.kind==='mine'){
		if(dist(t,game.player)>28)return game.approach(t)
		if(game.shipStats.phasers.on)tapFire=true
		else if(game.shipStats.torpedoes.on&&game.player.ammo)tapTorp=true
		else tapDisruptor=true
		return
	}
	if(t.field==='hunt')return
	if(t.kind==='beacon'&&t.field!=='strike'&&dist(t,game.player)<=20){
		game.beginScan(t);return
	}
	if(t.kind==='station'&&game.nearDock)return action('dock')
	if(t.kind==='world'&&dist(t,game.player)<=t.radius+20){
		game.auto=null;game.player.vx=game.player.vz=0
		game.result='';return panel('away')
	}
	game.approach()
}
let transferring=false
async function stationAction(key,id){
	const s=save
	if(menu==='dock'){
		game.stationService(key)
		return panel('dock')
	}
	if(key.startsWith('fly-')){
		if(menu!=='yard'||!yard.includes(id)||!preview.ready(id)||id===s.ship)return
		if(!canTransfer(s,id))return
		transferring=true
		$('#loading').textContent='Preparing '+classes[id][0]
		$('#loader').hidden=false
		try{
			await loadShips([id])
			if(!commission(s,id))throw Error('Transfer unavailable')
			zoom=1;game.player.shield=game.maxShields;s.powerAlloc=null
			sound('spawn')
			game.player.ammo=game.maxAmmo
			view.reset();unloadOthers(shipIds(game))
		}catch(error){
			console.error(error)
			panel('dock');notify('Transfer failed. Your command is unchanged.');return
		}finally{
			transferring=false
			$('#loader').hidden=true
		}
	}
	game.store();panel('dock')
}
function action(key){
	if(!game||warp||transferring)return
	const p=game.player,id=Number(key.split('-')[1])
	if(menu==='lost'&&key!=='retry')return
	if(menu==='title'&&key==='pause')return
	if(key==='title'){
		if(menu!=='title'&&menu!=='credits'&&loadedSlot===activeSlot&&loadedSlot>=0&&game.player.hp>0&&readSlot(activeSlot))game.store()
		fromTitle=true
		return panel('title')
	}
	if(key==='continue'){
		const slots=listSlots()
		const target=slots.find(s=>!s.empty&&s.slot===activeSlot)||slots.find(s=>!s.empty)
		if(!target)return activateSlot(0,true)
		if(target.slot===loadedSlot){fromTitle=false;return panel()}
		return activateSlot(target.slot,false)
	}
	if(key==='newgame'){
		const empty=firstEmptySlot()
		if(empty>=0)return activateSlot(empty,true)
		slotsFull=true
		return panel('title',true)
	}
	if(key.startsWith('loadslot-')){
		if(!readSlot(id))return
		if(menu==='title'&&id===loadedSlot){fromTitle=false;return panel()}
		return activateSlot(id,false)
	}
	if(key.startsWith('saveslot-')){
		save=JSON.parse(JSON.stringify(save))
		game.save=save
		activeSlot=id
		loadedSlot=id
		game.store()
		panel('slots')
		notify('Saved to Slot '+(id+1))
		return
	}
	if(key.startsWith('newslot-')){
		if(readSlot(id)&&confirmNew!==id){
			confirmNew=id;confirmDelete=null;slotsFull=false
			return panel(menu||'title',true)
		}
		confirmNew=null;confirmDelete=null;slotsFull=false
		return activateSlot(id,true)
	}
	if(key.startsWith('delslot-')){
		if(!readSlot(id))return
		if(confirmDelete!==id){
			confirmDelete=id;confirmNew=null;slotsFull=false
			return panel(menu||'title',true)
		}
		const wasLoaded=loadedSlot===id
		deleteSlot(id)
		confirmDelete=null;confirmNew=null;slotsFull=false
		if(wasLoaded){
			loadedSlot=-1
			activeSlot=getActiveSlot()
			fromTitle=true
			panel('title')
			notify('Deleted Slot '+(id+1))
			return
		}
		if(activeSlot===id)activeSlot=getActiveSlot()
		panel(menu||'title')
		notify('Deleted Slot '+(id+1))
		return
	}
	if(key==='slots')return panel('slots')
	if(key==='credits'){
		if(menu==='title')fromTitle=true
		else if(menu==='pause')fromTitle=false
		return panel('credits')
	}
	if(menu==='credits'&&(key==='close'||key==='pause'))return panel(fromTitle?'title':'pause')
	if(menu==='slots'&&(key==='pause'))return panel('pause')
	if(menu==='sounds'&&(key==='pause'||key==='close'))return panel('settings')
	if(key==='settings')return panel('settings')
	if(key==='debug')return panel('debug')
	if(key==='toggle-autofire'){
		autoFire=!autoFire
		try{localStorage.setItem('meridian.autofire',autoFire?'1':'0')}catch{}
		return panel('settings')
	}
	if(key==='debug-ship'){
		const nextId=Number($('#debugShip')?.value)
		if(!yard.includes(nextId))return
		transferring=true
		$('#loading').textContent='Preparing '+classes[nextId][0]
		$('#loader').hidden=false
		loadShips([nextId]).then(()=>{
			if(!save.owned.includes(nextId))save.owned.push(nextId)
			save.ship=nextId
			game.player.hp=100;game.player.shield=game.maxShields;game.player.ammo=game.maxAmmo;game.player.lostPower=0
			sound('spawn');view.reset();unloadOthers(shipIds(game));game.store()
			panel('debug');notify('Switched to '+classes[nextId][0])
		}).catch(err=>{console.error(err);notify('Could not load ship')})
			.finally(()=>{transferring=false;$('#loader').hidden=true})
		return
	}
	if(key==='debug-warp'){
		const sec=Number($('#debugSector')?.value)
		if(!systems[sec])return
		transferring=true
		$('#loading').textContent='Teleporting to '+systems[sec].name
		$('#loader').hidden=false
		game.enter(sec,false)
		const ids=shipIds(game)
		loadShips(ids).then(()=>{
			view.reset();unloadOthers(ids);game.store()
			panel();notify('Teleported to '+systems[sec].name)
		}).catch(err=>{console.error(err);panel('debug')})
			.finally(()=>{transferring=false;$('#loader').hidden=true})
		return
	}
	if(key==='debug-rep-5000'||key==='debug-rep-50000'){
		const amt=key.endsWith('50000')?50000:5000
		save.reputation+=amt;game.store();panel('debug');notify('+'+amt+' REP');return
	}
	if(key==='debug-lat-5000'||key==='debug-lat-50000'){
		const amt=key.endsWith('50000')?50000:5000
		save.latinum=(save.latinum||0)+amt;game.store();panel('debug');notify('+'+amt+' latinum');return
	}
	if(key==='debug-god'){save.godMode=!save.godMode;game.store();return panel('debug')}
	if(key==='debug-ammo'){save.infAmmo=!save.infAmmo;if(save.infAmmo)game.player.ammo=game.maxAmmo;game.store();return panel('debug')}
	if(key==='debug-repair'){
		game.player.hp=100;game.player.shield=game.maxShields;game.player.ammo=game.maxAmmo;game.player.lostPower=0;save.crew=12
		game.store();panel('debug');notify('Ship repaired & restocked');return
	}
	if(key==='debug-unlock'){
		for(const sid of yard)if(!save.owned.includes(sid))save.owned.push(sid)
		game.store();panel('debug');notify('All '+yard.length+' ships unlocked');return
	}
	if(key==='debug-max'){
		save.power=3;save.grid=3;save.drive=3;save.perks=[0,1,2];game.player.shield=game.maxShields
		game.store();panel('debug');notify('Upgrades & specialties maxed');return
	}
	if(key==='debug-kill'){
		for(const e of [...game.enemies])game.damage(e,99999,game.player,99999)
		game.store();panel('debug');notify('Sector hostiles cleared');return
	}
	if(key==='close'||key==='pause'&&menu){
		panel()
		return
	}
	if(key==='cycle'){game.cycle();return}
	if(key==='closer'||key==='wider'){zoom=clamp(zoom*(key==='closer'?1.25:.8),.42,2.35);return}
	if(key==='chart'){
		destination=objective(save)?.sector??save.sector
		if(destination===save.sector)destination=save.job?.id??Number(Object.keys(save.attacks).find(i=>+i!==save.sector)??(save.sector+1)%systems.length)
		return panel(menu==='chart'?'':'chart')
	}
	if(['campaign','side','record','jobs'].includes(key))return panel(key)
	if(['ship','pause','log','contacts','ending'].includes(key))return panel(menu===key?'':key)
	if(key==='locate'){
		const o=objective(save)
		if(!o)return panel('log')
		if(o.sector!==save.sector)return action('sector-'+o.sector)
		const t=missionTarget(game)
		panel()
		if(!t)return panel('log')
		if(t.disabled&&dist(t,p)<=22||t.kind==='pod'&&t.boardable&&dist(t,p)<=28){
			game.select(t);return interact()
		}
		if(t.kind==='station'&&game.nearDock)return action('dock')
		game.approach(t)
		return
	}
	if(key==='mute'){toggleAudio();return panel('settings')}
	if(key==='sounds'){
		audioReady().then(()=>{if(menu==='settings')panel('sounds')})
		return
	}
	if(menu==='sounds'&&key==='stopSound')return stopPreview()
	if(menu==='sounds'&&key.startsWith('listen-'))return previewClip(key.slice(7))
	if(key==='resetClips'){
		if($('#clip-count').dataset.confirm!=='yes'){
			$('#clip-count').dataset.confirm='yes'
			$('#clip-count').textContent='Tap reset again to clear imported effects. Original files stay on your device.'
			return
		}
		resetClips().then(()=>{if(menu==='settings')panel('settings')})
			.catch(()=>{if(menu==='settings')$('#clip-count').textContent='Could not reset stored clips.'})
		return
	}
	if(key==='clips'){
		const input=document.createElement('input')
		input.type='file';input.multiple=true;input.accept='audio/*'
		input.onchange=async()=>{
			if(menu==='settings')$('#clip-count').textContent='Loading sounds…'
			const n=await loadClips(input.files)
			if(menu==='settings'){
				$('#clip-count').dataset.confirm=''
				$('#clip-count').textContent=n+' of '+input.files.length+' files matched · '+clipStatus()
			}
		}
		input.click();return
	}
	if(key==='disruptor'){tapDisruptor=true;return}
	if(key.startsWith('power-')){
		if(performance.now()<skipPowerClick)return
		game.shiftPower(key.slice(6))
		return
	}
	if(key==='use')return interact()
	if(key==='approach'){panel();game.approach();return}
	if(key==='shield'){
		sound('shield')
		game.toggleShield()
		if(menu==='ship')return panel('ship')
		notify(!game.shields?'Shields down · Faster phaser recharge':'Shields raised');return
	}
	if(key==='dock'){
		if(!game.port){notify('No orbital station in '+game.system.name);return}
		if(!game.nearDock){game.approach(game.port);return}
		if(game.dock()){sound('dock');panel('dock')}
		else notify('Station offline · Defeat its occupiers')
		return
	}
	if(key.startsWith('target-')){game.select(game.contacts[id]);return panel()}
	if(key.startsWith('head-')){game.select(game.contacts[id]);panel();game.approach();return}
	if(key.startsWith('comm-')){game.select(game.contacts[id]);game.hail();sound('hail');return panel('hail')}
	if(key==='formation'&&game.convoy){game.formation=!game.formation;return panel()}
	if(key==='request'&&game.encounter)return panel('request')
	if(key.startsWith('resolve-')){game.resolve(id);return panel('result')}
	if(key.startsWith('topic-')){game.hail(id);return panel('hail')}
	if(key==='parley'){
		const t=game.target
		game.parley()
		return panel(t.hp?'hail':'result')
	}
	if(key.startsWith('away-')){game.away(id);sound('transport');return panel('result')}
	
	if(key.startsWith('perk-')&&save.merit&&!save.perks.includes(id)){
		save.merit--;save.perks.push(id);game.store();return panel('ship')
	}
	if(key.startsWith('job-')){game.accept(id);return panel('jobs')}
	if(key==='abandon'){save.job=null;game.store();return panel('jobs')}
	if(key==='warp'&&destination!==save.sector){
		const plot=$('.chart')
		course=route(save.sector,destination,plot.clientWidth/plot.clientHeight||2)
		course.start=p.angle;course.changed=false
		course.timing=jumpTiming(save.ship)
		game.auto=null;game.store()
		warp=.001;panel()
		$('#jump').hidden=false
		$('#jump').textContent=(course.timing.depart?'Deploying':'Warp 7')+' / '+systems[destination].name
		return
	}
	if(key.startsWith('sector-')){destination=id;return panel('chart')}
	if(key==='retry'){
		if(retryCheckpoint(game)){
			panel();sound('spawn');return
		}
		delete save.vitals
		game=new Simulation(save,event)
		view.reset();game.store();panel();sound('spawn');return
	}
	if(menu==='dock'&&key==='yard')return panel('yard')
	if(menu==='yard'&&key.startsWith('preview-')&&stock(save).includes(id))return preview.inspect(id)
	if(menu==='yard'&&key==='spin')return preview.toggle()
	if(menu==='dock'||menu==='yard'&&key.startsWith('fly-'))stationAction(key,id)
}
function event(type,a,b,c){
	if(type==='dialog'){
		const lines=scripts[a?.id]
		if(lines&&lines.length)dialog.show(lines,{blocking:!!a.blocking,onDone:()=>onDialogDone(game,a.next||a.id)})
		return
	}
	if(type==='choice'){
		if(a?.line&&a?.choices)dialog.showChoice(a.line,a.choices)
		return
	}
	if(type==='swapShip'){
		loadShips([a]).then(()=>{
			view.reset();unloadOthers(shipIds(game));sound('spawn')
		}).catch(err=>console.error(err))
		return
	}
	if(type==='hail'||/Cloak$|Reveal$/.test(type))return sound(type)
	if(type==='ending')return panel('ending')
	if(type==='save')return persist()
	if(type==='scan'||type==='tractor'||type==='alert'||type==='shieldHit'||type==='hullHit')return sound(type)
	if(type==='note')return notify(a)
	if(type==='comm'){if(!menu&&!warp)showComm(a);return}
	if(type==='destroyed'){sound('blast');return panel('lost')}
	if(type==='beam'&&a!==game.player){
		sound('enemy',a.type===CUBE?'borg':a.faction===4?'klingon':!a.hostile?'ally':null)
	}else sound(type)
	view.effect(type,a,b,c)
}
function controls(){
	if(game?.cutscene?.controlsLocked||dialog.blocking)return {gas:0,turn:0,brake:true,fire:false,torp:false,disruptor:false,autoFire:false,steer:null}
	const has=k=>keys.has(k)||[...touch.values()].includes(k)
	const backward=has('KeyS')||has('ArrowDown'),stop=has('KeyX')
	return {gas:stop?0:backward?-.55:stick.gas||(has('KeyW')||has('ArrowUp')?1:0),turn:+(has('KeyA')||has('ArrowLeft'))-+(has('KeyD')||has('ArrowRight')),brake:stop,fire:tapFire||has('Space')||has('Digit1'),torp:tapTorp||has('KeyQ')||has('Digit2'),disruptor:tapDisruptor||has('Digit3')||has('KeyV'),autoFire,steer:stop||backward?null:stick.steer}
}
let firstLaunch=!save.vitals
function startAudio(){
	unlock()
	if(firstLaunch){
		firstLaunch=false
		audioReady().then(()=>{if(!menu&&!warp)sound('spawn')})
	}
}
function bind(){
	const commands={KeyM:'chart',KeyI:'ship',KeyF:'dock',KeyH:'use',KeyE:'use',KeyC:'contacts',KeyR:'shield',KeyG:'approach',KeyJ:'log',KeyL:'locate'}
	window.addEventListener('keydown',e=>{
		if(e.code==='Tab'||e.code==='Space'||e.code.startsWith('Arrow'))e.preventDefault()
		if(e.repeat||warp)return
		startAudio()
		if(e.code==='Escape'||e.code==='KeyP')return action('pause')
		if(e.code==='F9')return panel(menu==='debug'?'':'debug')
		const cmd=commands[e.code]
		if(menu){
			if(menu===cmd||menu==='hail'&&cmd==='use'||cmd==='log'&&['campaign','side','jobs','record'].includes(menu))panel()
			if(e.code==='Enter'&&menu==='chart')action('warp')
			return
		}
		if(dialog.blocking&&(e.code==='Enter'||e.code==='Space')){
			if(!dialog.hasChoices)dialog.next()
			return
		}
		if(dialog.blocking)return
		if(e.code==='Tab')game.cycle()
		if(e.code==='KeyQ'||e.code==='Digit2')tapTorp=true
		if(e.code==='Space'||e.code==='Digit1')tapFire=true
		if(e.code==='Digit3'||e.code==='KeyV')tapDisruptor=true
		if(e.code==='Digit4')game.shiftPower('s')
		if(e.code==='Digit5')game.shiftPower('w')
		if(e.code==='Digit6')game.shiftPower('e')
		if(cmd)action(cmd)
		else keys.add(e.code)
	})
	window.addEventListener('keyup',e=>keys.delete(e.code))
	window.addEventListener('blur',()=>{resetControls();if(game.engaged&&!menu&&!warp)panel('pause')})
	window.addEventListener('pagehide',()=>{if(menu!=='title'&&game.player.hp>0&&readSlot(activeSlot))game.store()})
	window.addEventListener('wheel',e=>{if(!menu&&!warp)zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.42,2.35)},{passive:true})
	window.addEventListener('mousedown',e=>{
		if(e.button!==1||menu||warp||transferring||!game)return
		e.preventDefault()
		const x=clamp(e.clientX,112,Math.max(112,innerWidth-112))
		const y=clamp(e.clientY,112,Math.max(112,innerHeight-112))
		wheel={x,y,dir:null,step:0}
		const el=$('#powerWheel')
		el.style.left=x+'px';el.style.top=y+'px';el.hidden=false
		renderPowerWheel()
	})
	window.addEventListener('mousemove',e=>{
		if(!wheel)return
		const dx=e.clientX-wheel.x,dy=e.clientY-wheel.y,d=Math.hypot(dx,dy)
		if(d<18){wheel.dir=null;wheel.step=0;renderPowerWheel();return}
		const a=Math.atan2(dy,dx)
		const dir=a>=-5*Math.PI/6&&a<-Math.PI/6?'s':a>=-Math.PI/6&&a<Math.PI/2?'w':'e'
		const step=d>=72?2:d>=26?1:0
		if(dir!==wheel.dir){
			wheel.dir=dir;wheel.step=step
			if(step>=1)game.shiftPower(dir)
		}else if(step>wheel.step){
			wheel.step=step
			game.shiftPower(dir)
		}
		renderPowerWheel()
	})
	window.addEventListener('mouseup',e=>{if(e.button===1)closeWheel()})
	let powerDrag=null,skipPowerClick=0
	const powerEl=$('#power')
	powerEl?.addEventListener('pointerdown',e=>{
		if(e.pointerType!=='touch'||menu||warp||transferring||!game)return
		const btn=e.target.closest('[data-action^="power-"]')
		if(!btn)return
		const sys=btn.dataset.action.slice(6)
		powerDrag={id:e.pointerId,sys,lastY:e.clientY,moved:false,btn}
		btn.setPointerCapture?.(e.pointerId)
		btn.classList.add('dragging')
	})
	window.addEventListener('pointermove',e=>{
		if(!powerDrag||e.pointerId!==powerDrag.id||!game)return
		const dy=powerDrag.lastY-e.clientY
		if(Math.abs(dy)>=22){
			const steps=Math.trunc(dy/22)
			powerDrag.lastY-=steps*22
			powerDrag.moved=true
			for(let i=0;i<Math.abs(steps);i++)game.adjustPower(powerDrag.sys,steps>0?1:-1)
		}
	})
	for(const ev of ['pointerup','pointercancel']){
		window.addEventListener(ev,e=>{
			if(powerDrag&&e.pointerId===powerDrag.id){
				powerDrag.btn.classList.remove('dragging')
				if(powerDrag.moved)skipPowerClick=performance.now()+350
				powerDrag=null
			}
		})
	}
	document.addEventListener('contextmenu',e=>e.preventDefault())
	document.addEventListener('click',e=>{
		const dlg=e.target.closest('[data-dlg]')?.dataset.dlg
		if(dlg==='next'){dialog.next();return}
		if(dlg==='skip'){dialog.skip();return}
		const ch=e.target.closest('[data-dlg-choice]')?.dataset.dlgChoice
		if(ch!=null){dialog.choose(Number(ch));return}
		const cmd=e.target.closest('[data-action]')?.dataset.action
		if(cmd)action(cmd)
	})
	resetHelm=bindHelm({
		pad:$('#stick'),stick,held:touch,allowed:()=>!menu&&!warp&&!transferring,unlock:startAudio,
		zoom:k=>{zoom=clamp(zoom*k,.42,2.35)},fire:()=>{tapFire=true},torpedo:()=>{tapTorp=true},
		aim(e){
			const hits=[]
			for(const t of game.contacts){
				const [x,y,z]=view.screen(t)
				if(z>1)continue
				const radius=t.radius||(t.kind==='station'?stationSize(t.type)*.5:t.kind?1:displaySize(t.type)*.57)
				const delta=Math.hypot(x-e.clientX,y-e.clientY)
				const size=Math.max(19,innerHeight*radius*view.camera.zoom/Math.max(24,82-.48*t.z+.48*game.player.z-.67*(t.y||0)))
				if(delta<size)hits.push({t,score:delta/size+(t.kind==='world'?2:0)})
			}
			const chosen=hits.sort((a,b)=>a.score-b.score)[0]?.t
			if(chosen)game.select(chosen)
			return game.target?.hostile
		}
	})
	window.meridianBack=()=>{
		if(warp||transferring||menu==='lost')return true
		if(menu==='pause'||menu==='title')return false
		if(menu==='yard')panel('dock')
		else if(menu==='credits')panel(fromTitle?'title':'pause')
		else if(menu==='debug')panel('settings')
		else if(menu==='sounds')panel('settings')
		else if(menu==='settings'||menu==='slots')panel('pause')
		else if(['campaign','side','jobs','record'].includes(menu))panel()
		else panel(menu?'':'pause')
		return true
	}
	window.meridianSuspend=()=>{
		stopPreview();flightAudio(null)
		resetControls()
		if(menu!=='title'&&game.player.hp>0&&readSlot(activeSlot))game.store()
		if(!menu&&!warp)panel('pause')
	}
	document.addEventListener('visibilitychange',()=>{if(document.hidden)window.meridianSuspend()})
	window.addEventListener('resize',resetControls)
}
async function main(){
	setupTouch()
	const renderer=new T.WebGLRenderer({canvas:$('#world'),antialias:true,powerPreference:'high-performance'})
	const resize=()=>{renderer.setPixelRatio(Math.min(devicePixelRatio,mobile()?1.25:1.65));renderer.setSize(innerWidth,innerHeight,false)}
	resize()
	window.addEventListener('resize',resize)
	const loading=$('#loading')
	game=new Simulation(save,event)
	await loadShips(shipIds(game),(n,name)=>{$('.rail i').style.width=n*95+'%';loading.textContent='Loading '+name})
	view=buildView(renderer)
	view.render(game,0,0,'',0,null,0,1)
	bind()
	panel('title')
	$('#loader').hidden=true
	requestAnimationFrame(frame)
}
let checkpoint=0
function frame(now){
	const dt=Math.min(.08,(now-last)*.001)
	last=now
	const p=game.player
	if(!menu)clock+=dt
	if(game.port)game.port.angle=clock*.041
	if(warp){
		const {deployBy,depart,arrive,closeAt,end}=course.timing
		const previous=warp
		if(!course.loading)warp+=dt
		if(previous<deployBy&&warp>=deployBy)$('#jump').textContent='Ready for warp / '+systems[destination].name
		if(!course.departed&&warp>=depart){
			course.departed=true
			sound('warp')
			$('#jump').textContent='Warp 7 / '+systems[destination].name
		}
		const u=clamp(warp/.83,0,1)
		p.angle=course.start+wrap(course.angle-course.start)*u*u*(3-2*u)
		bank*=Math.exp(-dt*6)
		if(warp-depart>=2.5&&!course.changed){
			course.changed=true
			game.enter(destination,true,course.angle);view.reset()
			const ids=shipIds(game)
			unloadOthers(ids)
			course.loading=true
			loadShips(ids,(_,name)=>{$('#jump').textContent=game.system.name+' / '+name})
				.then(()=>{course.loading=false;$('#jump').textContent='Arriving / '+game.system.name})
				.catch(err=>{console.error(err);$('#jump').textContent='Unable to load sector. Reload to retry. '+err.message})
		}
		if(!course.loading&&warp>=arrive-.35)game.ambientTraffic(dt)
		if(previous<arrive&&warp>=arrive){
			sound('arrival')
			$('#jump').textContent='Arrived / '+game.system.name
		}
		if(previous<closeAt&&warp>=closeAt&&warp<end)$('#jump').textContent='Retracting / '+game.system.name
		if(warp>=end){
			warp=0;$('#jump').hidden=true;panel()
			if(game.attacked){sound('alert',save.ship===40?'voyager':'federation');notify('Distress call · '+(game.system.port||game.system.name))}
			else if(game.drops.some(d=>d.kind==='pod'))notify('Emergency beacon · Escape pod detected')
			const op=objective(save)
			if(op&&op.sector===save.sector)sound('hail')
		}
	}else if(!menu){
		const input=controls(),angleBefore=p.angle
		for(let remaining=dt;remaining>0&&!menu;remaining-=1/60)game.step(Math.min(remaining,1/60),input)
		tapTorp=tapFire=tapDisruptor=false
		const roll=clamp((p.angle-angleBefore)/Math.max(dt,.001)*-.16,-.42,.42)
		bank+=(roll-bank)*(1-Math.exp(-dt*5))
		if(game.engaged&&p.hp>0&&(checkpoint+=dt)>7){checkpoint=0;game.store()}
	}
	const borg=game.enemies.some(t=>t.type===CUBE&&dist(t,p)<105)
	const hum=borg?'borgHum':displaySize(save.ship)<8?'engine1':displaySize(save.ship)>16?'engine3':'engine2'
	if(menu||warp||document.hidden)flightAudio(null)
	else flightAudio(hum,game.beamTime>0,game.drops.some(d=>d.tractor),
		(game.attacked||game.enemies.some(t=>t.operation))&&(save.ship===40?'voyager':'federation'))
	if(!menu&&mobile())$('#defense').setAttribute('aria-pressed',String(game.shields))
	if(menu==='yard')preview.draw(dt)
	else view.render(game,menu?0:dt,clock,menu,warp,course,bank,zoom)
	requestAnimationFrame(frame)
}
main().catch(err=>{console.error(err);$('#loader h1').textContent='Flight offline';$('#loading').textContent=err.message})
