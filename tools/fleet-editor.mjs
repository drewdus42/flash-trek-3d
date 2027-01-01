import * as T from 'three'
import {activeIds,classes,displaySize,vertical,yard} from 'src/catalog.js'
import {clearance,federation} from 'src/progression.js'
import {weaponCatalog,cloneWeaponCatalog,resolveWeapon,defaultShipStats,defaultAllocation,effectivePower,powerFactors} from 'src/combat-stats.js'
import {loadShips,makeShip,lightScene,flare} from 'src/fleet.js'

const $=id=>document.getElementById(id)
const name=id=>classes[id][0]+(id===6?' (Enterprise)':id===5?' (classic)':'')
const faction=id=>classes[id][1].split('/')[0]
const ids=activeIds.slice().sort((a,b)=>displaySize(a)-displaySize(b))
const models=new Map(),labels=new Map(),edits=new Map(),buttons=new Map()
const key='meridian.fleet.v1',format='meridian-fleet-v1'
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
let selected=18,reference=1,mode='pair',original=false,pan=false,angle=55,yaw=Math.PI,pairSep=100
let w=0,h=0,mag=1,dx=0,dy=0,units=1,layout=[],drag,frame=0,toast,failures=[]
const defaults={scale:100,rot:0,dark:0,reflect:0,shine:0,contrast:0}
const fields=Object.keys(defaults)
const sliderCombatFields=['powerBars','speed','hull','shield','torpCap']
const sliderFields=[...fields,...sliderCombatFields]
const loadoutFields=['phaserType','torpedoType','disruptorType']
const allTracked=[...sliderFields,...loadoutFields]
let weapons=cloneWeaponCatalog()
const isYard=id=>yard.includes(id),defaultRep=id=>isYard(id)?clearance[id]:null
function defaultCombat(id){
	const s=defaultShipStats(id)
	return {
		powerBars:s.powerBars,speed:s.speed,hull:s.hull,shield:s.shield,torpCap:s.torpedoCapacity,
		phaserType:s.loadout.phaser,torpedoType:s.loadout.torpedo,disruptorType:s.loadout.disruptor
	}
}
const baseFor=id=>({...defaults,...defaultCombat(id),rep:defaultRep(id)})
const changed=id=>{
	const cur=edits.get(id),base=baseFor(id)
	return allTracked.some(k=>cur[k]!==base[k])||(isYard(id)&&cur.rep!==base.rep)
}
function message(s){
	clearTimeout(toast);$('message').textContent=s
	toast=setTimeout(()=>$('message').textContent='',3500)
}
function data(){
	return {format,base:'1.1.0',weapons:JSON.parse(JSON.stringify(weapons)),ships:ids.map(id=>{
		const e=edits.get(id)
		return {
			id,name:name(id),model:classes[id][1],scale:e.scale/100,rotationOffset:e.rot,hullDarkness:e.dark,reflectivity:e.reflect,shininess:e.shine,contrast:e.contrast,
			...(isYard(id)?(federation(id)?{reputationUnlock:e.rep}:{latinumPrice:e.rep}):{}),
			powerBars:e.powerBars,speed:e.speed,hull:e.hull,shield:e.shield,torpedoCapacity:e.torpCap,
			loadout:{phaser:e.phaserType,torpedo:e.torpedoType,disruptor:e.disruptorType},
			gameSize:+displaySize(id).toFixed(5)
		}
	})}
}
function restore(json){
	const d=JSON.parse(json)
	if(d.format!==format||!Array.isArray(d.ships)||!d.ships.length)throw Error('Expected a Meridian fleet file')
	const nextWeapons=cloneWeaponCatalog()
	const checkInt=(v,lo,hi)=>{if(!Number.isInteger(v)||v<lo||v>hi)throw Error('Invalid combat settings');return v}
	if(d.weapons&&typeof d.weapons==='object'){
		for(const cat of ['phasers','torpedoes','disruptors']){
			if(!d.weapons[cat])continue
			for(const [k,v] of Object.entries(d.weapons[cat])){
				if(!nextWeapons[cat][k]||!v||typeof v!=='object')continue
				nextWeapons[cat][k]={
					...nextWeapons[cat][k],
					shieldDmg:checkInt(v.shieldDmg??nextWeapons[cat][k].shieldDmg,0,200),
					hullDmg:checkInt(v.hullDmg??nextWeapons[cat][k].hullDmg,0,200),
					range:checkInt(v.range??nextWeapons[cat][k].range,20,400)
				}
			}
		}
	}
	const pending=new Map()
	const checkLoadout=(cat,key,fallback)=>{
		if(key==null)return fallback
		if(key==='none'||nextWeapons[cat][key])return key
		throw Error('Invalid weapon loadout')
	}
	for(const s of d.ships){
		const {id,model,scale,rotationOffset=0,hullDarkness,reflectivity=0,shininess=0,contrast=0,reputationUnlock,latinumPrice}=s
		const cost=federation(id)?reputationUnlock:latinumPrice
		if(!ids.includes(id)||model!==classes[id][1]||pending.has(id)||!Number.isFinite(scale)||scale<.1||scale>4||
			!Number.isInteger(hullDarkness)||hullDarkness< -75||hullDarkness>95)throw Error('Invalid ship settings')
		if(!Number.isFinite(rotationOffset)||Math.abs(rotationOffset)>180)throw Error('Invalid rotation offset')
		if(![reflectivity,shininess,contrast].every(v=>Number.isInteger(v)&&Math.abs(v)<=100))throw Error('Invalid hull finish')
		const rep=isYard(id)?(cost==null?defaultRep(id):cost):null
		if(isYard(id)&&(!Number.isInteger(rep)||rep<0||rep>100000))throw Error('Invalid ship cost')
		const dc=defaultCombat(id),lo=s.loadout||{}
		const entry={
			scale:Math.round(scale*100),rot:Math.round(rotationOffset),dark:hullDarkness,reflect:reflectivity,shine:shininess,contrast,rep,
			powerBars:checkInt(s.powerBars??dc.powerBars,3,9),
			speed:checkInt(s.speed??dc.speed,0,60),
			hull:checkInt(s.hull??dc.hull,10,1000),
			shield:checkInt(s.shield??dc.shield,0,1000),
			torpCap:checkInt(s.torpedoCapacity??dc.torpCap,0,200),
			phaserType:checkLoadout('phasers',lo.phaser,dc.phaserType),
			torpedoType:checkLoadout('torpedoes',lo.torpedo,dc.torpedoType),
			disruptorType:checkLoadout('disruptors',lo.disruptor,dc.disruptorType)
		}
		pending.set(id,entry)
	}
	weapons=nextWeapons
	for(const [id,value] of pending)edits.set(id,value)
}
function store(){
	try{localStorage.setItem(key,JSON.stringify(data()))}
	catch{$('note').textContent='Local storage unavailable. Export JSON before closing this tab.'}
}
function showText(title,text){
	$('dialogTitle').textContent=title;$('raw').value=text;$('textDialog').showModal();$('raw').select()
}
$('copy').onclick=async()=>{
	const text=JSON.stringify(data(),null,2)
	try{await navigator.clipboard.writeText(text);message('Fleet settings copied')}
	catch{showText('Copy fleet settings',text)}
}
$('license').onclick=()=>showText('Model credits',credits)
$('export').onclick=()=>{
	const url=URL.createObjectURL(new Blob([JSON.stringify(data(),null,2)],{type:'application/json'}))
	const a=document.createElement('a');a.href=url;a.download='Meridian-Fleet-Settings.json'
	document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000)
}
$('import').onclick=()=>$('file').click()
$('file').onchange=async e=>{
	const f=e.target.files[0]
	if(!f)return
	try{
		if(f.size>500000)throw Error()
		restore(await f.text());original=false;store();update();fit();message('Fleet settings loaded')
	}catch{message('Invalid settings file. Choose a fleet JSON export.')}
	e.target.value=''
}
for(const id of ids){
	edits.set(id,baseFor(id))
	const b=document.createElement('button'),s=document.createElement('span'),tag=document.createElement('small')
	s.textContent=name(id);tag.textContent=faction(id)+'  /  '+String(id).padStart(2,'0')
	s.append(tag);b.append(s,document.createElement('output'));b.onclick=()=>select(id)
	buttons.set(id,b);$('list').append(b)
	$('reference').add(new Option(name(id),id))
}
for(const sp of [...new Set(ids.map(faction))].sort())$('species').add(new Option(sp,sp))
try{const saved=localStorage.getItem(key);if(saved)restore(saved)}catch{}
function results(){
	const q=$('search').value.trim().toLowerCase(),sp=$('species').value
	return ids.filter(id=>(!sp||faction(id)===sp)&&(name(id)+' '+faction(id)+' '+id).toLowerCase().includes(q))
}
function filterRoster(){
	const shown=results()
	for(const [id,b] of buttons)b.hidden=!shown.includes(id)
}
$('search').oninput=filterRoster
$('species').onchange=filterRoster
const resizer=$('resizer'),mainEl=document.querySelector('main')
const setInspector=px=>{
	const width=Math.round(clamp(px,220,Math.max(260,Math.min(720,innerWidth*.58))))
	mainEl?.style.setProperty('--inspector',width+'px')
	try{localStorage.setItem('meridian.fleet.inspector',String(width))}catch{}
}
try{const wSaved=Number(localStorage.getItem('meridian.fleet.inspector'));if(wSaved>=220)setInspector(wSaved)}catch{}
let resizing=null
resizer.onpointerdown=e=>{
	resizing=e.pointerId
	resizer.classList.add('dragging')
	resizer.setPointerCapture?.(e.pointerId)
}
resizer.onpointermove=e=>{
	if(resizing!==e.pointerId)return
	setInspector(innerWidth-e.clientX)
}
resizer.onpointerup=resizer.onpointercancel=resizer.onlostpointercapture=e=>{
	if(resizing!==e.pointerId)return
	resizing=null
	resizer.classList.remove('dragging')
}
$('search').onkeydown=e=>{if(e.key==='Enter'&&results().length)select(results()[0])}
function cycle(n){
	const list=results(),index=list.indexOf(selected)
	if(list.length)select(list[index<0?0:(index+n+list.length)%list.length])
}
$('prev').onclick=()=>cycle(-1);$('next').onclick=()=>cycle(1)
window.addEventListener('keydown',e=>{
	if(e.target.closest('input,select,textarea,dialog'))return
	if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();cycle(e.key==='ArrowRight'?1:-1)}
})
function select(id){
	if(id===reference)reference=selected
	selected=id;original=false;update()
	if(mode==='skirmish')resetSkirmish()
	if(mode!=='fleet')fit()
	else draw()
	if(innerWidth>760)buttons.get(id).scrollIntoView({block:'nearest'})
}
function change(field,value){
	original=false
	const input=$(field)
	edits.get(selected)[field]=Math.round(clamp(value,+input.min,+input.max))
	store();update()
}
for(const [selId,cat] of [['phaserType','phasers'],['torpedoType','torpedoes'],['disruptorType','disruptors']]){
	$(selId).add(new Option('None','none'))
	for(const [k,v] of Object.entries(weaponCatalog[cat]))$(selId).add(new Option(v.name,k))
}
const weaponCatLabel={phasers:'Phaser',torpedoes:'Torpedo',disruptors:'Disruptor'}
for(const cat of ['phasers','torpedoes','disruptors']){
	for(const [k,v] of Object.entries(weaponCatalog[cat])){
		$('weaponEdit').add(new Option(weaponCatLabel[cat]+' · '+v.name,cat+':'+k))
	}
}
let selectedWeapon='phasers:type10'
$('weaponEdit').value=selectedWeapon
for(const k of sliderFields){
	$(k).oninput=e=>change(k,+e.target.value)
	$(k+'Value').onchange=e=>change(k,e.target.value===''?edits.get(selected)[k]:+e.target.value)
}
for(const btn of document.querySelectorAll('[data-rot]')){
	btn.onclick=()=>change('rot',+btn.dataset.rot)
}
for(const [selId,cat] of [['phaserType','phasers'],['torpedoType','torpedoes'],['disruptorType','disruptors']]){
	$(selId).onchange=e=>{
		original=false
		const v=e.target.value
		edits.get(selected)[selId]=v
		if(v!=='none'){selectedWeapon=cat+':'+v;$('weaponEdit').value=selectedWeapon}
		store();update()
	}
}
function updateWeaponEditor(){
	const [cat,key]=selectedWeapon.split(':')
	const def=(original?weaponCatalog:weapons)[cat]?.[key]
	if(!def)return
	$('weaponEdit').value=selectedWeapon
	$('wShieldDmg').value=def.shieldDmg
	$('wHullDmg').value=def.hullDmg
	$('wRange').value=def.range
}
$('weaponEdit').onchange=e=>{selectedWeapon=e.target.value;updateWeaponEditor()}
for(const [elId,prop,lo,hi] of [['wShieldDmg','shieldDmg',0,200],['wHullDmg','hullDmg',0,200],['wRange','range',20,400]]){
	$(elId).onchange=e=>{
		const [cat,key]=selectedWeapon.split(':')
		if(!weapons[cat]?.[key])return
		original=false
		const cur=weapons[cat][key][prop]
		weapons[cat][key][prop]=Math.round(clamp(e.target.value===''?cur:+e.target.value,lo,hi))
		store();update()
	}
}
$('resetWeapon').onclick=()=>{
	const [cat,key]=selectedWeapon.split(':')
	if(!weaponCatalog[cat]?.[key])return
	weapons[cat][key]={...weaponCatalog[cat][key]}
	original=false;store();update()
}
function changeRep(value){
	if(!isYard(selected))return
	original=false
	edits.get(selected).rep=Math.round(clamp(value,0,100000))
	store();update()
}
$('rep').oninput=e=>changeRep(+e.target.value)
$('repValue').onchange=e=>changeRep(e.target.value===''?edits.get(selected).rep:+e.target.value)
$('reset').onclick=()=>{edits.set(selected,baseFor(selected));original=false;store();update()}
$('resetAll').onclick=()=>{
	if(!confirm('Reset scale, finish, prices, weapons and combat stats for every model?'))return
	weapons=cloneWeaponCatalog()
	for(const id of ids)edits.set(id,baseFor(id))
	original=false;store();update();fit()
}
$('original').onclick=()=>{original=!original;update()}
$('reference').onchange=e=>{reference=+e.target.value;if(mode!=='skirmish')mode='pair';else resetSkirmish();update();fit()}
for(const btn of document.querySelectorAll('[data-mode]')){
	btn.onclick=()=>{mode=btn.dataset.mode;if(mode==='skirmish')resetSkirmish();update();fit()}
}
function update(){
	const value=edits.get(selected),shown=original?baseFor(selected):value
	$('name').textContent=name(selected)
	$('category').textContent=faction(selected)+' / '+String(selected).padStart(2,'0')
	$('size').textContent=(displaySize(selected)*shown.scale/100).toFixed(2)+' game units · '+(vertical(selected)?'height':'length')
	for(const k of sliderFields)$(k).value=$(k+'Value').value=shown[k]
	for(const k of loadoutFields)$(k).value=shown[k]
	const cat=original?weaponCatalog:weapons
	const pw=resolveWeapon('phasers',shown.phaserType,cat)
	const tw=resolveWeapon('torpedoes',shown.torpedoType,cat)
	const dw=resolveWeapon('disruptors',shown.disruptorType,cat)
	const lines=[]
	if(pw.on)lines.push(pw.name+': '+pw.shieldDmg+' sh / '+pw.hullDmg+' hu · r'+pw.range)
	if(tw.on)lines.push(tw.name+': '+tw.shieldDmg+' sh / '+tw.hullDmg+' hu · r'+tw.range+' ('+shown.torpCap+' torps)')
	if(dw.on)lines.push(dw.name+': '+dw.shieldDmg+' sh / '+dw.hullDmg+' hu · r'+dw.range)
	$('loadoutSummary').textContent=lines.length?lines.join('  |  '):'Unarmed'
	updateWeaponEditor()
	const showRep=isYard(selected)
	$('repRow').hidden=!showRep
	if(showRep){
		const title=federation(selected)?'Reputation unlock':'Latinum price'
		$('priceLabel').textContent=title
		$('repValue').setAttribute('aria-label',title)
		const repVal=shown.rep
		$('rep').value=clamp(repVal,+$('rep').min,+$('rep').max)
		$('repValue').value=repVal
	}
	$('skirmishHud').hidden=mode!=='skirmish'
	$('pairSepWrap').hidden=mode!=='pair'
	$('pairSep').value=pairSep
	$('pairSepVal').textContent=pairSep+'%'
	$('pairOverlap').setAttribute('aria-pressed',String(pairSep===0))
	$('original').setAttribute('aria-pressed',String(original))
	$('original').textContent=original?'Show edits':'Original'
	$('changed').textContent=ids.filter(changed).length+' modified'
	for(const b of document.querySelectorAll('[data-mode]'))b.setAttribute('aria-pressed',String(mode===b.dataset.mode))
	$('reference').value=reference
	for(const opt of $('reference').options)opt.disabled=+opt.value===selected
	for(const [id,b] of buttons){
		b.setAttribute('aria-current',String(id===selected))
		b.classList.toggle('changed',changed(id))
		b.lastElementChild.textContent=(changed(id)?'• ':'')+edits.get(id).scale+'%'
	}
	draw()
}

const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,2200),sun=lightScene(scene)
const fxGroup=new T.Group();scene.add(fxGroup)
const beamGeo=new T.CylinderGeometry(.22,.22,1,6,1,true)
const skirmish={running:false,speed:1,time:0,winner:null,fighters:[],beams:[],torps:[],flashes:[],lastNow:0}
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
function fighterStats(id,side,x,angle){
	const s=effective(id),size=displaySize(id)*s.scale/100
	const cat=original&&id===selected?weaponCatalog:weapons
	const pw=resolveWeapon('phasers',s.phaserType,cat)
	const tw=resolveWeapon('torpedoes',s.torpedoType,cat)
	const dw=resolveWeapon('disruptors',s.disruptorType,cat)
	return {
		side,id,name:name(id),x,z:0,angle,size,speed:s.speed,hp:s.hull,maxHp:s.hull,shield:s.shield,maxShield:s.shield,
		powerBars:s.powerBars,alloc:defaultAllocation(s.powerBars),lostPower:0,powerDelay:0,
		ammo:s.torpCap,maxAmmo:s.torpCap,
		hasPhaser:pw.on,phaserShield:pw.shieldDmg,phaserHull:pw.hullDmg,phaserRange:pw.range,
		hasTorpedo:tw.on,torpedoShield:tw.shieldDmg,torpedoHull:tw.hullDmg,torpedoRange:tw.range,
		hasDisruptor:dw.on,disruptorShield:dw.shieldDmg,disruptorHull:dw.hullDmg,disruptorRange:dw.range,
		delay:0,phaserCd:.4+(side==='B'?.25:0),torpCd:1.2+(side==='B'?.4:0),disruptorCd:.55+(side==='B'?.3:0),sign:side==='A'?1:-1
	}
}
function resetSkirmish(){
	const sizeA=displaySize(selected)*effective(selected).scale/100
	const sizeB=displaySize(reference)*effective(reference).scale/100
	const half=Math.max(48,(sizeA+sizeB)*1.35)
	skirmish.fighters=[fighterStats(selected,'A',-half,Math.PI/2),fighterStats(reference,'B',half,-Math.PI/2)]
	skirmish.beams=[];skirmish.torps=[];skirmish.flashes=[]
	skirmish.time=0;skirmish.winner=null;skirmish.running=true;skirmish.lastNow=0
	updateSkirmishHud();draw()
}
function applySkirmishDamage(shooter,target,shieldDmg,hullDmg){
	if(target.hp<=0||(shieldDmg<=0&&hullDmg<=0))return
	let absorbed=0,hullHit=0
	if(target.shield>0){
		if(shieldDmg<=target.shield){target.shield-=shieldDmg;absorbed=shieldDmg}
		else{
			const spill=shieldDmg>0?(shieldDmg-target.shield)/shieldDmg:1
			absorbed=target.shield;target.shield=0;hullHit=hullDmg*spill
			target.hp=Math.max(0,target.hp-hullHit)
		}
	}else{
		hullHit=hullDmg
		target.hp=Math.max(0,target.hp-hullHit)
	}
	target.delay=5
	target.lostPower=Math.min(target.powerBars,target.lostPower+Math.max(.35,(absorbed+hullHit)*.024))
	target.powerDelay=4
	skirmish.flashes.push({x:target.x,z:target.z,age:0,life:.35,size:Math.max(3,target.size*.35),color:absorbed>0?0x66dcff:0xffa94d})
	if(target.hp<=0){
		skirmish.flashes.push({x:target.x,z:target.z,age:0,life:.9,size:Math.max(9,target.size*1.3),color:0xff7b36})
		skirmish.winner=shooter.side
		skirmish.running=false
	}
}
function stepSkirmish(dt){
	if(!skirmish.running||skirmish.fighters.length<2)return
	const [a,b]=skirmish.fighters
	if(a.hp<=0||b.hp<=0){skirmish.running=false;return}
	const armed=f=>(f.hasPhaser&&(f.phaserShield||f.phaserHull))||(f.hasTorpedo&&(f.torpedoShield||f.torpedoHull))||(f.hasDisruptor&&(f.disruptorShield||f.disruptorHull))
	if(!armed(a)&&!armed(b)){skirmish.winner='Draw';skirmish.running=false;return}
	const total=dt*skirmish.speed
	for(let left=total;left>0&&skirmish.running;left-=1/60){
		const h=Math.min(left,1/60)
		skirmish.time+=h
		for(const [me,foe] of [[a,b],[b,a]]){
			me.delay=Math.max(0,me.delay-h)
			me.powerDelay=Math.max(0,me.powerDelay-h)
			if(me.powerDelay<=0&&me.lostPower>0)me.lostPower=Math.max(0,me.lostPower-h*.28)
			const eff=effectivePower(me.alloc,me.lostPower),pf=powerFactors(eff)
			me.phaserCd=Math.max(0,me.phaserCd-h*pf.weaponReload)
			me.torpCd=Math.max(0,me.torpCd-h*pf.weaponReload)
			me.disruptorCd=Math.max(0,me.disruptorCd-h*pf.weaponReload)
			if(me.delay<=0&&me.shield<me.maxShield)me.shield=Math.min(me.maxShield,me.shield+Math.max(4,me.maxShield*.06)*pf.shieldRegen*h)
			const dx=foe.x-me.x,dz=foe.z-me.z,d=Math.hypot(dx,dz)
			const aim=Math.atan2(dx,dz)
			if(me.speed>0){
				const prefer=Math.max(24,(me.size+foe.size)*.9)
				const strafe=me.hasDisruptor&&!me.hasPhaser?0:me.sign*clamp((prefer-d)*.045,0,1.55)
				const desired=aim+strafe
				me.angle+=clamp(wrap(desired-me.angle),-h*2.2*pf.engineTurn,h*2.2*pf.engineTurn)
				me.x+=Math.sin(me.angle)*me.speed*pf.engineSpeed*h
				me.z+=Math.cos(me.angle)*me.speed*pf.engineSpeed*h
			}else{
				me.angle+=clamp(wrap(aim-me.angle),-h*.5*pf.engineTurn,h*.5*pf.engineTurn)
			}
			const pRange=me.phaserRange*pf.weaponRange,tRange=me.torpedoRange*pf.weaponRange,dRange=me.disruptorRange*pf.weaponRange
			if(me.hasPhaser&&(me.phaserShield||me.phaserHull)&&me.phaserCd<=0&&d<=pRange){
				me.phaserCd=.85
				skirmish.beams.push({ax:me.x,az:me.z,bx:foe.x,bz:foe.z,color:me.side==='A'?0xff9b3d:0x52ff7a,age:0,life:.18})
				applySkirmishDamage(me,foe,me.phaserShield*pf.weaponDamage,me.phaserHull*pf.weaponDamage)
				if(!skirmish.running)break
			}
			if(me.hasDisruptor&&(me.disruptorShield||me.disruptorHull)&&me.disruptorCd<=0&&d<=dRange&&Math.abs(wrap(aim-me.angle))<.4){
				me.disruptorCd=.9
				skirmish.torps.push({kind:'disruptor',x:me.x,z:me.z,angle:me.angle,travel:0,maxRange:dRange,shooter:me,target:foe,
					shieldDmg:me.disruptorShield*pf.weaponDamage,hullDmg:me.disruptorHull*pf.weaponDamage,color:0x4dff88})
			}
			if(me.hasTorpedo&&me.ammo>0&&(me.torpedoShield||me.torpedoHull)&&me.torpCd<=0&&d<=tRange){
				me.torpCd=2.8;me.ammo--
				skirmish.torps.push({kind:'torpedo',x:me.x,z:me.z,shooter:me,target:foe,
					shieldDmg:me.torpedoShield*pf.weaponDamage,hullDmg:me.torpedoHull*pf.weaponDamage,color:me.side==='A'?0xff6b3d:0x42ffb8})
			}
		}
		if(!skirmish.running)break
		const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz)||.001,minSep=(a.size+b.size)*.62
		if(d<minSep){
			const push=(minSep-d)/2,nx=dx/d,nz=dz/d
			const ma=a.speed>0?(b.speed>0?.5:1):0,mb=1-ma
			a.x-=nx*push*ma*2;a.z-=nz*push*ma*2;b.x+=nx*push*mb*2;b.z+=nz*push*mb*2
		}
		for(const t of [...skirmish.torps]){
			if(t.kind==='disruptor'){
				const step=110*h
				t.x+=Math.sin(t.angle)*step;t.z+=Math.cos(t.angle)*step;t.travel+=step
				const td=Math.hypot(t.target.x-t.x,t.target.z-t.z)
				if(t.target.hp<=0||td<=Math.max(4,t.target.size*.45)||t.travel>=t.maxRange){
					skirmish.torps.splice(skirmish.torps.indexOf(t),1)
					if(t.target.hp>0&&td<=Math.max(4,t.target.size*.45))applySkirmishDamage(t.shooter,t.target,t.shieldDmg,t.hullDmg)
				}
				continue
			}
			const tx=t.target.x-t.x,tz=t.target.z-t.z,td=Math.hypot(tx,tz)
			if(t.target.hp<=0||td<=Math.max(3,t.target.size*.35)){
				skirmish.torps.splice(skirmish.torps.indexOf(t),1)
				if(t.target.hp>0)applySkirmishDamage(t.shooter,t.target,t.shieldDmg,t.hullDmg)
			}else{
				const step=Math.min(td,65*h)
				t.x+=tx/td*step;t.z+=tz/td*step
			}
		}
		for(const beam of skirmish.beams)beam.age+=h
		skirmish.beams=skirmish.beams.filter(x=>x.age<x.life)
		for(const fl of skirmish.flashes)fl.age+=h
		skirmish.flashes=skirmish.flashes.filter(x=>x.age<x.life)
		if(skirmish.time>=180){skirmish.winner='Draw';skirmish.running=false}
	}
	updateSkirmishHud()
}
function updateSkirmishHud(){
	if(skirmish.fighters.length<2)return
	for(const f of skirmish.fighters){
		const s=f.side,eff=effectivePower(f.alloc,f.lostPower)
		$('skName'+s).textContent=f.name
		$('skShText'+s).textContent=Math.ceil(f.shield)+' / '+f.maxShield
		$('skHuText'+s).textContent=Math.ceil(f.hp)+' / '+f.maxHp
		$('skShBar'+s).style.width=(f.maxShield?f.shield/f.maxShield*100:0)+'%'
		$('skHuBar'+s).style.width=(f.maxHp?f.hp/f.maxHp*100:0)+'%'
		$('skPwr'+s).textContent='PWR '+f.powerBars+' · S:'+eff.s+'/'+f.alloc.s+' W:'+eff.w+'/'+f.alloc.w+' E:'+eff.e+'/'+f.alloc.e
	}
	$('skirmishToggle').textContent=skirmish.running?'Pause':skirmish.winner?'Rematch':'Resume'
	$('skirmishSpeed').textContent=skirmish.speed+'x'
	const [a,b]=skirmish.fighters
	$('skirmishStatus').textContent=skirmish.winner==='Draw'
		?'Draw · '+skirmish.time.toFixed(1)+'s'
		:skirmish.winner
			?(skirmish.winner==='A'?a:b).name+' wins · '+skirmish.time.toFixed(1)+'s'
			:'Battle · '+skirmish.time.toFixed(1)+'s'
}
$('skirmishToggle').onclick=()=>{
	if(skirmish.winner)resetSkirmish()
	else{skirmish.running=!skirmish.running;skirmish.lastNow=0;updateSkirmishHud();draw()}
}
$('skirmishReset').onclick=()=>resetSkirmish()
$('skirmishSpeed').onclick=()=>{skirmish.speed=skirmish.speed===1?2:skirmish.speed===2?4:1;updateSkirmishHud()}
const canvas=$('display'),stage=$('stage')
let renderer
try{renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true})}
catch(err){$('message').textContent='WebGL 2 is required. Enable hardware acceleration and reopen this file.';throw err}
renderer.setPixelRatio(Math.min(2,devicePixelRatio))
renderer.setClearColor(0,0)
canvas.addEventListener('webglcontextlost',()=>{$('message').textContent='Graphics context lost. Reopen the file to reload the fleet.'})
$('light').onchange=e=>{sun.color.set([0xffdfbd,0xb4e7ff,0xf9ceff][+e.target.value]);draw()}
$('view').onchange=e=>{angle=+e.target.value;yaw=angle===0?Math.PI/2:angle===30?Math.PI*.8:Math.PI;draw()}
function effective(id){return original&&id===selected?baseFor(id):edits.get(id)}
function fit(){
	w=stage.clientWidth;h=stage.clientHeight
	if(!w||!h)return
	renderer.setSize(w,h,false)
	mag=1;dx=dy=0
	if(mode==='skirmish'){
		const sizeA=displaySize(selected)*effective(selected).scale/100
		const sizeB=displaySize(reference)*effective(reference).scale/100
		const span=Math.max(150,(sizeA+sizeB)*4.2)
		units=Math.max(.15,Math.min(w,h)/span*.85)
		layout=[];$('labels').replaceChildren();labels.clear()
		if(skirmish.fighters.length<2)resetSkirmish()
		draw();return
	}
	const list=mode==='fleet'?ids:mode==='pair'?[selected,reference]:[selected]
	const cols=mode==='fleet'?(w<h?4:6):list.length
	const rows=Math.ceil(list.length/cols)
	const widths=Array(cols).fill(0),heights=Array(rows).fill(0)
	const sizes=list.map(id=>{
		const ext=models.get(id)?.obj.userData.extents
		return Math.max(displaySize(id),...(ext||[]))*effective(id).scale/100
	})
	const largest=Math.max(...sizes)
	for(let i=0;i<list.length;i++){
		const col=i%cols,row=Math.floor(i/cols)
		const size=mode==='fleet'?Math.max(sizes[i],largest*.24):sizes[i]
		widths[col]=Math.max(widths[col],size)
		heights[row]=Math.max(heights[row],size)
	}
	const sum=l=>l.reduce((a,b)=>a+b,0)
	const labelSpace=mode==='fleet'?Math.min(25,h*.35/rows):44
	const gap=mode==='fleet'?4:16
	units=Math.max(.15,Math.min((w-gap*(cols+1))/sum(widths),(h-rows*labelSpace-28)/sum(heights))*.86)
	const cells=(l,space,total)=>{
		const rest=(total-sum(l)*units-l.length*space)/l.length
		let start=0
		return l.map(size=>{const length=size*units+rest+space;start+=length;return start-length/2-space/2-total/2})
	}
	const x=cells(widths,0,w),y=cells(heights,labelSpace,h)
	layout=list.map((id,i)=>({id,x:x[i%cols],y:y[Math.floor(i/cols)],offset:heights[Math.floor(i/cols)]*units*.51}))
	$('labels').replaceChildren();labels.clear()
	for(const item of layout){
		const b=document.createElement('button')
		b.onclick=()=>{if(mode==='fleet'&&item.id===selected){mode='pair';update();fit()}else select(item.id)}
		labels.set(item.id,b);$('labels').append(b)
	}
	draw()
}
function draw(){
	if(!frame)frame=requestAnimationFrame(render)
}
function clearFx(){
	for(const c of [...fxGroup.children]){
		fxGroup.remove(c)
		if(c.material&&!c.userData.shared)c.material.dispose()
	}
}
function render(now=0){
	frame=0
	if(!w||!h)return
	clearFx()
	const px=units*mag,a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a)
	camera.position.set(0,1000*s,1000*c);camera.up.set(0,c,-s);camera.lookAt(0,0,0)
	camera.left=-w/2/px;camera.right=-camera.left;camera.top=h/2/px;camera.bottom=-camera.top
	camera.updateProjectionMatrix()
	for(const {obj} of models.values())obj.visible=false
	if(mode==='skirmish'){
		if(skirmish.running){
			const dt=skirmish.lastNow?Math.min(.05,(now-skirmish.lastNow)*.001):1/60
			skirmish.lastNow=now
			stepSkirmish(dt)
		}
		const [fa,fb]=skirmish.fighters
		const cx=fa&&fb?(fa.x+fb.x)/2:0,cz=fa&&fb?(fa.z+fb.z)/2:0
		const offX=dx/px,offZ=dy/px
		for(const f of skirmish.fighters){
			const entry=models.get(f.id)
			if(!entry||f.hp<=0)continue
			const {obj,materials,finish}=entry,{scale,rot,dark,reflect,shine,contrast}=effective(f.id)
			obj.visible=true;obj.scale.setScalar(scale/100)
			obj.position.set(f.x-cx+offX,0,f.z-cz+offZ);obj.rotation.y=f.angle+rot*Math.PI/180
			finish.fleetFinish.value.set(reflect/100,shine/100,contrast/100)
			const tint=Math.pow(1-dark/100,2.2)
			for(const [m,base] of materials)m.color.copy(base).multiplyScalar(tint)
		}
		const up=new T.Vector3(0,1,0),dir=new T.Vector3()
		for(const b of skirmish.beams){
			const ax=b.ax-cx+offX,az=b.az-cz+offZ,bx=b.bx-cx+offX,bz=b.bz-cz+offZ
			dir.set(bx-ax,0,bz-az)
			const len=dir.length()
			if(len<.1)continue
			const m=new T.Mesh(beamGeo,new T.MeshBasicMaterial({color:b.color,transparent:true,opacity:1-b.age/b.life}))
			m.position.set((ax+bx)/2,0,(az+bz)/2);m.scale.set(1,len,1)
			m.quaternion.setFromUnitVectors(up,dir.divideScalar(len))
			fxGroup.add(m)
		}
		for(const t of skirmish.torps){
			const sp=flare(t.color,5.5)
			sp.position.set(t.x-cx+offX,0,t.z-cz+offZ)
			fxGroup.add(sp)
		}
		for(const fl of skirmish.flashes){
			const sp=flare(fl.color,fl.size*(.6+fl.age/fl.life*1.2))
			sp.material.opacity=1-fl.age/fl.life
			sp.position.set(fl.x-cx+offX,0,fl.z-cz+offZ)
			fxGroup.add(sp)
		}
		renderer.render(scene,camera)
		$('zoom').textContent=Math.round(mag*100)+'%'
		const bar=10**Math.floor(Math.log10(130/px))
		const length=[5,2,1].find(k=>k*bar*px<=130)*bar
		$('scaleBar').style.width=length*px+'px';$('scaleBar').textContent=+length.toPrecision(3)+' u'
		$('grid').style.backgroundSize=length*px/2+'px '+length*px/2+'px'
		$('grid').style.backgroundPosition=(w/2+dx)+'px '+(h/2+dy)+'px'
		if(skirmish.running)draw()
		return
	}
	for(let li=0;li<layout.length;li++){
		const item=layout[li]
		const id=item.id,sepScale=mode==='pair'?pairSep/100:1,x=item.x*sepScale*mag+dx,y=item.y*mag+dy
		const tag=labels.get(id),entry=models.get(id)
		tag.classList.toggle('active',id===selected)
		tag.textContent=(mode==='fleet'&&w*mag<810?String(id).padStart(2,'0'):name(id))+(entry?'':' …')
		tag.title=name(id)
		const lblStagger=mode==='pair'&&pairSep<45?(li===0?0:24):0
		tag.style.left=w/2+x+'px';tag.style.top=h/2+y+item.offset*mag+(mode==='fleet'?10:20)+lblStagger+'px'
		if(!entry)continue
		const {obj,materials,finish}=entry,{scale,rot,dark,reflect,shine,contrast}=effective(id)
		obj.visible=true;obj.scale.setScalar(scale/100)
		obj.position.set(x/px,-y*c/px,y*s/px);obj.rotation.y=yaw+rot*Math.PI/180
		finish.fleetFinish.value.set(reflect/100,shine/100,contrast/100)
		const tint=Math.pow(1-dark/100,2.2)
		for(const [m,base] of materials)m.color.copy(base).multiplyScalar(tint)
	}
	renderer.render(scene,camera)
	$('zoom').textContent=Math.round(mag*100)+'%'
	const bar=10**Math.floor(Math.log10(130/px))
	const length=[5,2,1].find(k=>k*bar*px<=130)*bar
	$('scaleBar').style.width=length*px+'px';$('scaleBar').textContent=+length.toPrecision(3)+' u'
	$('grid').style.backgroundSize=length*px/2+'px '+length*px/2+'px'
	$('grid').style.backgroundPosition=(w/2+dx)+'px '+(h/2+dy)+'px'
}
function zoom(k,x=0,y=0){
	const next=clamp(mag*k,.15,24)
	dx=x+(dx-x)*next/mag;dy=y+(dy-y)*next/mag;mag=next;draw()
}
$('minus').onclick=()=>zoom(.8);$('plus').onclick=()=>zoom(1.25);$('fit').onclick=fit
$('pairSep').oninput=e=>{
	pairSep=clamp(Math.round(+e.target.value),0,150)
	$('pairSepVal').textContent=pairSep+'%'
	$('pairOverlap').setAttribute('aria-pressed',String(pairSep===0))
	draw()
}
$('pairOverlap').onclick=()=>{
	pairSep=pairSep===0?100:0
	$('pairSep').value=pairSep
	$('pairSepVal').textContent=pairSep+'%'
	$('pairOverlap').setAttribute('aria-pressed',String(pairSep===0))
	draw()
}
$('pan').onclick=()=>{pan=!pan;$('pan').setAttribute('aria-pressed',String(pan))}
canvas.onwheel=e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*.0015),e.offsetX-w/2,e.offsetY-h/2)}
canvas.oncontextmenu=e=>e.preventDefault()
canvas.onpointerdown=e=>{
	if(drag)return
	canvas.setPointerCapture(e.pointerId)
	drag={id:e.pointerId,x:e.clientX,y:e.clientY,pan:pan||e.shiftKey||e.button!==0,moved:0}
}
canvas.onpointermove=e=>{
	if(!drag||drag.id!==e.pointerId)return
	const x=e.clientX-drag.x,y=e.clientY-drag.y
	drag.x=e.clientX;drag.y=e.clientY;drag.moved+=Math.abs(x)+Math.abs(y)
	if(drag.pan){dx+=x;dy+=y}else{yaw+=x*.012;angle=clamp(angle+y*.4,-90,90);$('view').selectedIndex=-1}
	draw()
}
canvas.onpointerup=e=>{
	if(!drag||drag.id!==e.pointerId)return
	if(drag.moved<5&&mode!=='single'){
		const distance=t=>Math.hypot(e.offsetX-w/2-dx-t.x*mag,e.offsetY-h/2-dy-t.y*mag)
		const item=layout.slice().sort((a,b)=>distance(a)-distance(b))[0]
		if(item&&distance(item)<Math.max(19,displaySize(item.id)*effective(item.id).scale/100*units*mag*.7))select(item.id)
	}
	drag=null
}
canvas.onlostpointercapture=canvas.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null}
new ResizeObserver(fit).observe(stage)
update();fit()
// Apply the three finish adjustments before lighting. Emissive maps, decals
// and window overlays remain independent. All controls are neutral at zero.
function finishMaterial(m,uniforms){
	if(!m.isMeshStandardMaterial)return
	const prev=m.onBeforeCompile,prevKey=m.customProgramCacheKey
	m.onBeforeCompile=(shader,renderer)=>{
		Object.assign(shader.uniforms,uniforms)
		shader.fragmentShader='uniform vec3 fleetFinish;\n'+shader.fragmentShader
			.replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
				float shineTarget = fleetFinish.y < 0.0 ? 1.0 : 0.055;
				roughnessFactor = mix(roughnessFactor, shineTarget, abs(fleetFinish.y));
				if (fleetFinish.z != 0.0) {
					vec3 surface = sqrt(max(diffuseColor.rgb,vec3(0.0)));
					surface = max(vec3(0.0), (surface - 0.42) * exp2(fleetFinish.z * 1.65) + 0.42);
					diffuseColor.rgb = surface * surface;
				}`)
			.replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
				float reflectance = fleetFinish.x > 0.0 ? exp2(3.0 * fleetFinish.x) : 1.0 + fleetFinish.x;
				material.specularColor = min(vec3(1.0), material.specularColor * reflectance);
				material.specularF90 *= min(1.0, reflectance);`)
		if(prev&&prev!==T.Material.prototype.onBeforeCompile)prev.call(m,shader,renderer)
	}
	m.customProgramCacheKey=()=>(prevKey?prevKey.call(m)+'|':'')+'meridian-finish-1'
}
// Cap large texture previews so the entire fleet can reside on one GPU.
async function prepare(id){
	await loadShips([id])
	const finish={fleetFinish:{value:new T.Vector3()}}
	const obj=makeShip(id,displaySize(id)),materials=new Map(),sources=new Set()
	obj.traverse(mesh=>{
		if(!mesh.isMesh)return
		const m=mesh.material
		if(!m.transparent&&m.color&&!materials.has(m)){
			materials.set(m,m.color.clone());finishMaterial(m,finish)
		}
		for(const t of Object.values(m))if(t?.isTexture)sources.add(t.source)
	})
	for(const source of sources){
		const im=source.data
		const k=1024/Math.max(im.width,im.height)
		if(k>=1||!window.createImageBitmap)continue
		try{
			source.data=await createImageBitmap(im,{resizeWidth:Math.max(1,Math.round(im.width*k)),resizeHeight:Math.max(1,Math.round(im.height*k)),resizeQuality:'high'})
			im.close?.()
		}catch{}
	}
	models.set(id,{obj,materials,finish});scene.add(obj)
}
const queue=[...new Set([selected,reference,...ids])]
async function load(){
	while(queue.length){
		const priority=queue.includes(selected)?selected:queue.includes(reference)?reference:queue[0]
		queue.splice(queue.indexOf(priority),1)
		try{await prepare(priority)}
		catch(err){failures.push(name(priority));console.error(name(priority),err)}
		$('loaded').textContent=models.size+' / '+ids.length
		$('progress').style.width=(1-queue.length/ids.length)*100+'%'
		if(priority===selected||priority===reference||mode==='fleet')draw()
		if(models.size===1)$('message').textContent=''
		await new Promise(r=>setTimeout(r,0))
	}
	$('progress').hidden=true
	if(failures.length)$('message').textContent='Failed to load '+failures.join(', ')
}
load()
