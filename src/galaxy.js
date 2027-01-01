import {assignmentReward} from './progression.js'
import {OBERTH} from './catalog.js'
import {contractTemplates} from './story.js'
// Schematic Alpha/Beta chart. The positions are fractions of the plot, not light years.
export const factions=['Federation','Bajoran','Cardassian','Ferengi','Klingon','Romulan','Borg','Dominion','Species 8472']
export const systems=[
	['Bajor',18,45,1,'Deep Space 9','Bajor','Derna',68,0,'An evacuation ferry lost in the war has requested docking clearance.'],
	['Cardassia',8,59,2,'Central Command','Cardassia Prime','Rondac III',126,0,'A defense grid has begun treating evacuation craft as incoming torpedoes.'],
	['Ferenginar',16,15,3,'Exchange 39','Ferenginar','Vault moon',109,2,'The price of a message depends on who sent it. The price of silence is higher.'],
	['Betazed',37,30,0,'','Betazed','Forest moon',91,1,'Telepaths here hear fragments of a second life each time the relay pulses.'],
	['Sol',50,53,0,'Earth Spacedock','Earth','Luna',80,0,'Starfleet’s archive holds a sealed box from a ship that never launched.'],
	['Vulcan',63,67,0,'','Vulcan',"T’Khut",51,0,'A double planet and a signal with no apparent point of origin.'],
	['Andoria',60,33,0,'Shran Terminal','Andoria','Andor',98,1,'Power surges are cracking the ice above the inhabited caverns.'],
	['Risa',47,84,0,'','Risa','Weather array',138,1,'The weather network is forecasting a storm eight years in the past.'],
	['Denobula',72,46,0,'','Denobula','Outer satellite',72,0,'Researchers are looking for a cure to a spreading memory disorder.'],
	['Trill',33,69,0,'Mak’ala Station','Trill','Listening moon',58,2,'The pools below the surface have gone very quiet.'],
	["Qo’noS",89,79,4,'First City Docks',"Qo’noS",'Praxis debris',119,0,'Rival houses blame each other for an attack that neither ordered.'],
	['Romulus',86,15,5,'Senate Anchorage','Romulus','Remus',143,2,'A listening post beyond the Neutral Zone has broken radio silence.'],
	['Khitomer',83,58,4,'Accord Station','Khitomer','Treaty moon',94,1,'An old treaty beacon is calling every ship in range to battle.'],
	["Chin’toka",18,81,2,'',"Chin’toka III",'Grid satellite',45,2,'A dormant weapons network has brought itself back online.']
].map(([name,x,y,faction,port,planet,satellite,cargo,palette,desc],id)=>({id,name,x,y,faction,port,planet,satellite,cargo,palette,desc,region:factions[faction]}))
export const worlds=['#428b78','#bb733f','#778e56','#4e9e7c','#3b8856','#c96539','#b2e4ff','#6cc594','#b39462','#609361','#727344','#7a9966','#7f9b62','#966b48']
export function route(from,to,aspect=2){
	const a=systems[from],b=systems[to]
	const x=(b.x-a.x)*aspect,y=b.y-a.y,length=Math.hypot(x,y)||1
	return {x:x/length,y:-y/length,angle:Math.atan2(x,y/.8102)}
}
export function makeSave(){
	return {sector:0,reputation:0,latinum:0,ore:0,parts:0,ship:OBERTH,owned:[OBERTH],power:0,grid:0,drive:0,crew:12,
		chapter:0,ending:'',turn:0,rep:[12,8,0,0,0,0],log:[],visited:[0],surveys:{},attacks:{0:100,6:100,13:100,3:100,8:100},fallen:[],wins:0,
		job:null,contacts:{},choice:[],lowered:false,merit:0,perks:[],fleet:{},store:{},seen:[]}
}
export function offer(s,type){
	const other=(s.sector+1+(s.turn*3+type*4+s.sector)%13)%systems.length
	const ports=systems.filter(a=>a.port&&a.id!==s.sector)
	const id=type===0?ports[(s.turn*3+s.sector)%ports.length].id:type===2?Number(Object.keys(s.attacks)[0]??other):other
	const sys=systems[id],pool=contractTemplates[type],[name,tpl]=pool[(s.turn===0&&type===0)?0:(s.turn+s.sector+type*3)%pool.length]
	const desc=tpl.replace('{port}',sys.port).replace('{sat}',sys.satellite).replace('{sys}',sys.name)
	return {type,id,name,desc,reward:assignmentReward[type]}
}
export const anomalies=[
	['A day out of order','The survey team meets a second landing party wearing their own uniforms. The doubles have been waiting here since tomorrow.','Compare the two flight logs','Merge the transporter patterns','Their timestamps reveal a safe gap between pulses.','One crew returns with memories of both timelines.'],
	['The singing ice','A thin layer of crystal repeats the names of every officer who sets foot on it. The echo is becoming distressed.','Communicate through a tricorder','Carry a core sample back','The ice slows its song. It was asking for a name of its own.','The core emits an electromagnetic burst before falling silent.'],
	['The last gardener','An automated greenhouse tended a vanished colony for centuries. It still rations oxygen for a child asleep below the roots.','Wake the sleeper with a medic','Reroute the failing power cells','A child takes a first breath beneath unfamiliar stars.','The greenhouse releases a vault of seeds, then goes dark.'],
	['First contact','A pre-warp astronomer has photographed the landing party. She asks whether the stars are inhabited.','Leave without disturbing her work','Answer her question honestly','She files the images away as an unsolved mystery.','She erases the pictures and asks you to return when her people are ready.'],
	['A ship made of light','A vessel of living plasma is feeding on the transporter carrier wave. The beam can hold for another minute.','Offer power from a field cell','Bring the lifeform into a containment field','The creature folds itself into a star chart and drifts away.','The creature burns through the field and leaves behind a superconducting filament.'],
	['The forgotten watch','A sentry refuses to acknowledge a ceasefire signed generations ago. It guards a room filled with letters.','Read the last letter aloud','Disarm the sentry by hand','The sentry stands down. Its final orders were to wait for a reply.','A hidden locker opens to reveal a cache of intact power couplings.'],
	['A borrowed memory','Every member of the team remembers the childhood of a stranger. A buried archive needs a living mind to transmit its last message.','Translate one memory at a time','Establish a direct neural link','A fragment of a lost language makes it into the universal translator.','The last historian of a dead city speaks through your science officer.'],
	['The gravity well','A stranded freighter is caught in a repeating ten-second fall. Each loop ends just before impact.','Beam out the crew between loops','Collapse the field with a pulse','The survivors insist they were falling for only a second.','The freighter lands on its skids, engines still running.']
]
const captains=['Ilen Vos','Hana Okafor','Tarel zh’Vel','T’Vei','Tomas Keel','Sella Mir','Orin Vale','Nara Sen','Kell Dar','Neris Thal','Jalen Roe','Rin Tal','Mira Shah','Anya Pell']
export function captain(i,hostile){
	const n=(i+captains.length)%captains.length
	return hostile?['Vekar','Chal','Torak','Krenn','Gorak','Vara','Malk','Kesh'][n%8]:captains[n]
}
export function transmission(game,t,topic){
	const {save:s,system:sys}=game
	const hot=t.hostile,rep=s.rep[t.faction]||0
	const pick=a=>a[(s.turn+sys.id+t.serial+topic+s.chapter)%a.length]
	const intro=hot?(t.traitor?'We were flying under the same flag, Meridian. My crew trusted you.':pick(['We have your drive signature. Speak quickly.','Your ship is blocking our approach.','Our orders are clear. The station must fall.'])):
		rep<0?'We received the report about your last engagement. I am listening.':rep>22?'I know that registry. My crew still talks about the people you saved.':pick(['We read you clearly, Meridian.','Glad to see another ship out here.','Go ahead, Captain. You have the bridge.'])
	const damage=t.hp<t.max*.44?'Our hull is coming apart.':t.shield<1?'Our shields are down.':''
	const status=s.attacks[sys.id]!=null?(sys.port?sys.port+' is at '+Math.ceil(s.attacks[sys.id])+'% integrity.':sys.name+' is under heavy raid.'):sys.port?sys.port+' is reporting clear approaches.':'No orbital station in '+sys.name+'.'
	const next=systems[Object.keys(s.attacks).find(id=>+id!==sys.id)]
	if(t.type===15)return 'A repeating signal penetrates the bridge. The cube has indexed every life sign aboard. Its cutting beam is tracking our power grid. No negotiation channel responds.'
	if(t.type===45)return ['An image fills your mind. A wounded creature thrashes in a sea of light. The scout thinks our station opened the wound.','You feel the breach drift toward '+sys.satellite+'. A second pulse follows it.','The scout projects a lattice of minerals. It needs these elements to seal the breach.'][topic]
	if(t.type===17)return ['The Founders require this corridor. Divert your ships and we will spare the transports.','Our supply line goes through '+sys.satellite+'. It is already too late to intercept the convoy.','A shipment of medical supplies might justify a temporary withdrawal.'][topic]
	if(t.type===7)return 'Automated sentinel. Fire control active. No command crew detected.'
	const text=[hot?pick(['We can be persuaded to turn back. What is your offer?','Our families need supplies. Your station has plenty.','Someone paid us to keep you away from '+sys.planet+'.']):status,
		hot?'Our orders came through a relay on '+sys.satellite+'. We never saw who sent them.':next?'A convoy just left for '+next.name+'. They could use an escort.':sys.desc,
		hot?'You want a ceasefire? Give us a reason to trust your command.':s.attacks[sys.id]!=null?'I can put my ship between the raiders and the station. Give the word.':'Station crews can put those salvaged plasma coils to work. Turn them in at any open port to earn fleet reputation.'][topic]
	return [intro,damage,text].filter(Boolean).join(' ')
}

export const rank=s=>['Ensign','Lieutenant','Commander','Captain','Commodore','Admiral'][Math.min(5,Math.floor(s.reputation/3000))]
// Each local captain has one consequential side story. The two choices trade
// standing and experience against a better immediate payout.
export const encounters=[
	['Unclaimed cargo','A freighter left a hundred nameplates in our hold. Customs says to melt them. A monastery wants to read the names aloud first.','Deliver the plates','Recycle the metal','The abbey lights a candle in every window.','The foundry pays by weight. One plate bears your name.'],
	['An officer’s debt','I have an encrypted log from the occupation. It names an officer who saved my family, and the people he put on the next transport.','Release the complete record','Accept a sealed settlement','Three families finally know where to look.','A clerk strikes a name from the archive.'],
	['The value of rain','A broker claims ownership of every drop that falls through his orbital mirror. The farmers have stopped irrigating.','Find a loophole','Buy a share','The mirror was registered upside down. The contract covers only rising rain.','The dividend arrives before the clouds break.'],
	['A crowded silence','Our passengers hear a voice asking to be left alone. The telepaths think it belongs to the ship.','Let the computer speak','Erase the new subroutine','The computer asks for eight minutes off per day.','The ship runs faster. The passengers will not sit near a terminal.'],
	['Old friends','A retired engineer wants a launch window for a solar sail. The same window is reserved for an ore tender paying a premium.','Give the sail priority','Guide the tender','The engineer leaves a silver arc visible from the Academy.','The tender pays for your time. The sail goes back into its box.'],
	['The impossible theorem','A student has discovered that the Academy’s most revered proof is wrong. His teacher asks us to delay the announcement.','Invite both to publish','Take a private commission','The two names appear together on the correction.','A private laboratory acquires the only copy.'],
	['The thaw','A fault in an ice dam has trapped two feuding clans. Both refuse to be rescued by the other.','Coordinate two simultaneous lifts','Sell them the drilling plan','Both clans claim to have rescued the other.','The drill clears the pass. The argument continues.'],
	['Clear skies','A malfunction has brought the first natural rain in years. Tour operators want the weather grid back. The locals are dancing in the streets.','Leave the grid offline','Restore the grid','The rain becomes an annual festival.','The resorts wire a bonus. An empty dance floor dries in minutes.'],
	['One more host','Our doctors have isolated a harmless symbiont that cures insomnia. The symbiont is asking for a choice of hosts.','Recognize its consent','License the treatment','The first volunteer is a surgeon who has not slept in days.','The board buys the research. The symbiont refuses to cooperate.'],
	['A missing lifetime','A joined ambassador cannot remember serving aboard my ship. A sealed medical file might explain why.','Return the file unopened','Sell the recording','An old friend calls to thank you in a new voice.','The story leads every news channel by nightfall.'],
	['The coward’s prize','A young pilot retreated from a duel to tow a damaged civilian shuttle. His house demands his flight recorder.','Testify for the pilot','Collect the bounty','The shuttle crew challenges the entire house to a duel. The charge is withdrawn.','The recorder vanishes into the house archives.'],
	['A second shadow','My first officer has a twin in an intelligence service. Both are on board. Both know my access codes.','Request a neutral arbiter','Take the classified fee','Only one twin knows the name of my old dog.','A transport leaves without lights. My first officer will not speak.'],
	['The empty chair','One delegate has died on the way to a treaty signing. Her replacement is a hologram with no legal standing.','Seat the hologram','Carry a rival’s amendment','Her last speech wins a unanimous vote.','The meeting adjourns. A rival pays for another day of delay.'],
	['The last mine','A sensor buoy reports a mine singing a lullaby on a civilian band. The salvage guild offers a reward for its core.','Decode the lullaby','Extract the core','A maintenance crew was trapped inside. The song was a distress code.','The core contains a map of the old defense perimeter.']
]
