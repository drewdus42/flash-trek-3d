import {fleetReward,latinumReward,assignmentAt,assignmentReward,upgradeAt,nextCommand} from './progression.js'
import {footprint,contact,hullImpact} from './collision.js'
import {campaign,objective,setup,missionTick,guidance,onDock,onInteract,onEnemyRemoved,onDropCollected,retryCheckpoint} from './operations.js'
import {cast,CAST_SHIPS} from './story.js'
import {classes,displaySize,hullRadius,stationSize,stations,replacements,CUBE,DOMINION,BIOSHIP,SPACEDOCK,OBERTH,yard} from './catalog.js'
import {defaultShipStats,defaultAllocation,normalizeAllocation,shiftPower as shiftPowerAlloc,adjustPower as adjustPowerAlloc,effectivePower,powerFactors} from './combat-stats.js'
import {systems,makeSave,offer,anomalies,encounters,captain,transmission,rank} from './galaxy.js'
export {systems,makeSave as newRun}
export const MAP_SCALE=2.5,MAP_RADIUS=255*MAP_SCALE,ARRIVAL_EDGE=MAP_RADIUS-60
export const dist=(a,b)=>Math.hypot(b.x-a.x,b.z-a.z)
export const clamp=(v,a,b)=>Math.max(a,Math.min(v,b))
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
export const direction=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z)
const point=(x,z,angle=0)=>({x,z,angle,hit:0})
const names=['USS Horizon','USS Atlas','USS Cormorant','USS Mariner','USS Solace','Kestrel','Hammer','Sentinel','USS Perseid','USS Sagan','Kumari','IKS Morath','IRW Talon','VSS Talan']
const tenders=['Kestrel Bay','Riemann','Linden','Vigil','Solace','Vega','Snowfall','Carmine','Demeter','Vesta','Aster','Chiron','Orchid','Grace']
// Mostly low-level ships, freighters, tankers, and light escorts across sectors.
const tendersPool=[14,42,14,4,4,28,69,4,14,4,43,43,42,42]
const patrol=[29,16,43,28,26,28,10,28,29,26,11,43,11,16]
const escorts=[14,42,14,28,29,28,27,75,14,4,42,14,42,42]
const rareFed=[0,18,19,21,23,30,33,40,41,49,51,54,55,64,66,75,82]
const rareRom=[12,44,50,58,73]
const calls={0:'USS Enterprise',10:'IGV Kumari',11:'IKS Klothos',12:'IRW Khazara',13:'VSS Seleya',14:'Kendra',16:'Vetar',18:'USS Calypso',19:'USS Kestrel',21:'USS Enterprise-F',22:'USS Protostar',23:'USS Prometheus',24:'USS Lexington',25:'USS Endeavour',26:'USS Reliant',27:'USS Oslo',28:'USS Copernicus',29:'USS Yeager',30:'USS Dedication',31:'USS Vigilant',33:'USS Venture',37:'USS Courageous',38:'USS Essex',40:'USS Voyager',41:'USS Zheng He',42:'IKS Bortas',43:'IKS Korath',44:'IRW Erebus',75:'USS Cerritos'}
const affiliation={50:5,58:5,73:5,11:4,12:5,14:1,16:2,42:4,43:4,44:5}
export const special={3:CUBE,8:BIOSHIP,13:DOMINION}
const bosses={
	[CUBE]:['Cube 074','Collective',6,500,180],
	[DOMINION]:['Dominion dreadnought','First Ramat',7,330,120],
	[BIOSHIP]:['Fluidic scout','Telepathic contact',8,180,130]
}
function localShip(index,serial,type){
	const st=defaultShipStats(type)
	const max=st.hull,sh=st.shield
	const pos=(serial===0?[12,-34]:serial===2?[-55,38]:type===12?[68,-80]:[27,19]).map(v=>v*MAP_SCALE)
	return {...point(...pos,-2.17),type,serial,max,hp:max,
		name:type===4?'USS '+tenders[index]:calls[type]||names[type]||classes[type][0],
		captain:captain(index+serial,false),faction:affiliation[type]??0,shield:sh,limit:sh,ammo:st.torpedoCapacity,torpCd:2.5,delay:0,cool:2}
}
const enemyNames=['Razorwing','Black Talon','Ashen Star','Blood Moon']
export class Simulation{
	constructor(save,emit=()=>{}){
		this.save=save
		// Keep legacy commands, rank progress and active contracts.
		save.reputation=Math.max(save.reputation||0,save.xp||0)
		delete save.xp;delete save.credits
		if(save.job)save.job.reward=assignmentReward[save.job.type]
		const act=campaign(save)
		if(save.ship in replacements)save.ship=replacements[save.ship]
		save.owned=[...new Set(save.owned.map(id=>replacements[id]??id))]
		for(const ships of Object.values(save.fleet))for(const t of ships)if(t.type in replacements)t.type=replacements[t.type]
		if(yard.includes(save.ship)&&!save.owned.includes(save.ship))save.owned.push(save.ship)
		if(act.flags?.meridian_refit){
			if(!save.owned.includes(OBERTH))save.owned.push(OBERTH)
			if(!yard.includes(save.ship))save.ship=OBERTH
		}else if(act.stage?.startsWith('p_')&&act.stage!=='p_beat5'){
			if(!save.owned.includes(CAST_SHIPS.HERO_PROLOGUE))save.owned.push(CAST_SHIPS.HERO_PROLOGUE)
		}
		this.locks={canThrust:true,canShield:true,canPhaser:true,canTorpedo:true,canRoutePower:true}
		this.cutscene=null;this.redAlert=false;this.shake=0;this.pulseWave=null;this.bombFreighter=null;this.actTimer=0
		while(save.rep.length<9)save.rep.push(0)
		// Old sectors have only a tender and patrol. Keep their damage and allegiance.
		if(!save.fleetRevision){
			for(const [key,ships] of Object.entries(save.fleet)){
				const index=Number(key)
				if(!ships.some(t=>t.serial===2))ships.push(localShip(index,2,escorts[index]))
			}
			save.fleetRevision=1
		}
		this.emit=emit
		const initAmmo=defaultShipStats(save.ship).torpedoCapacity
		this.player={...point(0,0),hp:100,shield:this.maxShields,ammo:initAmmo,energy:100,delay:0,cool:0,reload:0,disruptorCd:0,lostPower:0,powerDelay:0,...save.vitals}
		if(!save.powerAlloc)save.powerAlloc=defaultAllocation(defaultShipStats(save.ship).powerBars)
		this.enter(save.sector,false)
		if(save.vitals)Object.assign(this.player,save.vitals)
	}
	get shipStats(){return defaultShipStats(this.save.ship)}
	get maxAmmo(){return this.shipStats.torpedoCapacity}
	get powerAlloc(){
		const total=this.shipStats.powerBars
		this.save.powerAlloc=normalizeAllocation(this.save.powerAlloc||defaultAllocation(total),total)
		return this.save.powerAlloc
	}
	get effectivePower(){
		const eff=effectivePower(this.powerAlloc,this.player.lostPower||0)
		if(this.save.lowered||this.scanning)eff.s=0
		return eff
	}
	toggleShield(){
		if(this.locks&&!this.locks.canShield)return this.note('Shields offline — standby!')
		const raise=!this.shields
		this.scanning=false
		this.save.lowered=!raise
		if(raise&&!this.powerAlloc.s)this.shiftPower('s')
		else this.store()
	}
	beginScan(t){
		if(t?.kind!=='beacon'||!this.field?.marks.includes(t)||objective(this.save)?.kind!=='scan'||dist(t,this.player)>20)return
		this.select(t)
		this.player.vx=this.player.vz=0
		this.engaged=true
		this.scanning=true
	}
	get powerFactors(){return powerFactors(this.effectivePower)}
	shiftPower(sys){
		this.adjustPower(sys,1)
	}
	adjustPower(sys,delta){
		if(this.locks&&!this.locks.canRoutePower)return this.note('Power routing locked during reboot!')
		if(sys==='s'&&delta>0){this.scanning=false;this.save.lowered=false}
		this.save.powerAlloc=adjustPowerAlloc(this.powerAlloc,sys,delta,this.shipStats.powerBars)
		this.store()
	}
	get capacity(){return 12+this.save.drive*3+(this.save.voyage.flags.fares===0?2:0)+(this.save.voyage.flags.grain===1?2:0)}
	get nearDock(){return !!this.port&&dist(this.player,this.port)<=this.safeRange(this.port)+3}
	get shields(){return !this.scanning&&!this.save.lowered&&this.powerAlloc.s>0}
	get maxShields(){return this.shipStats.shield+this.save.grid*30+(this.save.perks.includes(1)?20:0)}
	get contacts(){return [...this.enemies,...this.allies,...(this.port?[this.port]:[]),...this.bodies,...this.drops]}
	get attacked(){return this.save.attacks[this.save.sector]!=null}
	get offline(){return this.save.fallen.includes(this.save.sector)}
	get mission(){return guidance(this)}
	log(message){
		this.save.log.unshift({turn:this.save.turn,message})
		this.save.log.length=Math.min(26,this.save.log.length)
	}
	note(msg){this.emit('note',msg)}
	transmit(who,title,text,channel){
		const c=cast[who]||cast.tvei
		this.emit('comm',{who,name:c.name,rank:c.rank,vessel:c.vessel,role:c.role,color:c.color,title,text,channel})
	}
	store(){
		const s=this.save,p=this.player
		if(!p.hp)return
		s.vitals={hp:p.hp,shield:p.shield,ammo:p.ammo,energy:p.energy,delay:p.delay,x:p.x,z:p.z,angle:p.angle}
		s.fleet[s.sector]=[...this.enemies,...this.allies].filter(t=>!t.operation).map(t=>({...t}))
		s.store[s.sector]=this.drops.filter(t=>!t.operation).map(d=>({...d}))
		this.emit('save')
	}
	award(amount,message){
		const s=this.save,old=rank(s),next=nextCommand(s)
		const pay=latinumReward(amount)
		s.latinum+=pay
		amount=fleetReward(amount)
		s.reputation+=amount
		const info=message+'  ·  +'+amount+' REP · +'+pay+' latinum'
		this.log(info)
		if(old!==rank(s))s.merit++
		const unlock=next!==undefined&&next!==nextCommand(s)?'  ·  '+classes[next][0]+' unlocked':''
		this.note((old!==rank(s)?'Promoted to '+rank(s):info)+unlock)
	}
	rep(f,n){this.save.rep[f]=clamp(this.save.rep[f]+n,-100,100)}
	invade(i){
		const s=this.save
		if(s.attacks[i]!=null)return
		s.attacks[i]=100
		if(s.fleet[i])s.fleet[i]=s.fleet[i].filter(t=>!t.raider)
		this.log('Emergency · '+(systems[i].port||systems[i].name)+' is under attack.')
	}
	advance(){
		const s=this.save
		s.turn++
		for(const key of Object.keys(s.attacks)){
			const i=+key
			s.attacks[i]=Math.max(0,s.attacks[i]-15)
			if(!s.attacks[i])this.fall(i)
		}
		if(s.turn%2===0||!Object.keys(s.attacks).length){
			const id=systems.map((_,i)=>(s.turn*5+i+2)%systems.length).find(i=>s.attacks[i]==null&&i!==s.sector)
			if(id!=null&&Object.keys(s.attacks).length<5)this.invade(id)
		}
	}
	fall(id){
		if(this.save.fallen.includes(id))return
		this.save.fallen.push(id)
		this.log((systems[id].port||systems[id].name)+' is occupied. Eliminate the raiders to secure the sector.')
		if(id===this.save.sector)this.note((this.port?'Station offline':'Sector contested')+' · Repel remaining ships')
	}
	enter(index,travel=true,heading=-2.14){
		const s=this.save
		if(travel){this.store();this.advance()}
		s.sector=index
		if(!s.visited.includes(index)){s.visited.push(index);this.award(15,'Charted '+systems[index].name)}
		this.system=systems[index]
		const sys=this.system
		this.auto=null;this.result='';this.engaged=travel;this.time=0;this.patrolTime=0;this.shots=[];this.beamTime=0
		this.cutscene=null;this.redAlert=false;this.pulseWave=null;this.bombFreighter=null;this.actTimer=0
		Object.assign(this.player,point(0,0,heading),{vx:0,vz:0,cool:0,reload:0,disruptorCd:0,lostPower:0,powerDelay:0})
		const side=index%2?-1:1
		const scenery={0:[85],3:[90],4:[32,81],6:[35]}[index]||[]
		this.installations=scenery.map((type,i)=>({...point((i?310:120)*side,-155),type,y:-44,kind:'installation'}))
		this.port=sys.port?{...point((index===4?78:49)*side*MAP_SCALE,-12*MAP_SCALE),kind:'station',type:stations[index],name:sys.port}:null
		if(!travel)Object.assign(this.player,this.port?point(this.port.x-48*side,this.port.z+12,heading):point(0,0,heading))
		const radius=67+(index*7)%16,moon=19+(index*3)%9
		this.bodies=[{...point(-(radius+32)*side*MAP_SCALE,(-54-(index%4)*6)*MAP_SCALE),kind:'world',name:sys.planet,radius,y:-radius-21,slot:0},
			{...point(86*side*MAP_SCALE,(47+(index%3)*7)*MAP_SCALE),kind:'world',name:sys.satellite,radius:moon,y:-moon-17,slot:1}]
		this.drops=(s.store[index]||[]).map(d=>({...d,tractor:false}))
		// Either transmitter can divert the outside patrol during the rescue.
		// Keep the normal encounter for independent visits and defense contracts.
		const covert=index===13&&s.chapter>=3&&!s.ending&&s.voyage.active===0&&objective(s)?.sector===index
		if(covert&&this.attacked&&!(s.job?.type===2&&s.job.id===index)){
			delete s.attacks[index]
			s.fallen=s.fallen.filter(i=>i!==index)
			if(s.fleet[index])s.fleet[index]=s.fleet[index].filter(t=>!t.raider)
			this.log('Chin’toka · The transmitter diverted the outer patrol. Venn’s ships still guard the gate.')
		}
		const actSt=campaign(s).stage
		const inPrologue=index===12&&(actSt==='p_beat1'||actSt==='p_beat4a')
		const local=s.fleet[index]
		const rare=(index*5+s.turn*7)%11===0
		const rareShip=sys.faction===5?rareRom[(index+s.turn)%rareRom.length]:rareFed[(index+s.turn)%rareFed.length]
		this.allies=inPrologue?[]:local?local.filter(t=>!t.hostile):[tendersPool[index],patrol[index],rare?rareShip:escorts[index]].map((type,i)=>localShip(index,i,type))
		this.enemies=inPrologue?[]:local?local.filter(t=>t.hostile):[]
		if(!inPrologue&&this.attacked&&!this.enemies.some(t=>t.raider))this.spawnRaid()
		if(!s.seen.includes(index)){
			s.seen.push(index)
			this.drops.push({...point(-19*MAP_SCALE,35*MAP_SCALE),kind:'cargo',name:'Drifting canister'})
			if(index%3===1)this.spawnPod()
		}
		if(s.job?.type===3&&s.job.id===index)this.spawnPod()
		this.target=this.enemies[0]||this.port||this.bodies[0]
		setup(this)
		if(travel){
			this.placeArrival()
			this.store()
		}
	}
	placeArrival(){
		// Warp into the inbound edge of the map corresponding to the direction
		// traveled from the previous system, keeping full exit clearance.
		const p=this.player,length=displaySize(this.save.ship)
		const sin=Math.sin(p.angle),cos=Math.cos(p.angle)
		const originX=-sin*ARRIVAL_EDGE,originZ=-cos*ARRIVAL_EDGE
		const obstacles=[...(this.port?[this.port]:[]),...this.allies,...this.enemies].map(t=>({
			x:t.x,z:t.z,r:5+(t===this.port?Math.max(stationSize(t.type)*.6,t.type===SPACEDOCK?32:0):hullRadius(t.type))
		}))
		function clear(x,z){
			if(Math.hypot(x,z)>=MAP_RADIUS)return false
			return obstacles.every(t=>{
				const dx=t.x-x,dz=t.z-z
				const along=Math.max(0,Math.abs(dx*sin+dz*cos)-length*1.8)
				const across=Math.max(0,Math.abs(dx*cos-dz*sin)-length*.6)
				return along*along+across*across>=t.r*t.r
			})
		}
		for(let radius=0;radius<=250;radius+=5){
			const count=Math.max(1,Math.ceil(2*Math.PI*radius/5))
			for(let i=0;i<count;i++){
				const angle=p.angle+2*Math.PI*i/count
				const x=originX+Math.sin(angle)*radius,z=originZ+Math.cos(angle)*radius
				if(clear(x,z)){p.x=x;p.z=z;return}
			}
		}
		throw new Error('No clear warp arrival in '+this.system.name)
	}
	spawnPod(){
		if(!this.drops.some(d=>d.kind==='pod'))this.drops.push({...point(-62*MAP_SCALE,-34*MAP_SCALE),kind:'pod',name:'Escape pod'})
	}
	spawnRaid(){
		const i=this.save.sector
		const boss=special[i]
		if(boss){
			const [name,captain,faction]=bosses[boss],st=defaultShipStats(boss)
			const cube=boss===CUBE
			this.enemies.push({...point((cube?72:-74)*MAP_SCALE,-43*MAP_SCALE,-1.18),type:boss,serial:3,name,captain,faction,
				hostile:true,raider:true,hp:st.hull,max:st.hull,shield:st.shield,limit:st.shield,ammo:st.torpedoCapacity,torpCd:3.2,cool:3,delay:0,sign:-1})
			if(boss===CUBE)this.transmit('borg','Unimatrix 074','We are the Borg. Your vessel’s temporal signature has been marked for assimilation. Resistance is futile.')
			else if(boss===DOMINION)this.transmit('garrison','Dominion Vanguard','You have crossed into contested space, Federation ship. Withdraw or be eliminated.')
			else this.transmit('tvei','Fluidic Contact','Captain, sensors cannot hold a lock—it is projecting distress images straight into our neural relays.')
			if(boss!==DOMINION)return
		}
		const wave=i===13?[7,16]:i===1?[7,5,6]:[5,i%2?11:6,...(i!==0&&i%2===0?[5]:[])]
		wave.forEach((type,k)=>{
			const st=defaultShipStats(type)
			const [rx,rz,ra]=[[-38*(i%2?-1:1)*MAP_SCALE,-24*MAP_SCALE,1.04],[105*(i%2?-1:1)*MAP_SCALE,-49*MAP_SCALE,-1.1],[-20*MAP_SCALE,94*MAP_SCALE,2.76]][k]
			this.enemies.push({...point(rx,rz,ra),type,serial:k+(boss?4:3),
				captain:captain(i+k,true),name:type===7?'Grid sentinel':type===16?'CDS Korvak':enemyNames[(i+k)%4],hostile:true,raider:true,faction:type===7||type===16?2:4,
				hp:st.hull,max:st.hull,shield:st.shield,limit:st.shield,ammo:st.torpedoCapacity,torpCd:2.5+k,cool:2+k,delay:0,sign:k%2?-1:1})
		})
	}
	cycle(){const list=this.contacts;this.select(list[(list.indexOf(this.target)+1)%list.length])}
	select(t){this.target=t;this.auto=null}
	approach(t=this.target){
		if(!t)return
		this.target=t;this.auto=this.auto===t?null:t
		if(this.auto)this.note('Course set · '+t.name)
	}
	safeRange(t){
		if(t.kind==='station')return stationSize(t.type)*.5+displaySize(this.save.ship)*.5+4
		if(t.type===CUBE)return 53
		if(t.hostile&&t.type!=null&&(this.shipStats.phasers.on||this.shipStats.disruptors.on)){
			const reach=(this.shipStats.phasers.on?this.shipStats.phasers:this.shipStats.disruptors).range*this.powerFactors.weaponRange
			return Math.max(hullRadius(t.type)+hullRadius(this.save.ship)+2,Math.min(t.type===DOMINION?56:42,reach-5))
		}
		if(t.type===DOMINION)return 56
		if(t.kind==='mine')return 24
		if(t.kind==='world')return t.radius+8
		if(t.kind)return 6
		return t.hostile?42:Math.max(25,hullRadius(t.type)+hullRadius(this.save.ship)+3)
	}
	get interaction(){
		const t=this.target
		if(!t)return ''
		if(t.disabled)return dist(t,this.player)<=22?'Board [E]':'Approach'
		if(t.kind==='pod'&&t.boardable)return dist(t,this.player)<=28?'Board [E]':'Approach'
		if(t.kind==='mine')return dist(t,this.player)>28?'Aim':'Fire'
		if(t.field==='hunt')return dist(t,this.player)<=48?'Pulse':'Track'
		if(t.field==='strike')return 'Intercept'
		if(t.kind==='beacon')return dist(t,this.player)>20?'Approach':this.shields?'Scan':'Scanning'
		return t.kind==='station'?'Dock':t.kind==='world'?'Away team':t.kind?'Tractor':'Hail'
	}
	complete(type){
		const s=this.save
		if(s.job?.id!==s.sector||s.job.type!==type)return
		const job=s.job;s.job=null
		this.rep(this.system.faction,5);this.award(job.reward,job.name+' complete')
	}
	accept(type){
		const s=this.save
		if(s.job||assignmentAt[type]==null||s.reputation<assignmentAt[type])return
		s.job=offer(s,type)
		if(type===2&&s.attacks[s.job.id]==null)this.invade(s.job.id)
		if(type===1&&s.surveys[s.job.id+'-1'])s.job.desc='Repeat the scan of '+systems[s.job.id].satellite
		this.log(s.job.desc);this.store()
	}
	dock(){
		if(!this.nearDock||this.offline)return false
		this.formation=false
		this.player.vx=this.player.vz=0;this.auto=null
		this.player.ammo=this.maxAmmo;this.player.reload=0
		this.complete(0)
		onDock(this)
		this.store();return true
	}
	stationService(key){
		if(!this.nearDock||this.offline)return
		const s=this.save,p=this.player
		if(key==='repair'){p.hp=100;p.shield=this.maxShields;s.crew=12}
		if(key==='donate'&&s.parts){
			const count=s.parts;s.parts=0
			this.award(count*this.coilReward,'Plasma coils delivered')
		}
		if(key==='returnOre')s.ore=0
		if(Object.hasOwn(upgradeAt,key)&&s.reputation>=upgradeAt[key][s[key]]){
			s[key]++
			if(key==='grid')p.shield=this.maxShields
		}
		this.store()
	}
	get coilReward(){return 6}
	get landingOrder(){
		const s=this.save,o=objective(s)
		return o?.kind==='away'&&o.sector===s.sector&&o.param===this.target.slot?o:null
	}
	get scanKey(){return this.landingOrder?.title||this.save.sector+'-'+this.target.slot}
	get discovery(){
		const s=this.save
		return anomalies[(s.sector*3+this.target.slot*5)%anomalies.length]
	}
	away(option){
		const s=this.save,t=this.target
		if(t?.kind!=='world'||dist(t,this.player)>t.radius+20||s.crew<3)return
		const k=this.scanKey,old=s.surveys[k],a=this.discovery
		if(old){
			this.result=old
		}else{
			let outcome=a[option+4]
			const risk=option===1&&((s.sector*5+t.slot+2)%3!==0)&&!s.perks.includes(2)
			if(risk){s.crew-=2;outcome+=' Two officers need treatment at a station.'}
			if(option===0)this.rep(this.system.faction,4)
			else s.choice.push(k)
			s.surveys[k]=outcome;this.result=outcome
			this.award(option?25:40,'Survey · '+t.name);this.log(t.name+' · '+outcome)
		}
		if(t.slot===1)this.complete(1)
		this.store()
	}
	get encounter(){
		const s=this.save
		if(!this.target||this.target.kind||this.target.hostile||s.contacts[s.sector]!=null)return null
		return encounters[s.sector]
	}
	resolve(choice){
		const s=this.save,event=this.encounter
		if(!event)return
		s.contacts[s.sector]=choice
		this.result=event[4+choice]
		this.rep(this.system.faction,choice?-5:8)
		this.award(choice?50:30,event[0])
		this.log(this.result);this.store()
	}
	hail(topic=0){
		const s=this.save,t=this.target
		if(!t||t.kind)return
		if(t===this.convoy){
			if(objective(s)?.kind!=='escort'){this.result='We’re holding position. Keep them off our shields.';return}
			if(dist(this.player,t)>50){this.result='Approach within 1.25 km and hail us to engage formation.';return}
			t.departed=true;this.engaged=true;this.formation=true
			this.result='We have matched your helm. Keep within 2.5 km. We will hold if you fall behind. Hail again to rejoin formation.'
			this.store();return
		}
		this.result=t.flagship?(t.hp<t.max*.42?'Call off your guns. I will surrender to a Federation officer.':'Offer me safe passage and I will let the ferries go. Otherwise the gate closes with them inside.'):transmission(this,t,topic)
		if(!t.hostile&&topic===0&&s.contacts[s.sector]!=null){
			this.result+=' '+encounters[s.sector][4+s.contacts[s.sector]]
		}
	}
	parley(){
		const s=this.save,t=this.target
		if(!t||t.kind||t===this.convoy||t.type===7||t.type===CUBE)return
		if(!t.hostile){
			t.support=true
			this.result=this.attacked?'We will engage the nearest raider. Keep their disruptors away from the station.':'Forming up off your starboard quarter.'
		}else{
			if(s.reputation<this.truceAt)return
			this.remove(t,true)
			this.rep(t.faction,3)
			this.result='Channel closed. '+t.name+' has withdrawn.'
		}
		this.store()
	}
	get truceAt(){
		const t=this.target,s=this.save
		if(t.hp/t.max<.42)return 0
		const need=t.operation?Infinity:t.type===DOMINION||t.type===BIOSHIP?650:150
		return Math.max(0,need-(s.perks.includes(0)?150:0)-2*(s.rep[t.faction]||0))
	}
	provoke(t){
		if(t.hostile)return
		if(t===this.convoy){this.convoy=null;this.formation=false}
		this.allies.splice(this.allies.indexOf(t),1)
		t.hostile=t.traitor=true;t.support=false;t.cool=.4;t.sign=1
		this.enemies.push(t)
		this.rep(t.faction,-20)
		this.log(t.name+' reported your attack. Faction standing −20.')
		this.note(t.name+' returning fire · Standing −20')
		this.store()
	}
	remove(t,peace=false){
		const s=this.save
		if(t===this.convoy){this.convoy=null;this.formation=false}
		for(const list of [this.allies,this.enemies])if(list.includes(t))list.splice(list.indexOf(t),1)
		t.hp=0
		if(t.flagship){
			const msg=peace?'Venn has surrendered. He is in our brig.':'We beamed Venn off the bridge before his ship exploded. He is in our brig.'
			this.log(msg);this.transmit('shah','Flagship neutralized',msg)
		}
		if(!peace){
			this.emit('blast',t)
			if(!t.operation)this.drops.push({...point(t.x,t.z),kind:'cargo',name:'Plasma coil'})
			if(!t.operation&&bosses[t.type])this.award(90,t.name+' neutralized')
			else if(t.raider)this.award(15,'Raider destroyed')
			if(t.traitor)this.rep(t.faction,-15)
		}
		if(t.operation&&!peace)onEnemyRemoved(this,t)
		if(t===this.target)this.select(this.enemies[0]||this.drops.at(-1)||this.port||this.bodies[0])
		if(t.raider&&this.attacked&&!this.enemies.some(b=>b.raider)){
			delete s.attacks[s.sector]
			s.fallen=s.fallen.filter(i=>i!==s.sector)
			this.rep(this.system.faction,8);s.wins++
			this.award(45,this.system.name+' secured')
			this.complete(2)
		}
		this.store()
	}
	damage(t,shieldDmg,source,hullDmg=shieldDmg){
		if(t.hp<=0||t.invulnerable)return
		if(t.allowDisable&&t.disabled)return
		if(t.kind==='mine'){
			t.hp=Math.max(0,t.hp-hullDmg)
			return
		}
		const p=this.player
		if(t===p&&this.save.godMode)return
		if(t!==p&&source===p&&!t.hostile)this.provoke(t)
		const shieldsUp=(t!==p||this.shields)&&t.shield>0
		let absorbed=0,hullHit=0
		if(shieldsUp){
			if(shieldDmg<=t.shield){
				t.shield-=shieldDmg;absorbed=shieldDmg
			}else{
				const spill=shieldDmg>0?(shieldDmg-t.shield)/shieldDmg:1
				absorbed=t.shield;t.shield=0;hullHit=hullDmg*spill
			}
		}else hullHit=hullDmg
		t.hit=.65;t.impact=direction(t,source)-t.angle;t.absorbed=absorbed
		if(t===p)this.emit(absorbed?'shieldHit':'hullHit')
		t.delay=6
		const maxBars=defaultShipStats(t===p?this.save.ship:t.type).powerBars
		t.lostPower=Math.min(maxBars,(t.lostPower||0)+Math.max(.35,(absorbed+hullHit)*.024))
		t.powerDelay=4
		if(t===p)hullHit*=100/this.shipStats.hull
		if(t.allowDisable&&!t.disabled&&(t.hp-hullHit)/t.max<=t.disableThreshold){
			t.hp=Math.max(1,t.max*t.disableThreshold)
			t.shield=0;t.disabled=true;t.grace=2
			this.note(t.name+' disabled! Fly close and press [E] to board.')
			return
		}
		if(t.grace>0)return
		t.hp=Math.max(0,t.hp-hullHit)
		if(t.boss&&t.operation&&campaign(this.save).stage.startsWith('p_beat4')&&t.hp<t.max*0.75){
			t.hp=t.max*0.75
		}
		if(!t.hp){
			if(t===p)this.emit('destroyed')
			else this.remove(t)
		}
	}

	move(dt,input){
		if(this.locks&&!this.locks.canThrust)return
		const p=this.player,s=this.save
		let {turn=0,steer,gas=0,brake}=input
		if(turn||gas||steer!=null||brake){this.auto=null;this.formation=false}
		// Escort orders survive target changes so the captain can fight or hail.
		if(this.formation&&this.convoy?.departed&&!this.auto){
			const d=dist(p,this.convoy)
			steer=direction(p,this.convoy)
			gas=clamp((d-16)/18,0,1)*Math.max(0,Math.cos(steer-p.angle))
			brake=d<16
		}
		if(this.auto){
			const t=this.auto,d=dist(p,t)-this.safeRange(t)
			steer=direction(p,t)
			gas=clamp((d+8)/19,0,1)*Math.max(0,Math.cos(steer-p.angle))
			if(d<2.5){
				brake=true;this.auto=null;p.vx=p.vz=0
				this.note(t.name+' · In range')
			}
		}
		const handling=classes[s.ship][7]??clamp(this.shipStats.speed/19,.55,1.55),pf=this.powerFactors
		p.angle+=steer!=null?clamp(wrap(steer-p.angle),-dt*3.8*pf.engineTurn,dt*3.8*pf.engineTurn):turn*dt*1.85*handling*pf.engineTurn
		const speed=gas*this.shipStats.speed*1.88*(1+.1*s.drive)*pf.engineSpeed
		const accel=1-Math.exp(-dt*(brake?5:gas?2.1:1.65))
		p.vx+=(Math.sin(p.angle)*speed-p.vx)*accel
		p.vz+=(Math.cos(p.angle)*speed-p.vz)*accel
		p.x+=p.vx*dt;p.z+=p.vz*dt
		const r=Math.hypot(p.x,p.z)
		if(r>MAP_RADIUS){p.x*=MAP_RADIUS/r;p.z*=MAP_RADIUS/r}
	}
	shoot(dt,input){
		const p=this.player,t=this.target,s=this.save,stats=this.shipStats,pf=this.powerFactors
		const canP=!this.locks||this.locks.canPhaser,canT=!this.locks||this.locks.canTorpedo
		this.beamTime=Math.max(0,this.beamTime-dt)
		const autoHostile=!!(input.autoFire&&t&&t.hostile&&!t.disabled&&t.hp>0)
		const autoDisrupt=autoHostile&&canP&&stats.disruptors.on&&dist(p,t)<=stats.disruptors.range*pf.weaponRange&&Math.abs(wrap(direction(p,t)-p.angle))<.35
		if(canP&&(input.disruptor||input.fire&&!stats.phasers.on||autoDisrupt)&&stats.disruptors.on&&(p.disruptorCd||0)<=0){
			p.disruptorCd=.65
			const range=stats.disruptors.range*pf.weaponRange
			const sh=stats.disruptors.shieldDmg*pf.weaponDamage,hu=stats.disruptors.hullDmg*pf.weaponDamage
			this.shots.push({...point(p.x+Math.sin(p.angle)*displaySize(s.ship)*.4,p.z+Math.cos(p.angle)*displaySize(s.ship)*.4,p.angle),
				kind:'disruptor',weaponType:stats.disruptors.type,shooter:p,travel:0,maxRange:range,shieldDmg:sh,hullDmg:hu})
			this.emit('launch')
		}
		if(t&&(!t.kind||t.kind==='mine')&&t.hp>0){
			if(canT&&input.torp&&stats.torpedoes.on&&p.reload<=0){
				p.reload=.3
				const torpRange=stats.torpedoes.range*pf.weaponRange
				if(!p.ammo&&!s.infAmmo)this.note('Resupply torpedoes at a station')
				else if(dist(p,t)>torpRange)this.note(stats.torpedoes.name+' range '+(torpRange*25/1000).toFixed(2)+' km')
				else{
					this.provoke(t);if(!s.infAmmo)p.ammo--;p.reload=1.55
					this.shots.push({...point(p.x,p.z,direction(p,t)),kind:'torpedo',weaponType:stats.torpedoes.type,shooter:p,target:t,
						shieldDmg:stats.torpedoes.shieldDmg*pf.weaponDamage,hullDmg:stats.torpedoes.hullDmg*pf.weaponDamage})
					this.emit('launch')
				}
			}
			const wantPhaser=canP&&(input.fire||autoHostile)
			if(wantPhaser&&stats.phasers.on&&p.cool<=0&&p.energy>=10){
				const baseRange=t.type===CUBE?Math.max(109,stats.phasers.range):stats.phasers.range
				const phaserRange=baseRange*pf.weaponRange
				if(dist(p,t)>phaserRange){if(input.fire){p.cool=.45;this.note('Close to '+(phaserRange*25/1000).toFixed(2)+' km for '+stats.phasers.name)}}
				else{
					p.cool=.18;p.energy-=10;this.beamTime=.205
					this.emit('beam',p,t,stats.phasers.type)
					this.damage(t,(stats.phasers.shieldDmg+s.power*3)*pf.weaponDamage,p,(stats.phasers.hullDmg+s.power*2)*pf.weaponDamage)
				}
			}
		}
		for(const shot of [...this.shots]){
			if(shot.kind==='disruptor'){
				const stepDist=dt*115
				const pool=shot.shooter===p?[...this.enemies,...this.allies,...this.drops.filter(d=>d.kind==='mine')]:this.allies.includes(shot.shooter)?this.enemies:[p,...this.allies]
				let hitTarget=null,impact=null
				for(const cand of pool){
					if(cand===shot.shooter||cand.hp<=0)continue
					const pt=hullImpact(shot,cand,stepDist,cand===p?s.ship:cand.type)
					if(pt){hitTarget=cand;impact=pt;break}
				}
				shot.x+=Math.sin(shot.angle)*stepDist;shot.z+=Math.cos(shot.angle)*stepDist
				shot.travel+=stepDist
				if(hitTarget||shot.travel>=shot.maxRange){
					this.shots.splice(this.shots.indexOf(shot),1)
					if(hitTarget){
						this.emit('impact',impact)
						this.damage(hitTarget,shot.shieldDmg,shot.shooter,shot.hullDmg)
					}
				}
				continue
			}
			const target=shot.target
			shot.angle=direction(shot,target)
			const impact=target.hp>0&&hullImpact(shot,target,dt*80,target===p?s.ship:target.type)
			if(target.hp<=0||impact){
				this.shots.splice(this.shots.indexOf(shot),1)
				if(impact){
					this.emit('impact',impact)
					this.damage(target,(shot.shieldDmg??28),shot.shooter||p,(shot.hullDmg??64))
				}
			}else{shot.x+=Math.sin(shot.angle)*dt*80;shot.z+=Math.cos(shot.angle)*dt*80}
		}
	}
	// Ships can maneuver before the first order and during the arrival animation.
	// Hold weapons and mission timers until the player has the helm.
	ambientTraffic(dt){
		this.traffic(dt,false)
		this.separate(true)
	}
	traffic(dt,combat=true){
		this.patrolTime+=dt
		const p=this.player,s=this.save
		for(const a of this.allies){
			if(a===this.convoy||a.isVorn)continue
			const st=defaultShipStats(a.type)
			const armed=st.phasers.on||st.disruptors.on||st.torpedoes.on
			const opponent=armed?this.enemies.filter(t=>!t.operation||a.operation||a.support||dist(a,t)<75).sort((x,y)=>dist(a,x)-dist(a,y))[0]:null
			const engaging=!!opponent
			const goto=engaging?opponent:a.support?{x:p.x+20,z:p.z+13}:a.type===12?{x:66*MAP_SCALE,z:-72*MAP_SCALE}:{x:(20*Math.cos(this.patrolTime*.085+a.serial*3)+15)*MAP_SCALE,z:Math.sin(this.patrolTime*.085+a.serial*3)*30*MAP_SCALE}
			a.angle+=clamp(wrap(direction(a,goto)-a.angle),-dt*(engaging?1.5:1),dt*(engaging?1.5:1))
			const v=dist(a,goto)>(engaging?32:5)?(engaging?Math.max(8,st.speed*.55):a.support?10:3):0
			a.x+=Math.sin(a.angle)*dt*v;a.z+=Math.cos(a.angle)*dt*v
			if(combat&&engaging){
				const d=dist(a,opponent)
				if(a.cool<=0&&(st.phasers.on||st.disruptors.on)){
					const useDisruptor=st.disruptors.on&&!st.phasers.on
					const range=useDisruptor?st.disruptors.range:st.phasers.range
					if(d<range){
						if(useDisruptor){
							if(Math.abs(wrap(direction(a,opponent)-a.angle))<.42){
								a.cool=2.1
								this.shots.push({...point(a.x,a.z,a.angle),kind:'disruptor',weaponType:st.disruptors.type,shooter:a,travel:0,maxRange:range,
									shieldDmg:st.disruptors.shieldDmg*.7,hullDmg:st.disruptors.hullDmg*.7})
								this.emit('launch')
							}
						}else{
							a.cool=1.75
							this.emit('beam',a,opponent,st.phasers.type)
							this.damage(opponent,st.phasers.shieldDmg,a,st.phasers.hullDmg)
						}
					}
				}
				if(st.torpedoes.on&&(a.ammo??st.torpedoCapacity)>0&&(a.torpCd??0)<=0&&d<st.torpedoes.range&&opponent.hp>0){
					a.ammo=(a.ammo??st.torpedoCapacity)-1;a.torpCd=4.2
					this.shots.push({...point(a.x,a.z,direction(a,opponent)),kind:'torpedo',weaponType:st.torpedoes.type,shooter:a,target:opponent,
						shieldDmg:st.torpedoes.shieldDmg*.7,hullDmg:st.torpedoes.hullDmg*.7})
					this.emit('launch')
				}
			}
		}
		for(const t of this.enemies){
			if(t.disabled||t.retreating||t.behavior==='bomb_run')continue
			const guard=this.allies.find(a=>a!==this.convoy&&dist(t,a)<55)
			if(t.operation&&!combat)continue
			const station=this.port&&t.type!==CUBE&&t.raider&&!this.offline&&dist(t,p)>55
			const aim=t.operation&&this.convoy&&dist(p,t)>24?this.convoy:guard||(station?this.port:p)
			const d=dist(t,aim)
			if(t.type===CUBE)t.angle=0
			else if(t.type===7)t.angle+=dt*.16
			else{
				const heading=direction(t,aim)+t.sign*clamp(((t.type===DOMINION?63:49)-d)*.085,0,2.7)
				t.angle+=clamp(wrap(heading-t.angle),-dt*1.6,dt*1.6)
				const speed=d>64?14:8
				t.x+=Math.sin(t.angle)*speed*dt;t.z+=Math.cos(t.angle)*speed*dt
			}
			const st=defaultShipStats(t.type)
			const useDisruptor=st.disruptors.on&&!st.phasers.on
			const fireRange=useDisruptor?st.disruptors.range:(t.type===CUBE?111:t.type===7?116:st.phasers.range)
			if(combat&&d<fireRange&&t.cool<=0&&(st.phasers.on||st.disruptors.on)){
				if(useDisruptor){
					const forward=Math.abs(wrap(direction(t,aim)-t.angle))<.42
					if(forward){
						t.cool=t.type===7?2.0:2.4
						if(aim===this.port){
							this.emit('beam',t,aim,st.disruptors.type)
							s.attacks[s.sector]=Math.max(0,s.attacks[s.sector]-5)
							if(!s.attacks[s.sector])this.fall(s.sector)
						}else{
							this.shots.push({...point(t.x,t.z,t.angle),kind:'disruptor',weaponType:st.disruptors.type,shooter:t,travel:0,maxRange:st.disruptors.range,
								shieldDmg:st.disruptors.shieldDmg*.7,hullDmg:st.disruptors.hullDmg*.7})
							this.emit('launch')
						}
					}
				}else{
					t.cool=t.type===7?2.3:2.8
					this.emit('beam',t,aim,st.phasers.type)
					if(aim===this.port){
						s.attacks[s.sector]=Math.max(0,s.attacks[s.sector]-5)
						if(!s.attacks[s.sector])this.fall(s.sector)
					}else{
						this.damage(aim,st.phasers.shieldDmg,t,st.phasers.hullDmg)
					}
				}
				if(!p.hp)return
			}
			if(combat&&aim!==this.port&&st.torpedoes.on&&(t.ammo??st.torpedoCapacity)>0&&(t.torpCd??0)<=0&&d<st.torpedoes.range){
				t.ammo=(t.ammo??st.torpedoCapacity)-1;t.torpCd=6.5
				this.shots.push({...point(t.x,t.z,direction(t,aim)),kind:'torpedo',weaponType:st.torpedoes.type,shooter:t,target:aim,
					shieldDmg:st.torpedoes.shieldDmg*.35,hullDmg:st.torpedoes.hullDmg*.35})
				this.emit('launch')
			}
		}
	}
	separate(holdPlayer=false){
		const all=[...(this.port?[this.port]:[]),...this.enemies,...this.allies,this.player]
		const shapes=all.map(t=>footprint(t,t===this.player?this.save.ship:t.type))
		const fixed=t=>t===this.port||t.type===CUBE||t.type===7||holdPlayer&&t===this.player
		for(let pass=0;pass<4;pass++){
			let moved=false
			for(let i=1;i<all.length;i++)for(let j=0;j<i;j++){
				const a=all[i],b=all[j]
				if(fixed(a)&&fixed(b))continue
				const hit=contact(shapes[i],shapes[j])
				if(!hit)continue
				const share=fixed(b)?1:fixed(a)?0:.5
				a.x+=hit.x*share;a.z+=hit.z*share
				b.x-=hit.x*(1-share);b.z-=hit.z*(1-share)
				moved=true
			}
			if(!moved)break
		}
	}
	tract(dt){
		const p=this.player,s=this.save
		for(const d of [...this.drops]){
			if(d.kind==='beacon'||d.kind==='mine'||d.boardable)continue
			d.angle+=dt
			const range=dist(d,p)
			if(!d.tractor&&range<35)this.emit('tractor')
			d.tractor=range<35
			if(!d.tractor)continue
			d.x+=(p.x-d.x)*dt*1.8;d.z+=(p.z-d.z)*dt*1.8
			if(range>4)continue
			this.drops.splice(this.drops.indexOf(d),1)
			if(d.operation){onDropCollected(this,d);continue}
			if(d===this.target)this.select(this.enemies[0]||this.port||this.bodies[0])
			if(d.kind==='pod'){
				this.award(25,'Survivors aboard');this.complete(3);s.crew=Math.min(12,s.crew+1)
			}else if(s.parts+s.ore<this.capacity){s.parts++;this.note('Tractor lock · Plasma coil recovered')}
			else this.note('Hold full · Salvage sent to station crews')
			this.store()
		}
	}
	step(dt,input={}){
		const p=this.player
		if(!p.hp)return
		if(input.gas||input.turn||input.fire||input.torp||input.disruptor||input.steer!=null||this.auto||this.drops.some(d=>dist(d,p)<35))this.engaged=true
		if(this.marker?.kind==='beacon'&&!this.shields||this.formation||this.field&&objective(this.save)?.kind==='siege'&&!this.attacked)this.engaged=true
		if(this.cutscene?.controlsLocked){
			missionTick(this,dt)
			return this.ambientTraffic(dt)
		}
		if(!this.engaged)return this.ambientTraffic(dt)
		this.time+=dt
		this.move(dt,input)
		const pf=this.powerFactors
		for(const ship of [p,...this.enemies,...this.allies]){
			ship.cool-=dt;ship.delay-=dt;ship.hit=Math.max(0,ship.hit-dt)
			if(ship.torpCd>0)ship.torpCd=Math.max(0,ship.torpCd-dt)
			ship.powerDelay=Math.max(0,(ship.powerDelay||0)-dt)
			if(ship.powerDelay<=0&&ship.lostPower>0)ship.lostPower=Math.max(0,ship.lostPower-dt*.28)
			const regen=ship===p?6*pf.shieldRegen:2
			if(ship.delay<=0&&(ship!==p||this.shields))ship.shield=Math.min(ship.limit||this.maxShields,ship.shield+dt*regen)
		}
		p.reload-=dt*pf.weaponReload
		p.disruptorCd=Math.max(0,(p.disruptorCd||0)-dt*pf.weaponReload)
		p.energy=Math.min(100,p.energy+dt*(this.shields?22:38)*pf.weaponReload)
		this.shoot(dt,input)
		this.traffic(dt)
		this.separate()
		if(p.hp){this.tract(dt);missionTick(this,dt)}
	}
}
