// Prologue (The Academy Exchange) + Act 1 (The Sleeper Trail) mission engine.
// Features: cutscene state, staged subsystem locks, Beat 4A checkpoint, cloak dissolve,
// reusable Disable & Board (<=30% hull + 2s grace), bomb_run AI, and boss dampener pulse.
import {systems} from './galaxy.js'
import {defaultShipStats} from './combat-stats.js'
import {CAST_SHIPS,missionSectorNames} from './story.js'
import {scripts,missionDefs} from './episodes.js'
import {classes} from './catalog.js'

const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z)
const mkShip=(type,x,z,serial,opts={})=>{
	const st=defaultShipStats(type)
	const max=opts.max??st.hull,sh=opts.shield??st.shield
	return {
		type,x,z,serial,angle:opts.angle??0,hit:0,operation:true,
		name:opts.name||classes[type][0],captain:opts.captain||'Unknown',
		hostile:!!opts.hostile,faction:opts.faction??4,
		hp:max,max,shield:sh,limit:sh,ammo:st.torpedoCapacity,
		cool:opts.cool??2,torpCd:opts.torpCd??4,delay:0,sign:serial%2?-1:1,
		cloakAlpha:opts.cloakAlpha??1,cloakTarget:opts.cloakTarget??1,
		invulnerable:!!opts.invulnerable,retreating:false,
		allowDisable:!!opts.allowDisable,disableThreshold:opts.disableThreshold??0.3,
		disabled:false,grace:0,behavior:opts.behavior||'',
		onHullPct:opts.onHullPct??null,phaseTriggered:false,
		boss:!!opts.boss,isVorn:!!opts.isVorn,isEscort:!!opts.isEscort
	}
}

export function campaign(s){
	if(!s.act1){
		s.act1={
			stage:'p_beat1', // p_beat1..p_beat5 -> m1_1..m1_5 -> done
			step:0,
			flags:{
				act1_bribed_vell:false,
				act1_captured_tanker:false,
				act1_complete:false,
				meridian_refit:false,
				crucible_open:false,
				andorian_goodwill:false
			},
			checkpoint:null,
			choiceDone:{},
			warps:0
		}
		s.chapter=0
	}
	return s.act1
}

export function currentMission(s){
	const a=campaign(s)
	if(a.stage.startsWith('p_'))return missionDefs[0]
	const idx=['m1_1','m1_2','m1_3','m1_4','m1_5'].indexOf(a.stage)
	return idx>=0?missionDefs[idx+1]:null
}

export function objective(s){
	const m=currentMission(s)
	if(!m)return null
	const a=campaign(s)
	let sector=m.sector
	if(a.stage==='p_beat5')sector=4 // Sol
	return {...m,sector,stage:a.stage}
}

export function missionTarget(g){
	const a=campaign(g.save)
	if(a.stage==='p_beat5')return g.port
	if(a.stage==='m1_4'){
		const bomb=g.enemies.find(e=>e.behavior==='bomb_run'&&e.hp>0)
		if(bomb)return bomb
	}
	if(a.stage==='m1_2'){
		const pod=g.drops.find(d=>d.operation&&d.kind==='pod')
		if(pod)return pod
	}
	if(a.stage==='m1_3'){
		const dis=g.enemies.find(e=>e.disabled&&e.hp>0)
		if(dis)return dis
		const box=g.drops.find(d=>d.operation&&d.kind==='cargo')
		if(box)return box
	}
	if(a.stage==='m1_5'){
		const shard=g.drops.find(d=>d.operation&&d.kind==='shard')
		if(shard)return shard
		const boss=g.enemies.find(e=>e.boss&&e.hp>0)
		if(boss)return boss
	}
	if(a.stage==='m1_1'&&a.step===1)return g.port||g.allies.find(x=>x.operation)
	return g.enemies.find(e=>e.operation&&e.hp>0)||g.drops.find(d=>d.operation)||null
}

export function guidance(g){
	const s=g.save,a=campaign(s),stage=a.stage
	if(stage==='p_beat1'||stage==='p_beat2'||stage==='p_beat3')return 'The Academy Exchange'
	if(stage==='p_beat4a')return 'Evade & raise shields [R] · '+Math.max(0,Math.ceil(16-(g.actTimer||0)))+'s'
	if(stage==='p_beat4b')return 'Destroy 2 Birds-of-Prey [Space]'
	if(stage==='p_beat4c')return 'Strip IKS Bloodfang shields [Q]'
	if(stage==='p_beat4d')return 'IKS Bloodfang retreating…'
	if(stage==='p_beat5')return s.sector===4?'Dock at Earth Spacedock [F]':'Warp to Sol [M] · Dock at Spacedock'
	if(stage==='m1_1'){
		if(s.sector!==0)return 'Warp to '+(missionSectorNames[0]||'Bajor')+' [M]'
		if(a.step===0)return 'Defeat Arkonian raiders ('+g.enemies.filter(e=>e.operation).length+' left)'
		if(a.step===1)return 'Hail Dockmaster Vell at station [F/E]'
		return 'Clear the ambush ('+g.enemies.filter(e=>e.operation).length+' left)'
	}
	if(stage==='m1_2'){
		if(s.sector!==3)return 'Warp to Vega Rim [M]'
		if(a.step===0)return 'Approach & board courier pod [E]'
		return 'Clear Vega Rim ambush ('+g.enemies.filter(e=>e.operation).length+' left)'
	}
	if(stage==='m1_3'){
		if(s.sector!==9)return 'Warp to Neutral Trade Corridor [M]'
		if(g.enemies.some(e=>e.disabled))return 'Board disabled D5 Tanker [E]'
		if(g.drops.some(d=>d.operation&&d.kind==='cargo'))return 'Tractor black box'
		return 'Disable tanker (≤30% hull) or destroy convoy'
	}
	if(stage==='m1_4'){
		if(s.sector!==6)return 'Warp to Andorian Outpost [M]'
		const bomb=g.enemies.find(e=>e.behavior==='bomb_run'&&e.hp>0)
		if(bomb)return 'STOP RIGGED FREIGHTER · '+Math.round(dist(bomb,g.port)*25)+'m to station!'
		return 'Finish Korath raiders ('+g.enemies.filter(e=>e.operation).length+' left)'
	}
	if(stage==='m1_5'){
		if(s.sector!==12)return 'Warp to Raskor Nebula [M]'
		if(g.drops.some(d=>d.operation&&d.kind==='shard'))return 'Tractor Unknown Dampener Shard'
		return 'Defeat Commander Grak (IKS Iron Maw)'
	}
	return 'Act 1 Complete · Free Patrol (Act 2 coming soon)'
}

export function missionShipIds(s){
	const a=campaign(s),st=a.stage
	if(st.startsWith('p_')&&st!=='p_beat5')return [CAST_SHIPS.HERO_PROLOGUE,CAST_SHIPS.ALLY_VORN,CAST_SHIPS.BOSS_BLOODFANG,CAST_SHIPS.RAIDER_BOP]
	if(st==='m1_1'&&s.sector===0)return [CAST_SHIPS.ARKONIAN,CAST_SHIPS.BAJORAN_FREIGHT,CAST_SHIPS.RAIDER_CUTOUT]
	if(st==='m1_2'&&s.sector===3)return [CAST_SHIPS.RAIDER_CUTOUT,CAST_SHIPS.RAIDER_BOP]
	if(st==='m1_3'&&s.sector===9)return [CAST_SHIPS.D5_TANKER,CAST_SHIPS.RAIDER_BOP]
	if(st==='m1_4'&&s.sector===6)return [CAST_SHIPS.ANDORIAN,CAST_SHIPS.ALLY_VORN,CAST_SHIPS.RAIDER_BOP,CAST_SHIPS.KLINGON_FREIGHT]
	if(st==='m1_5'&&s.sector===12)return [CAST_SHIPS.BOSS_GRAK,CAST_SHIPS.RAIDER_BOP]
	return []
}

function clearOps(g){
	g.allies=g.allies.filter(t=>!t.operation)
	g.enemies=g.enemies.filter(t=>!t.operation)
	g.drops=g.drops.filter(t=>!t.operation)
	g.shots=g.shots.filter(t=>!t.target?.operation&&!t.shooter?.operation)
	g.bombFreighter=null
}

export function setLocks(g,locks){
	g.locks={canThrust:true,canShield:true,canPhaser:true,canTorpedo:true,canRoutePower:true,...locks}
}

export function setup(g){
	const s=g.save,a=campaign(s)
	clearOps(g)
	g.actTimer=0
	g.redAlert=false
	g.pulseWave=null
	setLocks(g,{})

	// Prologue Beats 1-4 (Khitomer Border Buoy — sector 12)
	if(a.stage==='p_beat1'||a.stage==='p_beat4a'){
		s.ship=CAST_SHIPS.HERO_PROLOGUE
		if(!s.owned.includes(CAST_SHIPS.HERO_PROLOGUE))s.owned.push(CAST_SHIPS.HERO_PROLOGUE)
		g.player.x=0;g.player.z=0;g.player.angle=0;g.player.vx=0;g.player.vz=0
		g.engaged=true
		if(a.stage==='p_beat1'){
			g.player.hp=100;s.lowered=true;g.player.shield=0
			const vorn=mkShip(CAST_SHIPS.ALLY_VORN,28,4,1,{name:'IKS Vorn',captain:'Korag',hostile:false,faction:4,isVorn:true,shield:0,angle:0})
			g.allies.push(vorn)
			g.cutscene={active:true,beat:1,controlsLocked:true}
			setLocks(g,{canThrust:false,canShield:false,canPhaser:false,canTorpedo:false,canRoutePower:false})
			g.emit('dialog',{id:'beat1',blocking:true})
		}else{
			// Reloading straight into Beat 4A checkpoint
			spawnPrologueEnemies(g,true)
			g.player.hp=45;g.redAlert=true
			setLocks(g,{canThrust:true,canShield:true,canPhaser:false,canTorpedo:false,canRoutePower:true})
			g.emit('dialog',{id:'beat4a',blocking:false})
		}
		return
	}

	if(a.stage==='p_beat5'&&s.sector===4){
		g.note('Dock at Earth Spacedock [F]')
		return
	}

	// Act 1.1: Ghost Signal (Bajor sector 0)
	if(a.stage==='m1_1'&&s.sector===0){
		a.step=0
		const rakan=mkShip(CAST_SHIPS.BAJORAN_FREIGHT,g.port.x-60,g.port.z+40,10,{name:'SS Rakan',captain:'Vell’s Crew',faction:1,max:180,shield:70})
		g.allies.push(rakan)
		g.enemies.push(
			mkShip(CAST_SHIPS.ARKONIAN,rakan.x+70,rakan.z-40,11,{name:'Arkonian Raider I',captain:'Zhal',hostile:true,faction:2}),
			mkShip(CAST_SHIPS.ARKONIAN,rakan.x-50,rakan.z-60,12,{name:'Arkonian Raider II',captain:'Vek',hostile:true,faction:2})
		)
		g.select(g.enemies[0])
		g.emit('dialog',{id:'m11_distress',blocking:false})
		return
	}

	// Act 1.2: Dead Drop at Vega Rim (Betazed sector 3)
	if(a.stage==='m1_2'&&s.sector===3){
		a.step=0
		const pod={x:-40,z:50,angle:0,operation:true,kind:'pod',name:'Courier Pod',boardable:true}
		g.drops.push(pod)
		g.select(pod)
		g.emit('dialog',{id:'m12_intro',blocking:false})
		return
	}

	// Act 1.3: Blood & Dilithium (Trill sector 9)
	if(a.stage==='m1_3'&&s.sector===9){
		a.step=0
		g.enemies.push(
			mkShip(CAST_SHIPS.D5_TANKER,-30,90,20,{name:'Korath Tanker Alpha',captain:'Daxen',hostile:true,faction:4,max:170,shield:65,allowDisable:true,disableThreshold:0.30}),
			mkShip(CAST_SHIPS.D5_TANKER,40,115,21,{name:'Korath Tanker Beta',captain:'Mornak',hostile:true,faction:4,max:170,shield:65,allowDisable:true,disableThreshold:0.30}),
			mkShip(CAST_SHIPS.RAIDER_BOP,-65,65,22,{name:'IKS Escort I',captain:'Korr',hostile:true,faction:4,max:95,shield:35}),
			mkShip(CAST_SHIPS.RAIDER_BOP,65,70,23,{name:'IKS Escort II',captain:'Rell',hostile:true,faction:4,max:95,shield:35})
		)
		g.select(g.enemies[0])
		g.emit('dialog',{id:'m13_intro',blocking:false})
		return
	}

	// Act 1.4: Silent Running (Andoria sector 6)
	if(a.stage==='m1_4'&&s.sector===6){
		a.step=0
		const shran=mkShip(CAST_SHIPS.ANDORIAN,g.port.x-55,g.port.z+30,30,{name:"IGV Shran’s Pride",captain:"Tarel zh’Vel",faction:0,max:220,shield:140})
		g.allies.push(shran)
		const extra=a.flags.act1_captured_tanker?1.3:1.0
		const bomb=mkShip(CAST_SHIPS.KLINGON_FREIGHT,g.port.x-220*extra,g.port.z+195*extra,31,{
			name:'RIGGED FREIGHTER',captain:'Automated',hostile:true,faction:4,max:140,shield:50,behavior:'bomb_run'
		})
		g.bombFreighter=bomb
		g.enemies.push(
			bomb,
			mkShip(CAST_SHIPS.ALLY_VORN,g.port.x-105,g.port.z+75,32,{name:'IKS Korath Raider',captain:'Vok',hostile:true,faction:4,max:140,shield:70}),
			mkShip(CAST_SHIPS.RAIDER_BOP,g.port.x-120,g.port.z+40,33,{name:'IKS Viper I',captain:'Gor',hostile:true,faction:4,max:90,shield:35}),
			mkShip(CAST_SHIPS.RAIDER_BOP,g.port.x-75,g.port.z+110,34,{name:'IKS Viper II',captain:'Torg',hostile:true,faction:4,max:90,shield:35})
		)
		g.select(bomb)
		g.emit('dialog',{id:'m14_intro',blocking:false})
		return
	}

	// Act 1.5: The Viper's Nest (Khitomer sector 12)
	if(a.stage==='m1_5'&&s.sector===12){
		a.step=0
		const boss=mkShip(CAST_SHIPS.BOSS_GRAK,0,120,40,{
			name:'IKS Iron Maw',captain:'Commander Grak',hostile:true,faction:4,
			max:260,shield:145,boss:true,onHullPct:0.50,cloakAlpha:0,cloakTarget:1
		})
		const b1=mkShip(CAST_SHIPS.RAIDER_BOP,-55,95,41,{name:'IKS Fang I',captain:'Huk',hostile:true,faction:4,max:95,shield:40,cloakAlpha:0,cloakTarget:1})
		const b2=mkShip(CAST_SHIPS.RAIDER_BOP,55,95,42,{name:'IKS Fang II',captain:'Dral',hostile:true,faction:4,max:95,shield:40,cloakAlpha:0,cloakTarget:1})
		g.enemies.push(boss,b1,b2)
		g.select(boss)
		g.emit('dialog',{id:'m15_intro',blocking:false})
		return
	}
}

function spawnPrologueEnemies(g,visible=false){
	const alpha=visible?1:0
	const boss=mkShip(CAST_SHIPS.BOSS_BLOODFANG,0,115,2,{
		name:'IKS Bloodfang',captain:"Lord General K’Varn",hostile:true,faction:4,
		max:420,shield:240,boss:true,cloakAlpha:alpha,cloakTarget:1
	})
	const e1=mkShip(CAST_SHIPS.RAIDER_BOP,-52,78,3,{name:'IKS Escort Alpha',captain:'Torak',hostile:true,faction:4,max:85,shield:30,cloakAlpha:alpha,cloakTarget:1})
	const e2=mkShip(CAST_SHIPS.RAIDER_BOP,52,78,4,{name:'IKS Escort Beta',captain:'Krenn',hostile:true,faction:4,max:85,shield:30,cloakAlpha:alpha,cloakTarget:1})
	g.enemies.push(boss,e1,e2)
	g.select(e1)
}

export function onDialogDone(g,id){
	const s=g.save,a=campaign(s)
	if(id==='beat1'){
		// Detonate IKS Vorn!
		a.stage='p_beat2'
		const vorn=g.allies.find(x=>x.isVorn)
		if(vorn){g.emit('blast',vorn);g.allies=g.allies.filter(x=>x!==vorn)}
		g.shake=1.2
		g.player.hp=45
		g.player.vx=-24;g.player.vz=0 // Radial impulse push sideways away from Vorn
		g.redAlert=true
		g.emit('alert','federation')
		g.emit('dialog',{id:'beat2',blocking:true})
	}else if(id==='beat2'){
		a.stage='p_beat3'
		spawnPrologueEnemies(g,false)
		g.emit('dialog',{id:'beat3',blocking:true})
	}else if(id==='beat3'){
		// Unlock Beat 4A + save checkpoint!
		a.stage='p_beat4a'
		g.cutscene=null
		g.actTimer=0
		a.checkpoint={stage:'p_beat4a'}
		setLocks(g,{canThrust:true,canShield:true,canPhaser:false,canTorpedo:false,canRoutePower:true})
		g.store()
		g.emit('dialog',{id:'beat4a',blocking:false})
	}else if(id==='beat4d'){
		a.stage='p_beat5'
		g.cutscene=null
		g.redAlert=false
		setLocks(g,{})
		g.store()
		g.note('Warp to Sol [M] and dock at Earth Spacedock [F]')
	}else if(id==='beat5'){
		// Transition from USS Meridian (Akira) to Starter Oberth + 500 GPL!
		a.stage='m1_1';a.step=0
		a.flags.meridian_refit=true
		s.ship=CAST_SHIPS.STARTER
		s.owned=[CAST_SHIPS.STARTER]
		s.latinum=500
		s.reputation=0
		s.powerAlloc=null
		g.player.hp=100;g.player.shield=g.maxShields;g.player.ammo=g.maxAmmo;g.player.lostPower=0
		g.emit('swapShip',CAST_SHIPS.STARTER)
		g.store()
		g.emit('dialog',{id:'m11_intro',blocking:false})
	}else if(id==='m11_done'){
		a.stage='m1_2';a.step=0;g.store()
		g.note('Mission 1.2 unlocked · Warp to Vega Rim (Betazed)')
	}else if(id==='m12_done'){
		a.stage='m1_3';a.step=0;a.flags.crucible_open=true;g.store()
		g.note('Mission 1.3 unlocked · Neutral Trade Corridor (Trill)')
	}else if(id==='m13_done'){
		a.stage='m1_4';a.step=0;g.store()
		g.note('Mission 1.4 unlocked · Andorian Outpost (Andoria)')
	}else if(id==='m14_done'){
		a.stage='m1_5';a.step=0;g.store()
		g.note('Mission 1.5 unlocked · Raskor Nebula (Khitomer)')
	}else if(id==='m15_done'){
		a.stage='done';a.flags.act1_complete=true;s.chapter=1;g.store()
		g.note('Act 1 Complete! Tier-2 ships unlocked.')
	}
}

export function onDock(g){
	const s=g.save,a=campaign(s)
	if(a.stage==='p_beat5'&&s.sector===4){
		g.emit('dialog',{id:'beat5',blocking:true})
		return true
	}
	if(a.stage==='m1_1'&&s.sector===0&&a.step===1){
		triggerVellChoice(g)
		return true
	}
	return false
}

export function triggerVellChoice(g){
	const s=g.save,a=campaign(s)
	g.emit('choice',{
		line:scripts.m11_vell,
		choices:[
			{label:'Pay 250 Latinum',sub:'Instant logs · 10% GPL discount at Bajor',run:()=>{
				s.latinum=Math.max(0,s.latinum-250)
				a.flags.act1_bribed_vell=true
				s.reputation+=150;s.latinum+=300
				g.note('+150 REP · +300 GPL (net +50)')
				g.emit('dialog',{id:'m11_vell_bribe',blocking:true,next:'m11_done'})
				g.store()
			}},
			{label:'Pull Starfleet Rank',sub:'Logs free · Triggers station ambush (+bonus REP)',run:()=>{
				a.flags.act1_bribed_vell=false
				a.step=2
				g.enemies.push(
					mkShip(CAST_SHIPS.ARKONIAN,g.port.x-90,g.port.z+40,15,{name:'Ambush Arkonian',captain:'Sorn',hostile:true,faction:2}),
					mkShip(CAST_SHIPS.RAIDER_CUTOUT,g.port.x-60,g.port.z+85,16,{name:'Ambush Raider',captain:'Vex',hostile:true,faction:2})
				)
				g.emit('dialog',{id:'m11_vell_rank',blocking:false})
				g.store()
			}}
		]
	})
}

export function onInteract(g,t){
	const s=g.save,a=campaign(s)
	if(a.stage==='m1_1'&&s.sector===0&&a.step===1){triggerVellChoice(g);return true}
	if(a.stage==='m1_2'&&a.step===0&&t?.kind==='pod'){
		g.emit('choice',{
			line:scripts.m12_pod,
			choices:[
				{label:'Engineering Beam-In',sub:'Safe · 10s wait as raiders arrive',run:()=>{
					a.step=1
					g.drops=g.drops.filter(d=>d!==t)
					spawnM12Ambush(g)
					g.emit('dialog',{id:'m12_ambush',blocking:false})
				}},
				{label:'Remote Bruteforce Hack',sub:'Instant · Shields drop to 50%',run:()=>{
					a.step=1
					g.drops=g.drops.filter(d=>d!==t)
					g.player.shield=Math.min(g.player.shield,g.maxShields*.5)
					g.note('EMP Surge! Shields dropped to 50%')
					spawnM12Ambush(g)
					g.emit('dialog',{id:'m12_ambush',blocking:false})
				}}
			]
		})
		return true
	}
	if(t?.disabled&&t.hp>0&&dist(t,g.player)<=22){
		// Board disabled ship! (Mission 1.3)
		a.flags.act1_captured_tanker=true
		s.reputation+=350;s.latinum+=700
		clearOps(g)
		g.note('Tanker boarded! +350 REP · +700 GPL')
		g.emit('dialog',{id:'m13_done',blocking:true})
		g.store()
		return true
	}
	return false
}

function spawnM12Ambush(g){
	g.enemies.push(
		mkShip(CAST_SHIPS.RAIDER_CUTOUT,-60,65,17,{name:'Border Raider I',captain:'Krell',hostile:true,faction:2,max:95,shield:40}),
		mkShip(CAST_SHIPS.RAIDER_CUTOUT,60,65,18,{name:'Border Raider II',captain:'Mek',hostile:true,faction:2,max:95,shield:40}),
		mkShip(CAST_SHIPS.RAIDER_BOP,0,105,19,{name:'Korath Bird-of-Prey',captain:'Vok',hostile:true,faction:4,max:110,shield:45,cloakAlpha:0,cloakTarget:1})
	)
	g.select(g.enemies[0])
}

export function onEnemyRemoved(g,t){
	const s=g.save,a=campaign(s)
	if(a.stage==='p_beat4b'){
		const bops=g.enemies.filter(e=>e.operation&&!e.boss)
		if(!bops.length){
			a.stage='p_beat4c'
			setLocks(g,{canThrust:true,canShield:true,canPhaser:true,canTorpedo:true,canRoutePower:true})
			g.emit('dialog',{id:'beat4c',blocking:false})
		}
	}else if(a.stage==='m1_1'&&s.sector===0){
		const left=g.enemies.filter(e=>e.operation)
		if(!left.length){
			if(a.step===0){a.step=1;g.note('Hail Dockmaster Vell at the station [E/F]');triggerVellChoice(g)}
			else if(a.step===2){
				s.reputation+=220;s.latinum+=300
				g.note('Ambush cleared! +220 REP · +300 GPL')
				g.emit('dialog',{id:'m11_done',blocking:true})
			}
		}
	}else if(a.stage==='m1_2'&&a.step===1&&!g.enemies.some(e=>e.operation)){
		s.reputation+=200;s.latinum+=450
		g.note('Dead drop secured! +200 REP · +450 GPL')
		g.emit('dialog',{id:'m12_done',blocking:true})
	}else if(a.stage==='m1_3'){
		const tankers=g.enemies.filter(e=>e.allowDisable)
		if(!tankers.length&&!a.flags.act1_captured_tanker){
			const box={x:t.x,z:t.z,angle:0,operation:true,kind:'cargo',name:'Black Box'}
			g.drops.push(box);g.select(box)
			g.note('Tankers destroyed — tractor the Black Box!')
		}
	}else if(a.stage==='m1_4'){
		if(t.behavior==='bomb_run'){g.bombFreighter=null;g.note('Rigged freighter stopped! Finish the raiders.')}
		if(!g.enemies.some(e=>e.operation)){
			s.reputation+=350;s.latinum+=600;a.flags.andorian_goodwill=true
			g.note('Outpost saved! +350 REP · +600 GPL')
			g.emit('dialog',{id:'m14_done',blocking:true})
		}
	}else if(a.stage==='m1_5'&&t.boss){
		const shard={x:t.x,z:t.z,angle:0,operation:true,kind:'shard',name:'Unknown Dampener Shard'}
		g.drops.push(shard);g.select(shard)
		g.note('Tractor the Unknown Dampener Shard!')
	}
}

export function onDropCollected(g,d){
	const s=g.save,a=campaign(s)
	if(a.stage==='m1_3'&&d.kind==='cargo'){
		s.reputation+=225;s.latinum+=400
		g.note('Black Box recovered! +225 REP · +400 GPL')
		g.emit('dialog',{id:'m13_done',blocking:true})
		return true
	}
	if(a.stage==='m1_5'&&d.kind==='shard'){
		s.reputation+=500;s.latinum+=1200
		g.note('Act 1 Complete! +500 REP · +1,200 GPL')
		g.emit('dialog',{id:'m15_done',blocking:true})
		return true
	}
	return false
}

export function missionTick(g,dt){
	const s=g.save,a=campaign(s)
	g.shake=Math.max(0,(g.shake||0)-dt*1.8)
	if(g.pulseWave){
		g.pulseWave.r+=dt*140;g.pulseWave.alpha=Math.max(0,1-g.pulseWave.r/180)
		if(g.pulseWave.alpha<=0)g.pulseWave=null
	}
	// Smooth cloak dissolve / decloak animation
	for(const e of [...g.enemies]){
		if(e.cloakTarget!=null&&e.cloakAlpha!==e.cloakTarget){
			const dir=e.cloakTarget>e.cloakAlpha?1:-1
			e.cloakAlpha=Math.max(0,Math.min(1,e.cloakAlpha+dir*dt*.85))
		}
		if(e.retreating&&e.cloakAlpha<=0.02){
			g.enemies=g.enemies.filter(x=>x!==e)
		}
		if(e.grace>0)e.grace=Math.max(0,e.grace-dt)
		// Boss Phase 2: Energy Dampener Pulse at <= 50% hull (Mission 1.5)
		if(e.onHullPct!=null&&!e.phaseTriggered&&e.hp/e.max<=e.onHullPct){
			e.phaseTriggered=true
			g.pulseWave={x:e.x,z:e.z,r:4,alpha:1}
			g.player.shield=Math.max(0,g.player.shield-g.maxShields*0.4)
			g.player.lostPower=Math.min(3,(g.player.lostPower||0)+2)
			g.player.powerDelay=4
			g.shake=.9
			g.emit('alert','voyager')
			g.emit('dialog',{id:'m15_phase2',blocking:false})
		}
		// Bomb-run AI (Mission 1.4)
		if(e.behavior==='bomb_run'&&g.port&&e.hp>0){
			const dx=g.port.x-e.x,dz=g.port.z-e.z,d=Math.hypot(dx,dz)
			e.angle=Math.atan2(dx,dz)
			e.x+=Math.sin(e.angle)*dt*10.5;e.z+=Math.cos(e.angle)*dt*10.5
			if(d<=10){
				g.emit('blast',e);g.shake=1.2;g.note('Outpost hit! Restarting Mission 1.4…')
				setup(g)
			}
		}
	}
	// Prologue Beat 4A: Survive 16 seconds
	if(a.stage==='p_beat4a'){
		g.actTimer=(g.actTimer||0)+dt
		if(g.actTimer>=16){
			a.stage='p_beat4b'
			setLocks(g,{canThrust:true,canShield:true,canPhaser:true,canTorpedo:false,canRoutePower:true})
			g.emit('dialog',{id:'beat4b',blocking:false})
		}
	}
	// Prologue Beat 4: ensure IKS Bloodfang can never be destroyed before its retreat dialogue
	if(a.stage==='p_beat4a'||a.stage==='p_beat4b'||a.stage==='p_beat4c'){
		const boss=g.enemies.find(e=>e.boss)
		if(boss){
			const shPct=boss.limit>0?boss.shield/boss.limit:1
			const huPct=boss.max>0?boss.hp/boss.max:1
			if(huPct<0.75)boss.hp=boss.max*0.75
			if(shPct<=0.25||huPct<=0.75){
				a.stage='p_beat4d'
				boss.invulnerable=true;boss.retreating=true;boss.cloakTarget=0
				setLocks(g,{canThrust:true,canShield:true,canPhaser:false,canTorpedo:false,canRoutePower:true})
				g.emit('dialog',{id:'beat4d',blocking:true})
			}
		}
	}
}

export function retryCheckpoint(g){
	const a=campaign(g.save)
	if(a.stage.startsWith('p_')){
		a.stage='p_beat4a'
		g.player.hp=45;g.player.shield=g.maxShields
		setup(g);return true
	}
	return false
}
