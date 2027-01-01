// Prologue: The Academy Exchange & Act 1: The Sleeper Trail
// Clean replacement of the legacy campaign. Sector indices map to galaxy.js.
// 0: Bajor (Border Hub), 3: Betazed (Vega Rim), 4: Sol (Earth Spacedock),
// 6: Andoria (Frontier Outpost), 9: Trill (Neutral Trade Corridor), 12: Khitomer (Raskor Nebula).

export const acts=['Prologue · The Academy Exchange','Act 1 · The Sleeper Trail']

export const scripts={
	beat1:[
		['vance','Hold station at four hundred meters, Helm. Drop shields and signal the Vorn we’re clear for transport.','Beat 1 · Station-Keeping'],
		['korag','Shields lowered, Captain Vance. Look after these two, eh? First Klingon cadets from our sector heading to Starfleet Academy in six years. Don’t let them grow soft on Earth rations.','IKS Vorn · Viewscreen'],
		['vance','No promises, Korag. Commander—you’re overseeing the exchange. Energize when ready.'],
		['chen','First cadet locked in… Cadet K’Tesh is aboard, Transporter Room Two. Cycling back for the second recruit now—'],
		['chen','Wait—Captain! Massive antimatter containment spike inside the Vorn’s engineering hull! Their warp core safeties just went completely offline!','Alert',true],
		['korag','What is the meaning of—Engineering, report! Who is in main—','Static',true]
	],
	beat2:[
		['maris','Direct shockwave impact! No shields—deck one took a plasma surge! Main power is down to twenty percent!','Red Alert · Hull 45%',true],
		['chen','Captain Vance is down! Medical to the bridge—he’s gone! Commander… you have the conn!','Bridge Hit',true]
	],
	beat3:[
		['chen','Klingon signatures decloaking through the debris! One heavy dreadnought, two escorts—weapons hot!','Contacts Decloaking',true],
		['kvarn','Look closely at the wreckage of your “peace,” Starfleet. The High Council grows fat on Federation handshakes while the Empire rots—turning warriors into Starfleet pets. No more. My House sits on every deck, in every fleet, waiting for my signal. The Khitomer Accords die today. I will tear the crown from Qo’noS… and then I will burn the Federation to ash.','Forced Broadcast · IKS Bloodfang',true],
		['maris','Commander, forget him—we’re dead in the water if we don’t move! Thrusters and emergency shields are back online. I’m routing what little juice we have to your helm!']
	],
	beat4a:[
		['maris','Raise shields (R) and dump power to Engines (6) or Shields (4)! Stay out of that dreadnought’s forward disruptor arc while I get phasers back online!','Evade & Route Power',true]
	],
	beat4b:[
		['chen','Primary phaser arrays are back! The Birds-of-Prey are closing on our nacelles—cycle targets (Tab) and clear those escorts (Space)!','Phasers Online',true]
	],
	beat4c:[
		['maris','Ventral torpedo pod is hot! Shift power to Weapons (5) and hammer that bastard’s forward shields (Q)!','Torpedo Pod Online',true]
	],
	beat4d:[
		['chen','Long-range sensors picking up three Starfleet warp signatures—the border patrol heard our distress beacon! ETA ninety seconds!'],
		['kvarn','Hmph. Teeth in a dead ship. Well fought, First Officer. Remember the name House Korath—next time, I won’t leave scraps.','IKS Bloodfang · Retreating'],
		['maris','He’s gone… warp core’s barely holding together, Commander. Set course for Sol—we need Spacedock.']
	],
	beat5:[
		['halstead','We held the memorial for Captain Vance and the twenty-one crew we lost an hour ago. You brought the Meridian home when she had no business surviving. Effective immediately, you’re promoted to Captain.','Earth Spacedock · Debriefing'],
		['halstead','Now here’s the ugly truth. Forensics confirmed a House Korath sleeper engineer pulled the Vorn’s safeties. We briefed the Klingon High Council—and they’re paralyzed by paranoia. Nobody trusts their own First Officer. If I send heavy cruisers across the border hunting K’Varn, the Council will panic and declare war on us themselves.'],
		['halstead','The Meridian is locked in Spacedock for six months of frame rebuilds. What I can give you is an off-the-books mandate—and Bay Four. She’s an aging Oberth-class. Small, quiet, and beneath the High Council’s notice. Follow the sleeper trail, break House Korath’s cells across the frontier, and earn the REP for heavier hulls. You’re also cleared to spend Gold-Pressed Latinum in neutral space.'],
		['ktesh','With respect, Admiral—requesting assignment to the Captain’s ship. My fellow cadet died on the Vorn because of House Korath’s dishonor. I know their house ciphers, their staging customs, and their smuggling routes. If we are hunting traitors… you need a Klingon on comms.'],
		['halstead','Granted. Good hunting, Captain. Don’t let Vance’s death go unanswered.']
	],
	m11_intro:[
		['ktesh','Captain, I ran a deep forensic sweep on the Vorn’s last telemetry. Milliseconds before the core blew, someone transmitted a compressed burst on an old Klingon courier band—bounced through a civilian Bajoran relay two jumps out. Check the Star Map (M) and follow it.','Mission 1.1 · Ghost Signal']
	],
	m11_distress:[
		['rakan','Mayday! Any Federation vessel—Arkonian raiders jumped us right off the relay buoy! They’re not after cargo, they’re firing straight at our comms array!','Distress Call',true],
		['ktesh','They’re trying to scrub the relay logs before we can read them. Intercept those Arkonians!']
	],
	m11_vell:{
		who:'vell',title:'Dockmaster Vell · Relay Logs',
		text:'Appreciate the rescue, Starfleet, truly. But if you want private relay logs? That brings ugly attention down on my port. Either slip me 250 latinum to cover my “security expenses,” or file a request with Bajoran customs and wait six weeks.'
	},
	m11_vell_bribe:[
		['vell','Pleasure doing business with a practical Captain. Logs transmitted—and consider yourself a friend of the dock. Ten percent off local latinum services from now on.']
	],
	m11_vell_rank:[
		['vell','Fine, fine—take your logs! Just don’t expect me to warn you about who else is watching this buoy!'],
		['ktesh','Ambush! More raiders dropping out of warp right off the dock ring!','Ambush!',true]
	],
	m12_intro:[
		['ktesh','The relay logs point here—a dead-drop beacon tucked inside the Vega Rim debris field. House Korath uses non-Klingon cutouts to move sleeper credentials so Starfleet scanners never flag a Klingon warp signature.','Mission 1.2 · Dead Drop']
	],
	m12_pod:{
		who:'ktesh',title:'Booby-Trapped Courier Pod',
		text:'Sensor sweep detects a plasma relay wired directly to the courier pod’s databank. How do you want to pull the manifest?'
	},
	m12_ambush:[
		['ktesh','Cloaking distortion—bearing zero-four-zero! A Korath Bird-of-Prey! Watch your rear arc, Captain—if they get behind us, shift power to Engines (6) and break their lock!','Cloaked Ambush!',true]
	],
	m12_done:[
		['ktesh','Got the manifest! This isn’t just sleeper credentials—it’s a fuel ledger. Klingon D5 Tankers are hauling “agricultural plasma” through the Neutral Trade Corridor right now. Nobody puts a Bird-of-Prey escort on farm fuel.']
	],
	m13_intro:[
		['ktesh','There’s the convoy—two D5 Tankers running under false merchant transponders. If we destroy both, we pull fragments from the black boxes. Or cripple a tanker below 30% hull without blowing it up, fly close, and press E to beam over and grab their sleeper roster intact.','Mission 1.3 · Blood & Dilithium']
	],
	m13_done:[
		['ktesh','Captain—bad news. Look at the destination code on those fuel cells. It’s not going to a Klingon fleet. A sleeper cell is already inside the Andorian Frontier Outpost… and they just armed a warp-core detonator identical to the one that killed the Vorn.','Urgent',true]
	],
	m14_intro:[
		['shran','Starfleet! Good timing—these Korath dogs jumped our patrol out of nowhere! Help us pin down that D5!','Active Firefight',true],
		['ktesh','Wait—ignore the D5! Look at Contacts (C)—that Klingon Freighter isn’t fighting! Its cargo hold is glowing with an overloaded antimatter signature! Stop it before it reaches the station!','Bomb Run!',true]
	],
	m14_done:[
		['shran','You just saved four hundred lives, Captain. The Imperial Guard won’t forget it—and we pulled a clean warp-trail off that D5 before it blew. They jumped straight out of the Raskor Nebula. Whoever’s running this frontier cell is hiding right in there.']
	],
	m15_intro:[
		['grak','So—the little Starfleet gnat who spoiled my fuel run and ruined my fire-ship. Lord General K’Varn told us to watch for the Meridian’s surviving First Officer. I expected a real warship… not a science shuttle!','IKS Iron Maw · Boss',true],
		['ktesh','Grak is one of K’Varn’s inner recruiters! Stay sharp—his D5 is running faster cloak cycles than standard spec.']
	],
	m15_phase2:[
		['grak','Hah! Taste the new gifts of House Korath! Your precious Federation shields mean nothing!','Energy Dampener Pulse!',true],
		['ktesh','Captain—that wasn’t a Klingon disruptor! That energy-dampening signature matches Breen or unknown off-quadrant harmonics! How did Korath get hold of that?!','Unknown Tech!',true]
	],
	m15_done:[
		['ktesh','Grak’s cell is finished, Captain. And we’ve got an intact piece of whatever fired that shield-draining pulse.'],
		['halstead','Outstanding work, Captain. You’ve broken House Korath’s grip on the border—and earned full Tier-2 Command Clearance. Starfleet yards now have Intrepid and Constitution-refit hulls cleared for your REP.','Priority Subspace · Act 1 Complete'],
		['halstead','Bring that dampener shard to our Daystrom tech team when you’re ready—and check your frontier comms. With the border stabilizing, independent captains are already asking for your help. If House Korath is cutting deals with the Breen… Act One was just the warm-up.']
	]
}

export const missionDefs=[
	{id:'prologue',type:'campaign',sector:12,title:'Prologue · The Academy Exchange',brief:'Survive the House Korath ambush at the Khitomer Border Buoy and bring USS Meridian home to Sol.'},
	{id:'m1_1',type:'campaign',sector:0,title:'1.1 · Ghost Signal',brief:'Warp to Bajoran Border Hub (Bajor), repel the Arkonian raiders, and recover the relay logs from Dockmaster Vell.'},
	{id:'m1_2',type:'campaign',sector:3,title:'1.2 · Dead Drop at Vega Rim',brief:'Warp to Vega Rim (Betazed), board the booby-trapped courier pod [E], and survive the cloaked ambush.'},
	{id:'m1_3',type:'campaign',sector:9,title:'1.3 · Blood & Dilithium',brief:'Intercept the D5 Tankers in the Neutral Trade Corridor (Trill). Disable one below 30% hull & board [E] for the full dossier, or destroy both.'},
	{id:'m1_4',type:'campaign',sector:6,title:'1.4 · Silent Running',brief:'Warp to Andorian Frontier Outpost (Andoria) and stop the rigged Klingon Freighter before it hits the station!'},
	{id:'m1_5',type:'campaign',sector:12,title:'1.5 · The Viper’s Nest',brief:'Enter the Raskor Nebula (Khitomer), defeat Commander Grak’s IKS Iron Maw, and recover the unknown dampener shard.'}
]

// Kept empty/minimal so legacy imports never break while the old campaign is gutted.
export const calls=[]
export const landingReports={}
export const episodes=[]
export const anomaly=()=>null
