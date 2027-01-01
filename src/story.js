// Bridge officers, local contacts and procedural dispatches.
export const cast={
	tvei:{name:"T’Vei",rank:'Commander',role:'Science Officer',vessel:'USS Meridian',faction:0,color:'#87e3ff'},
	okafor:{name:'Hana Okafor',rank:'Doctor',role:'Chief Medical Officer',vessel:'USS Meridian',faction:0,color:'#7ef5c5'},
	keel:{name:'Tomas Keel',rank:'Lieutenant',role:'Chief Engineer',vessel:'USS Meridian',faction:0,color:'#ffd480'},
	shah:{name:'Mira Shah',rank:'Lieutenant',role:'Tactical Officer',vessel:'USS Meridian',faction:0,color:'#ff9f87'},
	neris:{name:'Neris Thal',rank:'Colonel',role:'Station Operations',vessel:'Deep Space 9',faction:1,color:'#ffb86c'},
	solace:{name:'Rin Vos',rank:'Captain',role:'Medical Relief',vessel:'USS Solace',faction:0,color:'#7be3ff'},
	dax:{name:'Jalen Roe',rank:'Ambassador',role:'Symbiosis Commission',vessel:'Mak’ala Station',faction:0,color:'#93d8ff'},
	tarel:{name:"Tarel zh’Vel",rank:'Captain',role:'Imperial Guard',vessel:'IGV Kumari',faction:0,color:'#69c9ff'},
	sella:{name:'Sella Mir',rank:'Subcommander',role:'Senate Liaison',vessel:'IRW Khazara',faction:5,color:'#63f2a8'},
	korath:{name:'Korath',rank:'General',role:'House of Klothos',vessel:'IKS Klothos',faction:4,color:'#ff6e63'},
	orin:{name:'Orin Vale',rank:'DaiMon',role:'Trade Magistrate',vessel:'Exchange 39',faction:3,color:'#c9ff88'},
	vetar:{name:'Vetar',rank:'Gul',role:'Border Command',vessel:'CDS Vetar',faction:2,color:'#e0a96d'},
	mira:{name:'Mira Tor',rank:'Captain',role:'Civilian Convoy',vessel:'Kestrel',faction:1,color:'#ffcc74'},
	hollis:{name:'Vance Hollis',rank:'Admiral',role:'Fleet Operations',vessel:'Earth Spacedock',faction:0,color:'#8ae7ff'},
	garrison:{name:'Ramat',rank:'First',role:'Patrol',vessel:'Dominion Vanguard',faction:7,color:'#c57bff'},
	borg:{name:'Unimatrix 074',rank:'Collective',role:'Subspace Carrier',vessel:'Borg Cube',faction:6,color:'#58ff76'},
	dominion:{name:'First Omet',rank:'First',role:'Alpha Garrison',vessel:'Dominion Dreadnought',faction:7,color:'#c57bff'}
}

export const contractTemplates=[
	[
		['Medical run · Vaccine airlift','Deliver fever vaccines to {port} before quarantine seals.'],
		['Medical run · Conduit relief','Rush spare plasma regulators to {port} medical crews.'],
		['Medical run · Diplomatic courier','Carry sealed Starfleet medical dispatches to {port}.'],
		['Medical run · Symbiont stasis','Transport cryogenic stasis vials safely to {port}.']
	],
	[
		['Subspace Cartography','Map chroniton ripples from {sat} with an away team.'],
		['Ionosphere Decay Scan','Inspect upper-atmosphere sensor drift above {sat}.'],
		['Archaeology Verification','Authenticate an orbital beacon signal on {sat}.'],
		['Bio-Signature Sweep','Check {sat} for dormant pre-warp relay hardware.']
	],
	[
		['Blockade Relief Patrol','Break the raider siege threatening {sys}.'],
		['Starbase Defense Order','Clear hostile interceptors from {sys} approach lanes.'],
		['Sector Interdiction','Neutralize commerce raiders preying on {sys}.']
	],
	[
		['Distress Beacon Rescue','Recover survivors drifting in an escape pod near {sys}.'],
		['Runabout Black-Box Recovery','Tractor the ejected pod from a downed scout in {sys}.'],
		['Lost Colony Shuttle','Bring the stranded crew pod aboard at {sys}.']
	]
]

