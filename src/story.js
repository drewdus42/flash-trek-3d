// Cast directory for Flash Trek 3D — Prologue & Act 1 (House Korath Arc)
export const cast={
	vance:{name:'Vance',rank:'Captain',role:'Commanding Officer',vessel:'USS Meridian',faction:0,color:'#7ce0ff',init:'CV'},
	korag:{name:'Korag',rank:'Captain',role:'Commanding Officer',vessel:'IKS Vorn',faction:4,color:'#ff7a66',init:'KK'},
	chen:{name:'Chen',rank:'Lieutenant',role:'Operations Officer',vessel:'USS Meridian',faction:0,color:'#8ce8ff',init:'LC'},
	maris:{name:'Maris',rank:'Lt. Cmdr.',role:'Chief Engineer',vessel:'USS Meridian',faction:0,color:'#ffd07a',init:'MM'},
	kvarn:{name:"K’Varn",rank:'Lord General',role:'House Korath',vessel:'IKS Bloodfang',faction:4,color:'#ff4d42',init:'KV'},
	halstead:{name:'Halstead',rank:'Admiral',role:'Fleet Operations',vessel:'Earth Spacedock',faction:0,color:'#87e3ff',init:'AH'},
	ktesh:{name:"K’Tesh",rank:'Cadet',role:'Klingon Liaison',vessel:'Comms',faction:4,color:'#ff9f6e',init:'KT'},
	rakan:{name:'SS Rakan',rank:'Freighter',role:'Distress Call',vessel:'Bajoran Transport',faction:1,color:'#ffb86c',init:'SR'},
	vell:{name:'Vell',rank:'Dockmaster',role:'Port Authority',vessel:'Bajoran Border Hub',faction:1,color:'#f2b36d',init:'DV'},
	shran:{name:"Tarel zh’Vel",rank:'Captain',role:'Imperial Guard',vessel:'IGV Shran’s Pride',faction:0,color:'#69c9ff',init:'TV'},
	grak:{name:'Grak',rank:'Commander',role:'House Korath Cell',vessel:'IKS Iron Maw',faction:4,color:'#ff5c52',init:'CG'},
	breen:{name:'Sensor Alert',rank:'Warning',role:'Tactical',vessel:'Unknown Harmonics',faction:7,color:'#5ef2ff',init:'!!'}
}

// Sector name overrides for Act 1 narrative clarity on the existing 14-system chart.
export const missionSectorNames={
	0:'Bajoran Border Hub',
	3:'Vega Rim',
	4:'Sol · Earth Spacedock',
	6:'Andorian Frontier Outpost',
	9:'Neutral Trade Corridor',
	12:'Raskor Nebula'
}

// Ship Casting Sheet mapped to exact active IDs in catalog.js.
export const CAST_SHIPS={
	HERO_PROLOGUE:8,    // Akira class (USS Meridian)
	ALLY_VORN:11,       // Klingon D5 cruiser (IKS Vorn)
	BOSS_BLOODFANG:57,  // Negh'Var class (IKS Bloodfang)
	RAIDER_BOP:5,       // Bird of Prey (classic)
	RAIDER_BOP_ENT:6,   // Bird of Prey (Enterprise)
	STARTER:28,         // Oberth class
	ARKONIAN:62,        // Arkonian military vessel
	BAJORAN_FREIGHT:14, // Bajoran freighter (SS Rakan)
	RAIDER_CUTOUT:52,   // Kazon raider (fallback for Bajoran raider)
	D5_TANKER:42,       // Klingon D5 tanker
	KLINGON_FREIGHT:43, // Klingon freighter (rigged bomb carrier)
	ANDORIAN:10,        // Kumari (IGV Shran's Pride)
	BOSS_GRAK:11,       // D5 cruiser (IKS Iron Maw)
	VULCAN:13           // D'Kyr
}
