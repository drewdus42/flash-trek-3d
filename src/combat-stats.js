import {additions} from './roster.js'
import {variants} from './variants.js'
import {classes,firstAddition} from './catalog.js'

export const POWER_SLOTS=3

// Canon Star Trek weapon catalog: each weapon type has its own shield dmg, hull dmg, and firing radius.
// Phasers: stronger vs shields. Torpedoes: stronger vs hull. Disruptors: even vs both, forward-only.
export const weaponCatalog={
	phasers:{
		type4:{name:'Type-IV Phaser',shieldDmg:10,hullDmg:5,range:75},
		type6:{name:'Type-VI Phaser',shieldDmg:15,hullDmg:7,range:90},
		type8:{name:'Type-VIII Phaser',shieldDmg:19,hullDmg:9,range:100},
		type10:{name:'Type-X Phaser Array',shieldDmg:26,hullDmg:13,range:120},
		type12:{name:'Type-XII Phaser Array',shieldDmg:34,hullDmg:17,range:138},
		pulse:{name:'Defiant Pulse Phaser',shieldDmg:24,hullDmg:14,range:90},
		particle:{name:'Vulcan Particle Beam',shieldDmg:18,hullDmg:9,range:98},
		polaron:{name:'Dominion Polaron Beam',shieldDmg:32,hullDmg:16,range:135},
		cutting:{name:'Borg Cutting Beam',shieldDmg:42,hullDmg:24,range:155}
	},
	torpedoes:{
		micro:{name:'Micro-Torpedo',shieldDmg:16,hullDmg:38,range:125},
		spatial:{name:'Photonic Torpedo',shieldDmg:20,hullDmg:46,range:135},
		photon:{name:'Photon Torpedo',shieldDmg:28,hullDmg:66,range:165},
		quantum:{name:'Quantum Torpedo',shieldDmg:42,hullDmg:96,range:195},
		plasma:{name:'Romulan Plasma Torpedo',shieldDmg:38,hullDmg:86,range:185},
		transphasic:{name:'Transphasic Torpedo',shieldDmg:52,hullDmg:120,range:215}
	},
	disruptors:{
		phase:{name:'Andorian Phase Cannon',shieldDmg:18,hullDmg:18,range:105},
		klingon:{name:'Klingon Disruptor',shieldDmg:21,hullDmg:21,range:110},
		spiral:{name:'Spiral-Wave Disruptor',shieldDmg:24,hullDmg:24,range:120},
		pulse_cannon:{name:'Federation Pulse Cannon',shieldDmg:26,hullDmg:26,range:105},
		romulan:{name:'Romulan Heavy Disruptor',shieldDmg:32,hullDmg:32,range:138},
		dominion:{name:'Dominion Polaron Cannon',shieldDmg:36,hullDmg:36,range:145},
		borg_blast:{name:'Borg Disruptive Bolt',shieldDmg:38,hullDmg:38,range:150},
		bioplasma:{name:'8472 Bio-Plasma Beam',shieldDmg:48,hullDmg:48,range:125}
	}
}

export function cloneWeaponCatalog(){
	const out={}
	for(const [cat,group] of Object.entries(weaponCatalog)){
		out[cat]={}
		for(const [k,v] of Object.entries(group))out[cat][k]={...v}
	}
	return out
}

// Per-ship lore + scale profile: speed, hull, shield, powerBars (3-9), torpedoCapacity (0-200),
// and weapon loadout IDs referencing weaponCatalog ('none' if unequipped).
export const shipProfiles={
	// --- Utility, Runabouts & Freighters ---
	28:{speed:23,hull:100,shield:100,powerBars:3,torpedoCapacity:14,phaser:'type4',torpedo:'micro',disruptor:'none'},           // Oberth science vessel
	14:{speed:13,hull:90,shield:45,powerBars:3,torpedoCapacity:0,phaser:'type4',torpedo:'none',disruptor:'none'},             // Bajoran freighter
	42:{speed:12,hull:95,shield:40,powerBars:3,torpedoCapacity:0,phaser:'none',torpedo:'none',disruptor:'klingon'},           // D5 tanker
	43:{speed:13,hull:110,shield:50,powerBars:3,torpedoCapacity:0,phaser:'none',torpedo:'none',disruptor:'klingon'},          // Klingon freighter

	// --- 22nd–24th c. Escorts, Raiders & Frigates ---
	6:{speed:26,hull:95,shield:45,powerBars:4,torpedoCapacity:10,phaser:'none',torpedo:'spatial',disruptor:'klingon'},        // Bird of Prey (Enterprise)
	5:{speed:28,hull:115,shield:65,powerBars:4,torpedoCapacity:14,phaser:'none',torpedo:'photon',disruptor:'klingon'},        // Bird of Prey (classic)
	11:{speed:21,hull:135,shield:70,powerBars:4,torpedoCapacity:16,phaser:'none',torpedo:'spatial',disruptor:'klingon'},      // D5 cruiser
	29:{speed:26,hull:130,shield:110,powerBars:4,torpedoCapacity:18,phaser:'type8',torpedo:'photon',disruptor:'none'},        // Saber escort
	26:{speed:21,hull:145,shield:105,powerBars:4,torpedoCapacity:24,phaser:'type6',torpedo:'photon',disruptor:'none'},        // Miranda frigate
	4:{speed:17,hull:150,shield:130,powerBars:4,torpedoCapacity:0,phaser:'type6',torpedo:'none',disruptor:'none'},            // Olympic medical ship
	37:{speed:22,hull:155,shield:115,powerBars:4,torpedoCapacity:20,phaser:'type6',torpedo:'photon',disruptor:'none'},        // Courageous
	38:{speed:20,hull:165,shield:120,powerBars:4,torpedoCapacity:20,phaser:'type6',torpedo:'photon',disruptor:'none'},        // Essex
	27:{speed:23,hull:165,shield:130,powerBars:5,torpedoCapacity:24,phaser:'type8',torpedo:'photon',disruptor:'none'},        // Norway frigate
	22:{speed:34,hull:175,shield:165,powerBars:6,torpedoCapacity:24,phaser:'type10',torpedo:'photon',disruptor:'none'},       // Protostar
	31:{speed:32,hull:210,shield:185,powerBars:6,torpedoCapacity:32,phaser:'pulse',torpedo:'quantum',disruptor:'pulse_cannon'},// Defiant

	// --- 22nd–23rd c. Cruisers & Allied Warships ---
	10:{speed:20,hull:155,shield:95,powerBars:5,torpedoCapacity:16,phaser:'type6',torpedo:'spatial',disruptor:'phase'},       // Kumari
	1:{speed:20,hull:175,shield:130,powerBars:5,torpedoCapacity:24,phaser:'type6',torpedo:'photon',disruptor:'none'},         // Constitution (TOS)
	13:{speed:18,hull:200,shield:145,powerBars:5,torpedoCapacity:20,phaser:'particle',torpedo:'spatial',disruptor:'none'},    // D’Kyr
	25:{speed:20,hull:205,shield:155,powerBars:5,torpedoCapacity:28,phaser:'type8',torpedo:'photon',disruptor:'none'},        // Constitution refit
	24:{speed:20,hull:215,shield:160,powerBars:5,torpedoCapacity:28,phaser:'type8',torpedo:'photon',disruptor:'none'},        // Constitution (SNW)
	3:{speed:19,hull:220,shield:165,powerBars:5,torpedoCapacity:28,phaser:'type8',torpedo:'photon',disruptor:'none'},         // Enterprise (DSC)

	// --- 24th c. Cruisers, Explorers & Cardassian Defenses ---
	34:{speed:18,hull:195,shield:145,powerBars:5,torpedoCapacity:24,phaser:'type8',torpedo:'photon',disruptor:'none'},        // California
	40:{speed:24,hull:215,shield:205,powerBars:6,torpedoCapacity:38,phaser:'type10',torpedo:'photon',disruptor:'none'},       // Intrepid (Voyager)
	7:{speed:0,hull:220,shield:190,powerBars:5,torpedoCapacity:40,phaser:'none',torpedo:'photon',disruptor:'spiral'},         // Cardassian weapon platform
	16:{speed:18,hull:235,shield:150,powerBars:5,torpedoCapacity:24,phaser:'type8',torpedo:'photon',disruptor:'spiral'},       // Galor cruiser
	8:{speed:22,hull:265,shield:220,powerBars:6,torpedoCapacity:80,phaser:'type10',torpedo:'quantum',disruptor:'none'},       // Akira (torpedo cruiser)

	// --- 24th–25th c. Heavy Cruisers, Dreadnoughts & Apex Warships ---
	23:{speed:25,hull:275,shield:255,powerBars:7,torpedoCapacity:48,phaser:'type10',torpedo:'quantum',disruptor:'none'},      // Prometheus
	19:{speed:18,hull:290,shield:250,powerBars:7,torpedoCapacity:44,phaser:'type10',torpedo:'quantum',disruptor:'none'},      // Duderstadt
	44:{speed:16,hull:295,shield:235,powerBars:6,torpedoCapacity:40,phaser:'none',torpedo:'plasma',disruptor:'romulan'},      // Vreedex
	45:{speed:32,hull:290,shield:280,powerBars:7,torpedoCapacity:0,phaser:'polaron',torpedo:'none',disruptor:'bioplasma'},    // Species 8472 bioship
	18:{speed:19,hull:325,shield:280,powerBars:7,torpedoCapacity:52,phaser:'type12',torpedo:'quantum',disruptor:'none'},      // Chimera
	33:{speed:15,hull:340,shield:300,powerBars:7,torpedoCapacity:64,phaser:'type10',torpedo:'photon',disruptor:'none'},       // Galaxy
	41:{speed:19,hull:350,shield:305,powerBars:7,torpedoCapacity:60,phaser:'type12',torpedo:'quantum',disruptor:'none'},      // Inquiry
	0:{speed:18,hull:380,shield:340,powerBars:7,torpedoCapacity:72,phaser:'type12',torpedo:'quantum',disruptor:'none'},       // Sovereign
	30:{speed:14,hull:390,shield:330,powerBars:7,torpedoCapacity:72,phaser:'type12',torpedo:'quantum',disruptor:'none'},      // Dedication
	12:{speed:13,hull:410,shield:310,powerBars:7,torpedoCapacity:60,phaser:'none',torpedo:'plasma',disruptor:'romulan'},      // D’deridex

	// --- Super-Capitals, Bosses & Starbases ---
	21:{speed:13,hull:490,shield:440,powerBars:8,torpedoCapacity:100,phaser:'type12',torpedo:'quantum',disruptor:'none'},     // Odyssey
	17:{speed:11,hull:540,shield:380,powerBars:8,torpedoCapacity:90,phaser:'polaron',torpedo:'photon',disruptor:'dominion'},  // Dominion battleship
	15:{speed:8,hull:760,shield:520,powerBars:9,torpedoCapacity:0,phaser:'cutting',torpedo:'none',disruptor:'borg_blast'},    // Borg cube
	35:{speed:0,hull:340,shield:140,powerBars:3,torpedoCapacity:0,phaser:'none',torpedo:'none',disruptor:'none'},             // Type 1 drydock
	32:{speed:0,hull:900,shield:680,powerBars:9,torpedoCapacity:160,phaser:'type12',torpedo:'quantum',disruptor:'none'}       // Earth Spacedock
}

additions.forEach((row,i)=>{
	const id=i+firstAddition
	shipProfiles[id]={...shipProfiles[row[3]],...variants[id]}
})

export function resolveWeapon(cat,key,catalog=weaponCatalog){
	const def=key&&key!=='none'?catalog[cat]?.[key]:null
	return def?{on:true,type:key,name:def.name,shieldDmg:def.shieldDmg,hullDmg:def.hullDmg,range:def.range}
		:{on:false,type:'none',name:'None',shieldDmg:0,hullDmg:0,range:0}
}

export function defaultShipStats(id,catalog=weaponCatalog){
	const p=shipProfiles[id]
	if(p)return {
		speed:p.speed,hull:p.hull,shield:p.shield,powerBars:p.powerBars,torpedoCapacity:p.torpedoCapacity,
		loadout:{phaser:p.phaser,torpedo:p.torpedo,disruptor:p.disruptor},
		phasers:resolveWeapon('phasers',p.phaser,catalog),
		torpedoes:resolveWeapon('torpedoes',p.torpedo,catalog),
		disruptors:resolveWeapon('disruptors',p.disruptor,catalog)
	}
	const c=classes[id]
	const armor=c?.[6]??1,handling=c?.[7]??1
	return {
		speed:Math.round(17*handling),hull:Math.round(100*armor),shield:100,powerBars:5,torpedoCapacity:16,
		loadout:{phaser:'type8',torpedo:'photon',disruptor:'none'},
		phasers:resolveWeapon('phasers','type8',catalog),
		torpedoes:resolveWeapon('torpedoes','photon',catalog),
		disruptors:resolveWeapon('disruptors','none',catalog)
	}
}

export function defaultAllocation(total){
	const bars=Math.max(3,Math.min(9,Math.round(total)))
	const s=Math.min(POWER_SLOTS,Math.ceil(bars/3))
	const w=Math.min(POWER_SLOTS,Math.ceil((bars-s)/2))
	const e=Math.min(POWER_SLOTS,bars-s-w)
	return {s,w,e}
}

export function normalizeAllocation(alloc,total){
	const bars=Math.max(3,Math.min(9,Math.round(total)))
	let s=Math.max(0,Math.min(POWER_SLOTS,Math.round(alloc?.s??0)))
	let w=Math.max(0,Math.min(POWER_SLOTS,Math.round(alloc?.w??0)))
	let e=Math.max(0,Math.min(POWER_SLOTS,Math.round(alloc?.e??0)))
	let sum=s+w+e
	const order=['s','w','e']
	const obj={s,w,e}
	while(sum>bars){
		const hi=order.slice().sort((a,b)=>obj[b]-obj[a])[0]
		obj[hi]--;sum--
	}
	while(sum<bars){
		const lo=order.filter(k=>obj[k]<POWER_SLOTS).sort((a,b)=>obj[a]-obj[b])[0]
		if(!lo)break
		obj[lo]++;sum++
	}
	return obj
}

// Shift +1 bar into target system ('s'|'w'|'e') by taking 1 bar from the highest other system.
export function shiftPower(alloc,target,total){
	return adjustPower(alloc,target,1,total)
}
// Adjust target system by +1 (steal from highest other) or -1 (give to lowest other).
export function adjustPower(alloc,target,delta,total){
	const cur=normalizeAllocation(alloc,total)
	if(delta>0){
		if(cur[target]>=POWER_SLOTS)return cur
		const others=['s','w','e'].filter(k=>k!==target&&cur[k]>0).sort((a,b)=>cur[b]-cur[a])
		if(!others.length)return cur
		cur[target]++
		cur[others[0]]--
		return cur
	}
	if(delta<0){
		if(cur[target]<=0)return cur
		const others=['s','w','e'].filter(k=>k!==target&&cur[k]<POWER_SLOTS).sort((a,b)=>cur[a]-cur[b])
		if(!others.length)return cur
		cur[target]--
		cur[others[0]]++
		return cur
	}
	return cur
}

// Power loss drains Shields first, then Weapons, then Engines.
export function effectivePower(alloc,lostPower=0){
	const lost=Math.max(0,Math.floor(lostPower))
	const s=Math.max(0,alloc.s-lost)
	const rem1=Math.max(0,lost-alloc.s)
	const w=Math.max(0,alloc.w-rem1)
	const rem2=Math.max(0,rem1-alloc.w)
	const e=Math.max(0,alloc.e-rem2)
	return {s,w,e,lost}
}

export function powerFactors(eff){
	return {
		shieldRegen:eff.s/POWER_SLOTS,
		weaponDamage:.3+.7*(eff.w/POWER_SLOTS),
		weaponReload:.35+.65*(eff.w/POWER_SLOTS),
		weaponRange:.4+.6*(eff.w/POWER_SLOTS),
		engineSpeed:.3+.7*(eff.e/POWER_SLOTS),
		engineTurn:.3+.7*(eff.e/POWER_SLOTS)
	}
}
