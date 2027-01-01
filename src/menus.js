import {mobile} from './touch.js'
import {clipStatus,muted,availableClips} from './sound.js'
import {clipLabel} from './sound-files.js'
import {campaign,objective,missionTarget,guidance} from './operations.js'
import {payout,assignmentAt,canCommand,clearance,shipPrice,nextCommand,stock,federation,balance,upgradeAt} from './progression.js'
import {classes,METRES,yard} from './catalog.js'
import {defaultShipStats} from './combat-stats.js'
import {listSlots} from './saves.js'
import {systems,offer,rank,factions} from './galaxy.js'
import {cast,missionSectorNames} from './story.js'
import {acts,missionDefs} from './episodes.js'
import {dist,special} from './simulation.js'
export const range=d=>d*METRES>=1000?(d*METRES/1000).toFixed(2)+' KM':Math.round(d*METRES)+' M'
const b=(id,title,primary=false,disabled=false)=>`<button data-action="${id}" class="${primary?'primary':''}" ${disabled?'disabled':''}>${title}</button>`
const close='<button aria-label="Close" class="close" data-action="close"><svg><use href="#close"/></svg></button>'
const row=(name,value='',buttons='')=>`<div class="row"><span>${name}</span><b>${value}</b>${buttons}</div>`
const heading=(sub,title)=>`<small>${sub}</small><h2>${title}</h2>`
const sub=title=>'<h3>'+title+'</h3>'
const para=message=>'<p>'+message+'</p>'
const actions=(...items)=>'<div class="actions">'+items.join('')+'</div>'
const frame=(content,style='')=>'<section class="panel '+style+'">'+close+content+'</section>'
const colors=['#60cfff','#ffa35c','#d6ac76','#c5ff96','#ff6363','#58f2ab']
const perks=['Envoy · Truces require 150 less REP','Engineer · +20 shields','Medic · Prevent away injuries']
function threat(s,i){
	const id=special[i]
	if(!id||s.attacks[i]==null)return ''
	const raiders=s.fleet[i]?.filter(t=>t.raider)||[]
	return !raiders.length||raiders.some(t=>t.type===id)?classes[id][0]:''
}
function chart(s,dest){
	const sys=systems[dest],selected=dest===s.sector
	const routes=[[0,1],[0,2],[0,3],[1,13],[13,9],[9,4],[4,3],[4,6],[4,5],[4,7],[5,8],[8,6],[12,10],[12,8],[11,8],[5,12]]
	const line=([i,j])=>'<path d="M'+systems[i].x+' '+systems[i].y+' L'+systems[j].x+' '+systems[j].y+'"/>'
	const focus=objective(s),charted=focus?.sector,job=s.job?.id
	const status=i=>s.fallen.includes(i)?'Occupied':s.attacks[i]!=null?'Under attack · '+Math.ceil(s.attacks[i])+'%':systems[i].port?'Open port':'No station'
	const stars=systems.map((sys,i)=>{
		const flags=[s.attacks[i]!=null?'danger':'',i===dest?'active':'',i===s.sector?'here':''].join(' ')
		const label=i===charted&&missionSectorNames[i]?missionSectorNames[i]+' ('+sys.name+')':sys.name
		return `<button data-action="sector-${i}" aria-label="${label} · ${status(i)}" class="${flags}" style="left:${sys.x}%;top:${sys.y}%;--s:${colors[sys.faction]}"><i class="star"></i><span>${i===charted?'<em class="gold">◆</em> ':i===job?'<em>◆</em> ':''}${label}</span></button>`
	}).join('')
	const tracks='<svg viewBox="0 0 100 100" preserveAspectRatio="none"><g>'+routes.map(line).join('')+'</g><g class="route">'+line([s.sector,dest])+'</g></svg>'
	return frame(heading('Navigation   /   '+s.visited.length+' of '+systems.length+' visited','Stellar cartography')+
		(mobile()?'<select aria-label="Warp destination" class="chart-select">'+systems.map((a,i)=>'<option value="'+i+'" '+(i===dest?'selected':'')+'>'+a.name+' · '+status(i)+(i===s.sector?' · Here':'')+'</option>').join('')+'</select>':'')+
		'<div class="chart"><div class="quadrants">Alpha <span>Beta</span></div>'+tracks+stars+'</div>'+
		'<div class="legend"><b>◎ Current</b><strong>◉ Under attack</strong><em>◆ Mission</em><span>Day '+(s.turn+1)+'</span></div>'+
		sub(sys.name+' · '+sys.region+' · '+status(dest))+(threat(s,dest)?'<p class="red">Contact / '+threat(s,dest)+'</p>':'')+para(sys.desc)+
		para('<b>Planet:</b> '+sys.planet+' · <b>Moon:</b> '+sys.satellite+' · <b>Station:</b> '+(sys.port||'None')+' · Standing '+s.rep[sys.faction])+
		(dest===charted?'<p class="gold">'+(focus?.title||'')+'</p>':'')+
		(dest===job?'<p class="gold">'+s.job.desc+'</p>':'')+
		actions(b('warp',selected?'Current system':'Engage warp',true,selected),b('log','Missions'),b('close','Cancel')),'wide')
}
function command(game){
	const s=game.save,p=game.player,st=game.shipStats,alloc=game.powerAlloc
	const weapons=[
		st.phasers.on?st.phasers.name+' (Mk '+(s.power+1)+')':null,
		st.torpedoes.on&&game.maxAmmo?st.torpedoes.name+' · '+p.ammo+'/'+game.maxAmmo:null,
		st.disruptors.on?st.disruptors.name:null
	].filter(Boolean).join(' · ')||'Unarmed'
	return frame(heading(classes[s.ship][0]+' class  /  '+s.reputation+' REP · '+s.latinum+' latinum','USS Meridian')+
		row(rank(s)+' · '+(s.reputation>=15000?'Highest rank':(3000-s.reputation%3000)+' REP to promotion'),s.crew+' / 12 officers')+
		row('Shields · Hull',(game.shields?Math.ceil(p.shield)+' / '+game.maxShields:'Down')+' · '+Math.ceil(p.hp)+'%',b('shield',game.shields?'Lower shields':'Raise shields'))+
		row('Power core · '+st.powerBars+' bars','SHD '+(game.shields?alloc.s:'OFF')+' · WPN '+alloc.w+' · ENG '+alloc.e)+
		row('Weapons',weapons)+
		row('Cargo · '+(s.parts+s.ore)+' / '+game.capacity,s.ore+' dilithium · '+s.parts+' coils')+
		sub('Specialties · '+s.merit+' points')+perks.map((label,i)=>row(label,'',b('perk-'+i,s.perks.includes(i)?'Active':'Learn',false,!s.merit||s.perks.includes(i)))).join('')+
		sub('Standing')+'<div class="reps">'+factions.map((n,i)=>row(n,s.rep[i])).join('')+'</div>'+
		actions(b('log','Log'),b('chart','Map'),b('close','Resume',true)))
}
function commQuote(who,text){
	const c=cast[who]
	if(!c||!text)return ''
	return '<div class="comm-quote" style="--comm-color:'+c.color+'"><small>'+c.rank+' '+c.name+' · '+c.vessel+'</small><p>“'+text+'”</p></div>'
}
const tactics={
 siege:'Lock a raider. Close to weapons range and fire, or hail a damaged ship to take its surrender.',
 escort:'Hail within 1.25 km to fly in formation. The escort waits if you fall more than 2.5 km behind.',
 defend:'Approach to begin. Fly within 600 m of an attacker to draw its fire.',
 rescue:'The timer starts 2.3 km from the site. Fly within 875 m of each pod to tractor it aboard. You can leave the attackers behind.',
 hunt:'Approach the moving distortion. Pulse within 1.2 km, then fire before the ship recloaks. Damage persists between locks.',
 mines:'Lock a mine and fire from beyond 450 m. The red ring marks the blast radius. Keep your shields up.',
 scan:'Approach within 500 m. Tap Scan or press L. Your shields drop for the three-second reading and return to their prior setting.',
 strike:'Approach the intercept point. Crewed ships can surrender below 42% hull.',
 away:'Approach the marked world, then select Away team. You need three healthy officers.'
}
const missionTabs=(section)=>'<div class="mission-tabs">'+[
 ['campaign','Campaign'],['jobs','Dispatches'],['record','Record']
].map(([key,label])=>'<button data-action="'+key+'" aria-current="'+(key===section?'page':'false')+'">'+label+'</button>').join('')+'</div>'
const sheet=(section,content)=>frame(missionTabs(section)+content,'orders-sheet')
function campaignBoard(game){
	const s=game.save,a=campaign(s),stage=a.stage
	const stageIdx=stage.startsWith('p_')?0:['m1_1','m1_2','m1_3','m1_4','m1_5'].indexOf(stage)+1
	const doneAll=stage==='done'
	const active=objective(s)
	const cards=missionDefs.map((m,i)=>{
		const done=doneAll||i<stageIdx
		const now=!doneAll&&i===stageIdx
		const secName=missionSectorNames[m.sector]||systems[m.sector]?.name||''
		return '<div class="ep-card'+(now?' now':done?' done':' locked')+'" style="--ep-color:'+(now?'#ffcc74':done?'#6ef2b4':'#5b7c96')+'">'+
			'<div class="ep-head"><div><small>'+secName+' · '+m.type+'</small><h4>'+m.title+'</h4></div>'+
			'<div class="ep-right"><span class="ep-badge '+(done?'done':now?'now':'')+'">'+(done?'Complete':now?'Active':'Locked')+'</span></div></div>'+
			'<p>'+m.brief+'</p></div>'
	}).join('')
	const head=doneAll
		? heading('Act 1 Complete','The Sleeper Trail')+para('You broke House Korath’s frontier cell and recovered the Unknown Dampener Shard. Tier-2 ships are unlocked — Act 2 coming soon.')
		: heading(stage.startsWith('p_')?acts[0]:acts[1],active?.title||'Mission Log')+
			'<div class="current-order"><small>'+(missionSectorNames[active?.sector]||'Sector')+' · Active Objective</small><h3>'+(active?.title||'')+'</h3><div class="flight-state">'+guidance(game)+'</div>'+
			actions(active?.sector!==s.sector?b('sector-'+active.sector,'Plot course [M]',true):b('locate','Track objective [L]',true),b('close','Resume flight'))+'</div>'
	return sheet('campaign',head+sub('Campaign Missions')+'<div class="ep-grid">'+cards+'</div>')
}
function sideBoard(game){
	return campaignBoard(game)
}
function record(game){
	const s=game.save,a=campaign(s),f=a.flags||{}
	const flagList=[
		['Meridian Refit',f.meridian_refit?'USS Meridian under refit · Bay 4 Oberth assigned':'Pending'],
		['Dockmaster Vell',f.act1_bribed_vell?'Bribed (10% GPL discount at Bajor)':a.stage==='m1_1'||a.stage.startsWith('p_')?'Pending':'Pulled Starfleet Rank'],
		['D5 Tanker Dossier',f.act1_captured_tanker?'Captured Intact (+30% margin in 1.4)':a.stage==='m1_3'||a.stage==='m1_2'||a.stage==='m1_1'||a.stage.startsWith('p_')?'Pending':'Destroyed / Black Box'],
		['Andorian Goodwill',f.andorian_goodwill?'Imperial Guard Ally':'Pending'],
		['The Crucible Hook',f.crucible_open?'Unlocked':'Pending'],
		['Act 1 Status',f.act1_complete?'Complete · Tier-2 Clearance':'In Progress']
	]
	return sheet('record',heading('Service Record','House Korath Investigation')+
		sub('Campaign Decisions')+flagList.map(([k,v])=>row(k,v)).join('')+
		'<details class="flight-help"><summary>Ship’s log</summary>'+
		s.log.map(e=>row(e.message,'Day '+(e.turn+1))).join('')+'</details>')
}
function board(game){
	const s=game.save
	const open=s.job
		? '<div class="story-card"><small>Active assignment · '+payout(s.job.reward)+'</small><h3>'+s.job.name+'</h3>'+para(s.job.desc)+actions(b('sector-'+s.job.id,'Plot course · '+systems[s.job.id].name,true),b('abandon','Abandon mission'))+'</div>'
		: '<div class="ep-grid">'+[0,1,2,3].map(i=>{
			const job=offer(s,i),locked=s.reputation<assignmentAt[i]
			const tags=['Logistics','Science','Tactical','Search & Rescue']
			return '<div class="ep-card'+(locked?' locked':'')+'" style="--ep-color:'+colors[systems[job.id].faction]+'">'+
				'<div class="ep-head"><div><small>'+tags[i]+' · '+systems[job.id].name+'</small><h4>'+job.name+'</h4></div><div class="ep-right"><b>'+payout(job.reward)+'</b></div></div>'+
				'<p>'+job.desc+'</p>'+
				'<div class="ep-foot"><span class="ep-bonus">'+systems[job.id].region+'</span>'+b('job-'+i,locked?assignmentAt[i]+' REP':'Accept',!locked,locked)+'</div></div>'
		}).join('')+'</div>'
	return sheet('jobs',heading(s.reputation+' REP · Fleet operations','Dispatches')+open+
		sub('Systems under attack')+(Object.entries(s.attacks).map(([i,hp])=>row(systems[i].name+(threat(s,i)?'<br><small class="red">'+threat(s,i)+'</small>':''),Math.ceil(hp)+'%',b('sector-'+i,'Plot'))).join('')||para('All systems clear.')))
}
function logBook(game){
	return campaignBoard(game)
}
function dock(game){
	const s=game.save,p=game.player,next=nextCommand(s)
	const slots=Array.from({length:game.capacity},(_,i)=>i<s.ore?'<div class="ore">◆</div>':i<s.ore+s.parts?'<div>◈</div>':'<div></div>').join('')
	const torpLabel=game.maxAmmo&&game.shipStats.torpedoes.on?game.shipStats.torpedoes.name:'Torpedoes'
	const torpStatus=game.maxAmmo&&game.shipStats.torpedoes.on?p.ammo+' / '+game.maxAmmo+' · Restocked':'No torpedo bay'
	return '<div class="bays"><section class="panel">'+heading('Docked   /   '+s.reputation+' REP · '+s.latinum+' latinum',game.system.port)+
		sub('Station stores')+row(torpLabel,torpStatus)+
		row('Plasma coils · '+s.parts,s.parts?'+'+payout(s.parts*game.coilReward):payout(game.coilReward)+' each',b('donate','Donate',false,!s.parts))+
		(s.ore?row('Dilithium',s.ore,b('returnOre','Return to stores')):'')+
		sub('Cargo hold · '+(s.parts+s.ore)+' / '+game.capacity)+'<div class="slots">'+slots+'</div>'+actions(b('campaign','Campaign'),b('jobs','Mission board'),b('close','Undock',true))+'</section><section class="panel">'+heading('Fleet services','USS Meridian')+
		row('Hull, shields & crew','',b('repair','Refit',false,p.hp===100&&p.shield===game.maxShields&&s.crew===12))+
		['power','grid','drive'].map((k,i)=>{
			const need=upgradeAt[k][s[k]]
			return row(['Phasers','Shields','Engines + hold'][i],'Mk '+(s[k]+1),b(k,!need?'Max':s.reputation<need?need+' REP':'Upgrade',false,!need||s.reputation<need))
		}).join('')+
		sub('Change command')+row(classes[s.ship][0],s.owned.length+' owned',b('yard','Shipyard',true))+
		para(next==null?'No further local REP requirements.':'Next command · '+classes[next][0]+' at '+clearance[next]+' REP')+'</section></div>'
}
export function yardDetails(s,id){
	if(!stock(s).includes(id))return ''
	const [name,,length]=classes[id]
	const st=defaultShipStats(id),cur=defaultShipStats(s.ship)
	const refitLock=id===8&&s.act1?.flags?.meridian_refit&&!s.act1?.flags?.meridian_unlocked
	const required=shipPrice(s,id),available=canCommand(s,id),active=s.ship===id
	const buy=!federation(id)&&!s.owned.includes(id),unit=buy?' latinum':' REP'
	const label=active?'In command':refitLock?'Under Refit (Act 4)':!available?required+unit+' required':buy?'Buy · '+required+unit:'Take command'
	const stat=(title,value,curVal,suffix='')=>{
		const delta=Math.round(value-curVal)
		return '<div><small>'+title+'</small><strong>'+Math.round(value)+suffix+
			(delta?'<em class="'+(delta>0?'gain':'loss')+'">'+(delta>0?'+':'')+delta+'</em>':'')+'</strong></div>'
	}
	const loadout=[
		st.phasers.on?st.phasers.name:null,
		st.torpedoes.on&&st.torpedoCapacity?st.torpedoes.name+' ('+st.torpedoCapacity+')':null,
		st.disruptors.on?st.disruptors.name:null
	].filter(Boolean).join(' · ')||'Unarmed'
	const hint=refitLock?'USS Meridian — Under Refit; Unlocks in Act 4':!available?(required-balance(s,id))+unit+' short':active?'Current ship':buy?'One-time purchase':'Compared with '+classes[s.ship][0]
	return '<div class="yard-title"><h2>'+name+'</h2><span>'+Math.round(length*METRES)+' m</span></div>'+
		'<div class="viewer"><div id="model-bay"></div><span id="model-status" role="status">Loading hull…</span>'+
		'<div class="view-tools"><small>Drag to rotate</small>'+b('spin','Pause rotation')+'</div></div>'+
		'<div class="comparison yard-stats">'+stat('Power',st.powerBars,cur.powerBars,' bars')+stat('Speed',st.speed,cur.speed,' u/s')+stat('Hull',st.hull,cur.hull)+stat('Shields',st.shield,cur.shield)+'</div>'+
		'<div class="yard-loadout"><small>Weapons</small><span>'+loadout+'</span></div>'+
		'<div class="transfer"><span>'+hint+'</span>'+
		b('fly-'+id,label,true,true)+'</div>'
}
function shipyard(s){
	const local=stock(s).sort((a,b)=>Number(federation(b))-Number(federation(a))||clearance[a]-clearance[b])
	const listHtml=local.map(id=>{
		const status=s.ship===id?'Active':s.owned.includes(id)?'Owned':federation(id)?canCommand(s,id)?'Qualified':clearance[id]+' REP':clearance[id]+' latinum'
		return '<button data-action="preview-'+id+'" aria-pressed="'+(s.ship===id)+'"><span>'+classes[id][0]+'</span><b>'+status+'</b></button>'
	}).join('')
	return frame('<div class="yard-head"><div>'+heading(systems[s.sector].port||'Fleet services','Shipyard')+'</div><div class="yard-rep"><small>'+s.reputation+' REP</small><strong>'+s.latinum+' latinum</strong></div>'+b('dock','Back to dock')+'</div>'+
		'<div class="yard-body"><div class="catalog"><small>'+local.length+' local & owned</small>'+
		'<div class="yard-list" role="group" aria-label="Available ships">'+listHtml+'</div></div>'+
		'<div id="inspection">'+yardDetails(s,s.ship)+'</div></div>','wide yard')
}
function slotRows(mode,state){
	const slots=listSlots(),active=state.activeSlot??0
	return slots.map(s=>{
		const tag=s.slot===active&&!s.empty?' <em class="slot-tag">Active</em>':''
		const info=s.empty
			?'<b>Slot '+(s.slot+1)+'</b><br><small>Empty slot</small>'
			:'<b>Slot '+(s.slot+1)+'</b>'+tag+' · '+s.ship+'<br><small>'+s.sector+' · Day '+s.day+' · '+s.reputation+' REP · '+s.rank+'</small>'
		let btns=''
		if(mode==='title'){
			if(s.empty){
				btns=b('newslot-'+s.slot,'New Game')
			}else{
				const delLabel=state.confirmDelete===s.slot?'Confirm delete':'Delete'
				const newLabel=state.confirmNew===s.slot?'Overwrite?':'New'
				btns=b('loadslot-'+s.slot,'Load',s.slot===active)+
					b('newslot-'+s.slot,newLabel)+
					b('delslot-'+s.slot,delLabel)
			}
		}else{
			if(s.empty){
				btns=b('saveslot-'+s.slot,'Save here',true)+b('newslot-'+s.slot,'New Game')
			}else{
				const delLabel=state.confirmDelete===s.slot?'Confirm delete':'Delete'
				const newLabel=state.confirmNew===s.slot?'Overwrite?':'New'
				btns=b('saveslot-'+s.slot,s.slot===active?'Save':'Overwrite',s.slot===active)+
					b('loadslot-'+s.slot,'Load')+
					b('newslot-'+s.slot,newLabel)+
					b('delslot-'+s.slot,delLabel)
			}
		}
		return '<div class="row slot-row'+(s.slot===active&&!s.empty?' current-slot':'')+'"><span>'+info+'</span><div class="slot-actions">'+btns+'</div></div>'
	}).join('')
}
function titleMenu(state){
	const slots=listSlots(),active=state.activeSlot??0
	const current=slots.find(s=>!s.empty&&s.slot===active)||slots.find(s=>!s.empty)
	const topActions=current
		? actions(b('continue','Continue · Slot '+(current.slot+1),true),b('newgame','New Game'),b('credits','Credits'))
		: actions(b('newgame','New Game',true),b('credits','Credits'))
	return '<section class="panel title-screen">'+
		'<div class="title-brand"><svg><use href="#orbit"/></svg><div><h1>MERIDIAN</h1><small>The Kestrel Convoy</small></div></div>'+
		(current?para('Active command: <b>'+current.ship+'</b> at <b>'+current.sector+'</b> · Day '+current.day+' · '+current.reputation+' REP'):para('Chart the Alpha and Beta quadrants, defend frontier ports, and free a stranded convoy.'))+
		topActions+
		(state.slotsFull?'<p class="gold">All 3 save slots are full. Choose a slot below to overwrite or delete one first.</p>':'')+
		sub('Save slots')+slotRows('title',state)+
		'</section>'
}
function slotsMenu(state){
	const active=(state.activeSlot??0)+1
	return frame(heading('Flight logs  /  Slot '+active+' active','Save & Load')+
		para('Progress autosaves to your active slot during flight. Use the slots below to keep separate campaigns or branch your journey.')+
		sub('Save slots')+slotRows('slots',state)+
		actions(b('pause','Back to pause'),b('title','Main menu'),b('close','Resume flight',true)))
}
function introMenu(game){
	const m=missionDefs[0]
	return frame(heading('Prologue',m.title)+
		para(m.brief)+
		actions(b('close','Begin watch',true),b('log','Mission log')))
}
export function panels(name,game,dest,state={}){
	const s=game.save,p=game.player,sys=game.system,t=game.target
	if(name==='title')return titleMenu(state).replace('The Kestrel Convoy','The Sleeper Trail')
	if(name==='slots')return slotsMenu(state)
	if(name==='intro')return introMenu(game)
	if(name==='lost')return '<section class="panel">'+heading('Signal lost','Hull breached')+para('Your command, reputation and assignments remain intact.')+actions(b('retry','Return to duty',true))+'</section>'
	if(name==='pause')return frame(heading('Meridian   /   Flight paused','Flight controls')+
		(mobile()?
			row('Steer and thrust','Drag anywhere on left')+
			row('Lock target','Tap ship, Next or Contacts')+row('Zoom','Pinch open space')+
			row('Fire','Hold phasers or torpedoes')+row('Power','Drag up / down on SHD, WPN, ENG')+
			row('Interact','Use the right target panel')+row('Navigate','Tap radar or map, then select a system')+
			para('Tap Shield to toggle protection. Enable Auto-Fire in Settings to automatically fire on locked hostiles.'):
			row('Thrust · Reverse · Turn','W / S · A / D')+row('Brake · Zoom','X · Wheel')+
		row('Select · Contacts · Approach','Tab or click · C · G')+row('Hail or interact · Station · Shields','H or E · F · R')+
		row('Phasers · Photon torpedo','Space · Q or right click')+
		row('Power allocation','4 · 5 · 6 or hold MMB')+
		row('Map · Ship · Missions','M · I · J')+row('Mission action','L'))+
		sub('Rules of engagement')+para(mobile()?'Tapping a ship locks it without firing. Attacking a friendly costs standing. Hail opponents to negotiate or hold a weapon to fire. Use Approach to close distance.':'Click a friendly to select it. Firing on it costs standing. Click a hostile to fire, or hail it for a truce. Select any destination and use Approach to fly there. A gold marker identifies salvage. Shields recharge after six seconds without a hit.')+
		(game.storageError?para('Local saving unavailable. Progress lasts for this session.'):'')+
		actions(b('close','Resume',true),b('settings','Settings'),b('slots','Save / Load'),b('title','Main menu'),b('credits','Credits')))
	if(name==='settings')return frame(heading('Meridian   /   Preferences','Settings')+
		sub('Combat')+
		row('Auto-Fire<br><small>Automatically fires phasers & aligned disruptors at locked hostiles in range</small>',state.autoFire?'ON':'OFF',b('toggle-autofire',state.autoFire?'Disable':'Enable',!state.autoFire))+
		sub('Audio')+actions(b('mute',muted?'Enable audio':'Mute audio'),b('clips','Load sound clips'))+
		'<p id="clip-count">'+clipStatus()+'</p>'+
		para('Select multiple files at once. Original TrekCore filenames are recognized. Imports stay on this device when storage is available.')+
		actions(b('sounds','Preview sounds'),b('resetClips','Reset imported sounds'))+
		sub('Developer')+
		row('Debug & Cheats<br><small>Ship changer, currencies, god mode, teleport and testing tools</small>','',b('debug','Open debug menu'))+
		actions(b('pause','Back to pause'),b('close','Resume flight',true)))
	if(name==='debug'){
		const sorted=yard.slice().sort((a,b)=>{
			const fa=classes[a][1].split('/')[0],fb=classes[b][1].split('/')[0]
			return fa.localeCompare(fb)||classes[a][0].localeCompare(classes[b][0])
		})
		const shipOpts=sorted.map(id=>'<option value="'+id+'" '+(id===s.ship?'selected':'')+'>'+classes[id][1].split('/')[0]+' · '+classes[id][0]+'</option>').join('')
		const secOpts=systems.map((sys,i)=>'<option value="'+i+'" '+(i===s.sector?'selected':'')+'>'+sys.name+' ('+sys.region+')</option>').join('')
		return frame(heading('Developer tools   /   '+classes[s.ship][0],'Debug menu')+
			sub('Ship changer ('+sorted.length+' ships)')+
			'<div class="row"><select id="debugShip" class="debug-sel" aria-label="Choose ship">'+shipOpts+'</select>'+b('debug-ship','Switch ship',true)+'</div>'+
			sub('Instant teleport')+
			'<div class="row"><select id="debugSector" class="debug-sel" aria-label="Choose sector">'+secOpts+'</select>'+b('debug-warp','Teleport',true)+'</div>'+
			sub('Currencies & progression')+
			actions(b('debug-rep-5000','+5,000 REP'),b('debug-rep-50000','+50,000 REP'),b('debug-lat-5000','+5,000 LAT'),b('debug-lat-50000','+50,000 LAT'))+
			actions(b('debug-unlock','Unlock all ships'),b('debug-max','Max upgrades & perks'))+
			sub('Combat cheats')+
			row('God Mode (Invincible)',s.godMode?'ON':'OFF',b('debug-god',s.godMode?'Disable':'Enable',!s.godMode))+
			row('Infinite Torpedoes',s.infAmmo?'ON':'OFF',b('debug-ammo',s.infAmmo?'Disable':'Enable',!s.infAmmo))+
			actions(b('debug-repair','Full repair & restock'),b('debug-kill','Destroy all hostiles'))+
			actions(b('settings','Back to settings'),b('close','Resume flight',true)))
	}
	if(name==='sounds')return frame(heading('Audio / Local files','Sound preview')+
		actions(b('settings','Back'),b('stopSound','Stop'))+
		(muted?para('Enable audio in Settings to listen.'):'')+
		availableClips().map(k=>row(clipLabel(k),'',b('listen-'+k,'Play',false,muted))).join('')+
		actions(b('settings','Back'),b('stopSound','Stop')))
	if(name==='credits')return frame(heading('Meridian','Model credits')+
		'<p>Models by Wholock, Crusty Bread, octave767, ReadyRoomArchives, LoganRolphh and other Sketchfab artists. Individual licenses vary. Seven runtime models use simplified meshes and the drydock uses smaller textures. Scale, lighting and materials are adjusted at runtime.</p><div class="actions"><a href="assets/models/wholock/CREDITS.md" target="_blank">Full model credits and source links</a></div>'+
		(state.fromTitle?actions(b('title','Back to main menu',true)):''))
	if(name==='chart')return chart(s,dest)
	if(name==='ship')return command(game)
	if(name==='log')return logBook(game)
	if(name==='campaign')return campaignBoard(game)
	if(name==='side')return sideBoard(game)
	if(name==='record')return record(game)
	if(name==='jobs')return board(game)
	if(name==='dock')return dock(game)
	if(name==='yard')return shipyard(s)
	if(name==='contacts')return frame(heading(sys.name+'   /   Sensors','Local contacts')+
		game.contacts.map((a,i)=>row('<span class="'+(a.hostile?'red':a.kind?'gold':'')+'">'+a.name+'</span><br><small>'+(a.kind||classes[a.type][0])+'</small>',range(dist(p,a)),
			b('target-'+i,'Lock')+b('head-'+i,'Approach')+(!a.kind?b('comm-'+i,'Hail'):''))).join(''))
	if(name==='request'){
		const e=game.encounter
		return frame(heading('Local request   /   '+sys.name,e[0])+para(e[1])+sub('Orders')+
			row(e[2],'+8 standing · '+payout(30),b('resolve-0','Confirm'))+
			row(e[3],'−5 standing · '+payout(50),b('resolve-1','Confirm'))+actions(b('close','Decide later')))
	}
	if(name==='hail')return frame(heading((t.hostile?'Hostile':'Friendly')+'  /  '+t.name,t.type===15?'Collective':t.type===45?'Telepathic link':t.type===7?'Automated channel':'Captain '+t.captain)+
		'<div class="comms"><span></span>'+para(game.result)+'</div>'+
		(t.type===7||t.type===15?'':actions(b('topic-1','Local intel'),b('topic-2','Assistance'),b('parley',t.hostile?(t.hp/t.max<.42?'Accept surrender':t.operation?'Weaken to 42% hull':s.reputation<game.truceAt?'Truce · '+game.truceAt+' REP':'Negotiate truce'):t.support?'Supporting':'Request support',true,t.hostile?s.reputation<game.truceAt:t.support)))+
		actions(game.encounter?'':'',b('close','End transmission')))
	if(name==='away'){
		const a=game.discovery,old=s.surveys[game.scanKey]
		return frame(heading(t.name+'   /   '+s.crew+' officers',a[0])+
			para(a[1])+sub('Dispatch a landing party')+para(s.crew<3?'Refit at a station to restore your crew.':old?'Previously surveyed. A repeat scan can complete a mission.':'Choose an approach. A direct intervention can injure officers. The medical specialty prevents injuries.')+
			actions(b('away-0',old?'Repeat scan':a[2],true,s.crew<3),old?'':b('away-1',a[3],false,s.crew<3)))
	}
	if(name==='result')return frame(heading(sys.name,'Field report')+para(game.result)+actions(b('close','Return to flight',true),b('log','Log')))
	if(name==='ending')return frame(heading('Campaign complete',s.ending)+para(s.epilogue)+actions(b('record','Ship’s record'),b('close','Continue exploring',true)))
}
