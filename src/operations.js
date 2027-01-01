import {episodes,calls,anomaly} from './episodes.js'
import {systems} from './galaxy.js'
import {defaultShipStats} from './combat-stats.js'
import {classes} from './catalog.js'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const side=id=>id>0&&id<=calls.length
const rift=id=>id>calls.length
const riftId=sector=>calls.length+1+sector
export function campaign(s){
	if(!s.voyage){
		s.voyage={active:0,records:{0:{step:0}},flags:{},decisions:[],inbox:[],samples:{},rescued:0}
		s.chapter=0
		s.ending=s.epilogue=''
	}
	return s.voyage
}
export function episode(s,id=s.voyage.active){
	if(id===0)return episodes[s.chapter]
	if(side(id))return calls[id-1]
	if(rift(id)){
		const sector=id-calls.length-1
		return anomaly(sector,s.voyage.samples[sector]||0)
	}
}
const state=s=>s.voyage.records[s.voyage.active]
function resolve(s,step){
	if(step?.routes)return step.routes[s.voyage.flags.home??0]
	if(step?.flag)return s.voyage.flags[step.flag]?step.yes:step.no
	return step
}
export function requiredCall(s){
	const v=s.voyage
	const id=resolve(s,episodes[s.chapter]?.steps[v.records[0].step])?.requires
	return id&&!v.records[id]?.done?id:null
}
export function objective(s,id=s.voyage.active){
	const rec=s.voyage.records[id]
	if(!rec||rec.done)return null
	const step=resolve(s,episode(s,id)?.steps[rec.step])
	if(id===0&&requiredCall(s)){
		const e=calls[step.requires-1]
		return {kind:'support',sector:e.sector,title:e.title,brief:e.summary,requires:step.requires}
	}
	return step
}
export function options(s){
	const o=objective(s)
	if(o?.kind!=='choice')return []
	const f=s.voyage.flags
	return o.key==='home'&&(f.accord!==0||f.voice!==0)?o.options.slice(0,2):o.options
}
// Evidence and allies can break specific attack orders even at full hull.
export function leverage(s,t){
	if(!t?.hostile||!t.operation||s.voyage.active!==0)return null
	const f=s.voyage.flags
	if(s.chapter===7&&t.type===44&&f.cloak===1)return ['Transmit Sella’s clearance','We have no quarrel with the Senate. Authenticate that seal and we will leave the treaty ship alone.']
	if(s.chapter===14&&t.type===11&&f.accord===0)return ['Send the ceasefire code','We were told the treaty talks failed. If you have the countersign from Khitomer, send it now.']
	if(s.chapter===15&&t.type===12&&f.voice===0)return ['Open the passenger channel','Venn said those ships were carrying weapons. Put their captain on this channel. If I see civilians, I will withdraw.']
	return null
}
export function reinforcements(s){
	const v=s.voyage,f=v.flags
	if(v.active!==0)return []
	switch(s.chapter){
		case 7:return f.ice===0?[10]:[]
		case 14:return f.annex===0?[29]:[]
		case 15:return [...(f.roll===0?[14]:[]),...(f.annex===1?[31]:[])]
		default:return []
	}
}
// Load every type that can enter the scene without a warp, including inbox switches.
export function missionShipIds(s){
	const ids=new Set()
	function collect(o){
		if(o.routes){o.routes.forEach(collect);return}
		if(o.flag){collect(o.yes);collect(o.no);return}
		if(o.sector!==s.sector)return
		for(const id of [o.ship,o.type,...(o.waves||[]).flat()])if(id!=null)ids.add(id)
	}
	// Only follow consecutive local orders. Warp loads the next sector's assets.
	const v=s.voyage
	for(let chapter=s.chapter;chapter<episodes.length;chapter++){
		const steps=episodes[chapter].steps.slice(chapter===s.chapter?v.records[0].step:0)
		let leaves=false
		for(const step of steps){
			if(resolve(s,step).sector!==s.sector){leaves=true;break}
			collect(step)
		}
		if(leaves)break
	}
	for(const [i,e] of calls.entries())if(!v.records[i+1]?.done)e.steps.forEach(collect)
	if(s.sector===12&&s.chapter===7)ids.add(10)
	if(s.sector===0&&s.chapter===14)ids.add(29)
	if(s.sector===13&&s.chapter===15){ids.add(14);ids.add(31)}
	return [...ids]
}
const fleets={5:4,6:4,7:2,11:4,12:5,14:1,16:2,17:7,43:4,44:5}
const names={28:'USS Tern',4:'USS Solace',10:'IGV Kumari',13:'VSS Talan',14:'Bajoran tender',16:'CDS Vetar',29:'USS Accord',31:'USS Peregrine',33:'USS Sanctuary',43:'Khar’s Oath'}
function ship(type,x,z,serial,hostile=false){
	const st=defaultShipStats(type),faction=fleets[type]??0
	const hp=hostile?st.hull:Math.max(185,st.hull),shield=hostile?st.shield:Math.max(105,st.shield)
	const captain=hostile?['Tal','Rusk','Kesh','Var','Rell'][serial%5]:({4:'Rin Vos',10:'Tarel',14:'Mira Tor',16:'Vetar',43:'Korath'}[type]||'A. Chen')
	return {type,x,z,serial,hostile,faction,captain,operation:true,angle:0,hit:0,sign:serial%2?-1:1,
		hp,max:hp,shield,limit:shield,ammo:st.torpedoCapacity,cool:2,torpCd:4,delay:0,
		name:hostile?classes[type][0]+' · '+captain:names[type]||classes[type][0]}
}
const token=(x,z,name,kind='beacon')=>({operation:true,x,z,name,kind,hit:0,angle:0})
const live=f=>f.actors.filter(t=>t.hostile&&t.hp>0)
function detach(g){
	for(const k of ['allies','enemies','drops'])g[k]=g[k].filter(t=>!t.operation)
	g.shots=g.shots.filter(t=>!t.target?.operation&&!t.shooter?.operation)
	if(g.auto?.operation)g.auto=null
	if(g.target?.operation)g.select(g.enemies[0]||g.port||g.bodies[0])
	g.convoy=g.marker=g.field=null
	g.scanTime=0
	g.scanning=false
	g.formation=false
}
function createField(s,o){
	const v=s.voyage,a=(s.sector*2.37+state(s).step*1.78+v.active*.82+s.chapter*.46)
	// Keep escorts on a clear lateral lane. The fixed port and its collision
	// envelope occupy the equatorial belt, even in occupied systems.
	const lane=o.kind==='escort'
	const x=lane?(s.sector%2?-185:185):Math.round(180*Math.sin(a))
	const z=lane?(s.sector%3?174:-180):Math.round(208*Math.cos(a))
	const f={x,z,actors:[],marks:[],wave:0,next:0,progress:0,scan:0,clock:0,lock:0,
		left:(o.seconds||0)+(v.flags.voice===1?25:0)+(v.flags.race===1?15:0)}
	if(o.ship){
		const escort=o.kind==='escort'
		const t=ship(o.ship,x,z,20)
		t.protect=true
		if(v.active===0&&s.chapter===15&&o.ship===14){t.name='Kestrel';t.captain='Mira Tor'}
		if(v.active===0&&s.chapter===2){t.name='CDS Archivist';t.captain='Daro'}
		if(v.flags.accord===1)t.limit+=55
		if(v.flags.letter===0)t.limit+=15
		if(v.flags.song===1)t.limit+=15
		t.shield=t.limit
		f.actors.push(t)
		if(escort)f.exit={x:-x*.72,z}
	}
	if(o.kind==='scan'||o.kind==='mines'||o.kind==='rescue'){
		for(let i=0;i<o.count;i++){
			const phi=a+i*6.283/o.count,r=o.kind==='rescue'?50:76
			const mark=token(x+Math.sin(phi)*r,z+Math.cos(phi)*r,
				(o.kind==='rescue'?'Escape pod':o.kind==='mines'?'Proximity mine':'Sensor node')+' '+(i+1),o.kind==='rescue'?'pod':'beacon')
			if(o.kind==='mines')Object.assign(mark,{kind:'mine',hostile:true,hp:4,max:4,shield:0,limit:1})
			mark.field=o.field
			f.marks.push(mark)
		}
	}
	if(o.kind==='hunt'||o.kind==='strike'){
		const t=token(x,z,o.kind==='hunt'?'Cloak distortion':'Intercept point')
		t.field=o.kind
		f.marks.push(t)
	}
	return f
}
export function setup(g){
	detach(g)
	const s=g.save,o=objective(s)
	if(g.incomingSector!==s.sector){g.incomingAt=0;g.incomingSector=s.sector}
	const needed=requiredCall(s)
	if(needed&&!s.voyage.inbox.includes(needed))s.voyage.inbox.push(needed)
	if(!o||o.kind==='support'||o.sector!==s.sector||state(s).failed)return
	const f=g.field=state(s).field??=createField(s,o)
	for(const t of f.actors)if(t.hp>0&&!t.hidden){
		if(t.protect)g.convoy=t
		;(t.hostile?g.enemies:g.allies).push(t)
	}
	g.drops.push(...f.marks)
	g.marker=f.marks[0]
	g.scanTime=f.scan*2
	g.formation=!!g.convoy?.departed
}
export function track(g,id){
	const s=g.save,v=s.voyage
	if(id!==0&&id!==-1&&!v.inbox.includes(id)||v.records[id]?.done)return
	v.active=id
	if(id>=0)v.records[id]??={step:0}
	g.auto=null
	setup(g)
	g.store()
}
export function retry(g){
	if(!g.field&&!state(g.save)?.failed)return
	const rec=state(g.save)
	delete rec.failed
	delete rec.field
	setup(g)
	g.store()
}
function fail(g,message){
	const rec=state(g.save)
	rec.failed=message
	detach(g)
	g.log(message)
	g.transmit('shah','Objective lost · Open Log to retry',message+' We can regroup at the start of this objective.')
	g.store()
}
export function missionTarget(g){
	const s=g.save,o=objective(s),f=g.field
	if(!f)return null
	if(o.kind==='away')return g.bodies[o.param]
	if(o.kind==='siege')return g.enemies.find(t=>t.raider)
	if(f.marks.length)return [...f.marks].sort((a,b)=>distance(a,g.player)-distance(b,g.player))[0]
	return live(f).find(t=>!t.hidden)||g.convoy
}
export function locate(g){
	const t=missionTarget(g)
	if(!t)return
	g.engaged=true
	g.select(t)
	if(t.kind==='beacon'&&objective(g.save).kind==='scan'&&distance(t,g.player)<=20)return g.beginScan(t)
	if(t===g.convoy&&objective(g.save).kind==='escort'&&distance(t,g.player)<50){g.hail();return}
	g.approach(t)
}
function conclusion(s){
	const v=s.voyage,f=v.flags
	s.ending=['The long line','Passengers first','Twelve abreast'][f.home]
	s.epilogue=[
		'The Kestrel passes the last broken mine at half impulse. One by one, eleven more ferries follow. On Deep Space 9, Ilan counts each set of running lights all the way in.',
		'The ferry captains leave their ships with the lights on. The last shuttle brings Mira aboard the Sanctuary carrying a brass plate from the Kestrel. She and Ilan put it above the door of their new home on Bajor.',
		'Mira counts down over the joint channel. Twelve ferries cross the line together as Klingon and Federation pilots hold the flanks. Ilan takes the helm beside her mother for the final approach to Deep Space 9.'
	][f.home]+' All six thousand passengers are safe. Venn faces trial on Cardassia.'+
		(f.vetar?' Vetar takes the stand.':' Vetar’s engineers testify under protection.')+
		(f.omet?' Omet’s patients leave the Solace as free men.':' Starfleet takes custody of Omet and his wounded.')
}
export function advance(g,kind,param){
	const s=g.save,v=s.voyage,id=v.active,rec=state(s),o=objective(s),e=episode(s)
	if(!o||o.kind==='support'||o.kind!==kind||s.sector!==o.sector||rec.failed)return false
	if(kind==='away'&&param!==o.param)return false
	let report=''
	if(kind==='choice'){
		const order=options(s)[param]
		if(!order)return false
		v.flags[o.key]=param
		report=order[1]
		v.decisions.unshift({id,title:e.title,order:order[0],report})
		const bonus={fares:[null,1],grain:[2],nurse:[null,0],race:[0],letter:[null,0],song:[4],papers:[null,5],lens:[null,3]}[o.key]?.[param]
		if(bonus!=null)g.rep(bonus,12)
		if(rift(id)){
			if(param===0)g.rep(g.system.faction,6)
			else {g.player.shield=g.maxShields;g.player.energy=100}
		}
	}
	if(kind==='rescue')v.rescued+=o.count
	g.log(e.title+' · '+o.title+(report?' — '+report:''))
	delete rec.field
	rec.step++
	if(rec.step===e.steps.length){
		g.award(e.reward,e.title)
		g.rep(g.system.faction,4)
		if(id===0){
			rec.step=0
			rec.done=++s.chapter===episodes.length
			if(rec.done)conclusion(s)
		}else{
			rec.done=true
			v.active=0
		}
	}else g.award(125,o.title)
	setup(g)
	const next=objective(s),lead=episode(s)
	const text=next?(next.kind==='support'?next.brief:rec.step===0?lead.summary:next.brief):s.epilogue
	g.result=report||'Orders updated · '+(next?.title||s.ending)
	if(!id&&rec.done)g.emit('ending')
	else g.transmit(report?e.who:next?.kind==='support'?calls[next.requires-1].who:lead?.who||'neris',report?e.title:next?.title||s.ending,report||text)
	g.store()
	return true
}
function wave(g,f,o){
	const group=o.waves[f.wave++],center=g.convoy||f
	if(f.wave===1&&o.kind==='defend'&&!o.finalRoute)reinforcements(g.save).forEach((type,i)=>{
		const ally=ship(type,f.x-48+i*85,f.z+38,25+i)
		ally.support=true
		f.actors.push(ally);g.allies.push(ally)
		g.note(ally.name+' answering your call')
	})
	for(const [i,type] of group.entries()){
		const angle=f.wave*2.4+i*1.65
		const t=ship(type,center.x+Math.sin(angle)*92,center.z+Math.cos(angle)*92,30+f.wave*3+i,true)
		t.angle=angle+Math.PI
		if(g.save.voyage.active===0&&g.save.chapter===15&&i===0&&type===16&&f.wave===o.waves.length){
			t.name='CDS Reckoning';t.captain='Gul Venn';t.flagship=true
		}
		f.actors.push(t);g.enemies.push(t)
	}
	const witness=live(f).find(t=>leverage(g.save,t))
	if(witness)g.transmit('shah','Diplomatic opening · Hail '+witness.name,'Captain, they are willing to listen. '+leverage(g.save,witness)[0]+'.')
	g.emit('alert')
	if(o.kind!=='rescue'&&(!g.target?.hostile||!g.target.hp))g.select(live(f)[0])
	g.note('Attack '+f.wave+' / '+o.waves.length+' · '+group.map(t=>classes[t][0]).join(' + '))
}
export function pulse(g){
	const f=g.field,s=g.save,o=objective(s)
	if(!f||o.kind!=='hunt'||f.lock>0)return
	const mark=f.marks[0]
	if(distance(mark,g.player)>48){g.note('Close to 1.2 km to pulse');return locate(g)}
	const flags=s.voyage.flags
	f.lock=12+(flags.cloak===1?6:0)+(flags.lens===0?4:0)+(flags.papers===0?4:0)
	let t=live(f)[0]
	if(!t){t=ship(o.type,mark.x,mark.z,40+f.progress,true);f.actors.push(t)}
	t.hidden=false
	t.cool=1.7
	g.enemies.push(t)
	g.drops=g.drops.filter(d=>d!==mark);f.marks=[];g.marker=null
	g.select(t)
	g.engaged=true
	g.emit(o.type===44?'romulanReveal':'klingonReveal')
	g.note('Tachyon lock · '+f.lock+' s')
	g.store()
}
function hunt(g,f,o,dt){
	if(f.lock>0){
		const t=live(f)[0]
		if(t&&(f.lock-=dt)>0)return
		if(!t&&++f.progress===o.count)return advance(g,'hunt')
		f.lock=0
		const mark=token(t?.x??f.x,t?.z??f.z,'Cloak distortion')
		mark.field='hunt'
		if(t){
			t.hidden=true
			g.enemies=g.enemies.filter(a=>a!==t)
			g.shots=g.shots.filter(a=>a.target!==t)
		}
		f.marks.push(mark);g.drops.push(mark);g.marker=mark
		g.select(mark)
		g.emit(o.type===44?'romulanCloak':'klingonCloak')
		g.note(t?'Lock lost · Trace the wake':'Second distortion detected')
		g.store()
	}
	const m=f.marks[0],a=f.clock*.21+f.progress*3
	m.x+=(f.x+Math.cos(a)*54-m.x)*dt*1.7
	m.z+=(f.z+Math.sin(a)*44-m.z)*dt*1.7
	const shadow=live(f)[0]
	if(shadow){shadow.x=m.x;shadow.z=m.z}
}
export function explodeMine(g,t){
	const f=g.field
	if(!f?.marks.includes(t))return
	t.hp=0
	f.marks=f.marks.filter(m=>m!==t)
	g.drops=g.drops.filter(m=>m!==t)
	g.marker=f.marks[0]
	g.emit('blast',t)
	if(distance(g.player,t)<=18){
		g.damage(g.player,52,t,38)
		g.note('Mine blast · Stay beyond 450 m')
	}
	if(g.target===t)g.select(missionTarget(g)||g.port||g.bodies[0])
	// Finish in missionTick after all in-flight projectiles have resolved.
	g.store()
}
function readings(g,f,o,dt){
	const p=g.player,m=missionTarget(g),d=distance(p,m)
	g.marker=m
	if(d<48){
		if(o.field==='shear'){
			p.x+=(m.x-p.x)*dt*.22
			p.z+=(m.z-p.z)*dt*.22
		}
		if(o.field==='ion')p.energy=Math.max(0,p.energy-48*dt)
		if(o.field==='pulse'&&f.clock%8<dt){
			if(g.shields)p.shield=Math.max(0,p.shield-12)
			else g.damage(p,10,m,10)
			g.note('Chroniton wave · '+(g.shields?'Absorbed':'Hull damage'))
		}
	}
	if(!p.hp)return
	if(d>20||g.shields){g.scanning=false;g.scanTime=f.scan=0;return}
	if(!f.scan)g.emit('scan')
	f.scan+=dt;g.scanTime=f.scan*2
	if(f.scan<3)return
	f.marks=f.marks.filter(t=>t!==m);g.drops=g.drops.filter(t=>t!==m)
	g.scanning=false
	g.scanTime=f.scan=0
	if(!f.marks.length)return advance(g,o.kind)
	g.select(missionTarget(g))
	g.marker=g.target
	g.note('Reading secured · '+f.marks.length+' remaining')
	g.store()
}
export function recover(g,t){
	const f=g.field,v=g.save.voyage
	if(!f?.marks.includes(t))return
	f.marks=f.marks.filter(a=>a!==t)
	g.marker=f.marks[0]
	const heal=(v.flags.ice===1?8:0)+(v.flags.nurse===0?6:0)
	g.player.hp=Math.min(100,g.player.hp+heal)
	if(g.target===t)g.select(missionTarget(g)||g.port||g.bodies[0])
	g.note('Transport complete · '+f.marks.length+' pods left')
	g.store()
}
function combat(g,f,o,dt){
	const ship=f.actors.find(t=>t.protect)
	if(ship&&(!ship.hp||ship.hostile))return fail(g,ship.name+' lost.')
	if(!f.started){
		if(o.kind==='escort'&&!ship.departed)return
		if(distance(g.player,f)>(o.kind==='rescue'?92:65))return
		f.started=true
		if(o.kind==='strike'){
			g.drops=g.drops.filter(t=>!t.operation);g.marker=null
			f.marks=[]
		}
	}
	if(o.kind==='rescue'){
		if(!f.marks.length)return advance(g,o.kind)
		if((f.left-=dt)<=0)return fail(g,'Life support failed on '+f.marks.length+' escape pods.')
	}
	if(f.exit&&distance(ship,g.player)<100&&distance(ship,f.exit)>6){
		ship.angle=Math.atan2(f.exit.x-ship.x,f.exit.z-ship.z)
		ship.x+=Math.sin(ship.angle)*dt*9
		ship.z+=Math.cos(ship.angle)*dt*9
	}
	// Extend the player's deflectors over the convoy while in formation.
	f.link=!!(ship&&g.shields&&g.player.shield>15&&distance(ship,g.player)<=65)
	if(f.link&&ship.shield<ship.limit){
		const charge=Math.min(dt*12,ship.limit-ship.shield)
		ship.shield+=charge
		g.player.shield-=charge*.5
	}
	if(live(f).length)return
	if(f.wave<o.waves.length){
		if(f.wave&&f.next===0)f.next=f.clock+5
		if(f.clock>=f.next){f.next=0;wave(g,f,o)}
	}else if(o.kind!=='rescue'&&(!f.exit||distance(ship,f.exit)<7))advance(g,o.kind)
}
function dispatch(g,dt){
	const s=g.save,v=s.voyage
	g.incomingAt+=dt
	if(objective(s)?.kind==='choice'||objective(s)?.kind==='support')return
	if(g.incomingAt<12||g.field?.started&&live(g.field).length||g.field?.lock)return
	const id=calls.findIndex(c=>c.sector===s.sector)+1
	const r=riftId(s.sector)
	const available=id!==2||s.chapter>=2||v.active===-1
	const offer=id&&available&&!v.inbox.includes(id)?id:g.incomingAt>25&&!v.inbox.includes(r)?r:0
	if(!offer||g.field?.started&&objective(s)?.kind==='rescue'||g.enemies.some(t=>distance(g.player,t)<90))return
	if(offer===r)v.samples[s.sector]=s.turn
	v.inbox.push(offer)
	g.incomingAt=0
	const e=episode(s,offer)
	g.log((offer===r?'Anomaly · ':'Incoming hail · ')+e.title+' · '+g.system.name)
	g.emit('hail')
	g.transmit(e.who,(offer===r?'Optional survey':'Incoming hail')+' · Side mission',e.summary,offer)
	g.store()
}
export function missionTick(g,dt){
	dispatch(g,dt)
	const f=g.field,o=objective(g.save)
	if(!f)return
	f.clock+=dt
	if(o.kind==='siege'&&!g.attacked)return advance(g,'siege')
	if(o.kind==='mines'){
		for(const mine of [...f.marks])if(distance(g.player,mine)<14)explodeMine(g,mine)
		if(g.player.hp&&!f.marks.length)advance(g,'mines')
		return
	}
	if(o.kind==='scan')return readings(g,f,o,dt)
	if(o.kind==='hunt')return hunt(g,f,o,dt)
	if(o.waves)combat(g,f,o,dt)
}
export function guidance(g){
	const s=g.save,o=objective(s),f=g.field
	if(!o)return s.job?.desc||'Free patrol · Open Log'
	if(state(s).failed)return 'Objective lost · Retry in Log'
	if(o.kind==='support')return 'Help needed · '+o.title
	if(!f)return 'Warp to '+systems[o.sector].name+' · '+o.title
	const meters=Math.round(distance(g.player,missionTarget(g)||g.player)*25)
	if(o.kind==='choice')return 'Orders needed · '+o.title
	if(o.kind==='hunt')return f.lock>0?'Tachyon lock · '+Math.ceil(f.lock)+'s · '+(f.progress+1)+'/'+o.count:meters>1200?'Track distortion · '+meters+' m':'Pulse now · E / Use'
	if(o.kind==='mines')return 'Shoot mines · '+(o.count-f.marks.length)+'/'+o.count+' · Stay beyond 450 m'
	if(o.kind==='scan'){
		const wave=o.field==='pulse'?' · surge '+Math.ceil(8-f.clock%8)+'s':''
		return (meters>500?'Scan node'+' '+meters+' m':g.shields?'Scan · L or tap Scan':'Reading '+Math.floor(f.scan/3*100)+'%')+' · '+(o.count-f.marks.length)+'/'+o.count+wave
	}
	if(o.kind==='rescue')return 'Tractor pods · '+(o.count-f.marks.length)+'/'+o.count+' · '+(f.started?Math.ceil(f.left)+'s':meters+' m')
	if(o.kind==='escort'&&!g.convoy?.departed)return 'Hail '+(g.convoy?.name||'escort')+' within 1.25 km'
	if(o.waves&&f.started){
		const health=g.convoy?' · Hull '+Math.ceil(g.convoy.hp/g.convoy.max*100)+'%'+(f.link?' · Linked':''):''
		if(f.exit&&distance(g.convoy,g.player)>=100)return 'Regroup with escort'+health
		if(f.exit&&f.wave===o.waves.length&&!live(f).length)return 'Escort · '+Math.round(distance(g.convoy,f.exit)*25)+' m'+health
		return (f.next?'Next wave in '+Math.ceil(f.next-f.clock)+'s':'Wave '+f.wave+'/'+o.waves.length+' · '+live(f).length+' hostile')+health
	}
	return o.title
}
