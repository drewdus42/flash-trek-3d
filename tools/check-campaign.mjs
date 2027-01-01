// Scripted helmsman. Use real simulation and save serialization. Inject lethal
// hits for predictable wave clearance. Weapon controls run separately in test.mjs.
import assert from 'node:assert/strict'
import {Simulation,newRun,dist} from '../src/simulation.js'
import {episodes,calls} from '../src/episodes.js'
import {track,advance,objective,options,missionTarget,missionShipIds,pulse,retry,locate,leverage,setup} from '../src/operations.js'
import {panels} from '../src/menus.js'


// A second pass through selected encounters uses only ordinary helm and weapon
// inputs. Start each trial in a fresh sector to isolate the mission from patrols.
let standDowns=0
function trial(chapter,step,ship,seconds){
	const g=new Simulation(newRun()),s=g.save
	if(chapter>0){
		s.chapter=chapter;s.voyage.records[0]={step}
		s.attacks={8:100};s.fleet={};s.ship=ship;s.power=ship===28?0:2;s.grid=ship===28?0:2
		s.powerAlloc=null
		g.enter(objective(s).sector)
		g.enemies=[]
		g.player.shield=g.maxShields;g.player.ammo=g.maxAmmo
		g.allies=g.allies.filter(t=>t.operation)
		setup(g)
	}
	const o=objective(s)
	for(let n=0;n<60*seconds;n++){
		if(!g.player.hp||s.voyage.records[0].failed)throw Error(o.title+' failed after '+n/60+' '+g.mission+' '+g.player.hp+' '+g.enemies.map(t=>t.name))
		if(objective(s)!==o){
			console.log(o.title,Math.round(n/60)+'s',Math.round(g.player.hp)+' hull',g.player.ammo+' torpedoes left')
			return
		}
		const t=missionTarget(g)
		if(t?.field==='hunt'&&dist(t,g.player)<44)pulse(g)
		else if(t&&!g.auto&&!g.formation&&(!t.hostile||dist(t,g.player)>g.shipStats.phasers.range*g.powerFactors.weaponRange)&&(!g.field.started||t!==g.convoy))locate(g)
		if(t?.hostile&&g.target!==t)g.select(t)
		const attack=g.target?.hostile&&dist(g.player,g.target)<120
		g.step(1/60,{fire:attack,torp:attack})
	}
	throw Error('No resolution for '+o.title+' · '+g.mission+' '+JSON.stringify([g.player,g.powerAlloc,g.target,g.auto?.name,g.enemies.map(t=>[t.hp,t.shield,dist(t,g.player)])]))
}
trial(0,0,28,90)
trial(1,1,28,110)
trial(2,1,28,160)
trial(5,0,29,90)
trial(7,1,27,155)
trial(15,1,26,320)
const reload=g=>{g.store();return new Simulation(JSON.parse(JSON.stringify(g.save)))}
function clear(g){
	for(const t of [...g.enemies]){
		const deal=leverage(g.save,t)
		if(!deal){g.damage(t,10000,g.player);continue}
		g.select(t);g.hail()
		assert(panels('hail',g,0).includes(deal[0]))
		g.parley()
		assert(!g.enemies.includes(t))
		standDowns++
	}
}
function fly(g,n=1){
	for(let i=0;i<n;i++){clear(g);g.step(.1,{})}
}
function stage(g,route=0){
	const s=g.save,v=s.voyage,id=v.active,o=objective(s)
	if(o.kind==='support'){
		assert(v.inbox.includes(o.requires))
		assert(!advance(g,'support'))
		assert(panels('campaign',g).includes(o.title))
		track(g,o.requires)
		return
	}
	if(s.sector!==o.sector)g.enter(o.sector)
	g.engaged=true
	assert.doesNotMatch(panels('log',g,0),/undefined|NaN|Infinity/)
	const expected=missionShipIds(s)
	if(o.kind==='choice'){
		if(o.key==='home'&&route===1)assert.equal(options(s).length,2)
		assert(advance(g,'choice',o.key==='home'?route:route%2))
		return
	}
	let timer=0
	while(v.active===id&&objective(s)?.title===o.title){
		assert(timer++<2000,'Stuck '+o.title+' '+g.mission+' '+JSON.stringify(g.player))
		assert(g.field,'Lost '+o.title+' '+g.mission)
		for(const t of g.contacts)if(t.operation&&t.type!==undefined)assert(expected.includes(t.type),'Missing asset '+t.type)
		const t=missionTarget(g)
		if(o.kind==='scan'&&dist(t,g.player)<=20)g.beginScan(t)
		if(o.kind==='mines'){
			assert.equal(t.kind,'mine')
			if(!g.auto&&dist(t,g.player)>28)locate(g)
			if(dist(t,g.player)<=28){g.select(t);g.step(.1,{fire:true});continue}
		}
		if(t&&t.kind==='world'&&dist(g.player,t)<t.radius+19){
			g.select(t);g.away(0)
			continue
		}
		if(o.kind==='hunt'&&t?.field==='hunt'&&dist(g.player,t)<=45)pulse(g)
		else if(t&&!g.auto&&!g.formation&&(!t.hostile||o.kind==='siege'))locate(g)
		fly(g)
		assert(g.player.hp>0)
	}
}
for(const route of [0,1,2]){
	let g=new Simulation(newRun()),n=0
	while(objective(g.save)){
		stage(g,route)
		n++
		g=reload(g)
	}
	assert.equal(n,episodes.reduce((n,e)=>n+e.steps.length,0)+8)
	assert(g.save.voyage.records[route===1?3:2].done&&g.save.voyage.records[4].done)
	assert.equal(g.save.chapter,16)
	assert.equal(g.save.voyage.rescued,21)
	assert(g.save.ending)
	console.log(n,'orders ·',g.save.ending,g.save.reputation,'REP')
}
let g=new Simulation(newRun())
stage(g)
assert.equal(objective(g.save).kind,'rescue')
g.engaged=true;fly(g,135)
assert(g.save.voyage.inbox.includes(1))
locate(g)
while(!g.field.started)fly(g)
g.auto=null;g.player.vx=g.player.vz=0
const left=g.field.left
track(g,1)
assert.equal(g.save.voyage.active,1)
g=reload(g);g.engaged=true;fly(g,30)
track(g,0)
assert.equal(g.field.left,left)
g.enter(6);g.enter(0)
assert.equal(g.field.left,left)
fly(g,900)
assert(g.save.voyage.records[0].failed)
assert(!g.contacts.some(t=>t.operation))
retry(g)
assert.equal(g.field.marks.length,3)
stage(g)
assert(standDowns>=3)
console.log('Timed rescue, captain interruption, warp, reload and retry passed')
const hails=[]
g=new Simulation(newRun(),(type,a)=>{if(type==='comm')hails.push(a.title)})
track(g,-1)
for(const [i,call] of calls.entries()){
	g.enter(call.sector)
	fly(g,135)
	assert(g.save.voyage.inbox.includes(i+1))
	track(g,i+1)
	if(i===2){
		locate(g)
		for(let i=0;i<800&&dist(g.player,g.marker)>45;i++)fly(g)
		pulse(g)
		const enemy=g.enemies.find(t=>t.operation)
		assert(enemy)
		g.damage(enemy,5,g.player)
		g.engaged=true
		for(let i=0;i<130;i++)g.step(.1,{})
		assert(!g.contacts.some(t=>t===enemy))
		assert.equal(g.marker.field,'hunt')
		assert(!g.shots.some(t=>t.target===enemy))
		g=reload(g)
		assert(!g.enemies.some(t=>t.operation))
	}
	if(i===3){
		stage(g)
		g.damage(g.convoy,5000,g.player)
		fly(g)
		assert(g.save.voyage.records[i+1].failed)
		retry(g)
		assert(g.convoy.hp===g.convoy.max)
	}
	while(g.save.voyage.active===i+1)stage(g,i)
	assert(g.save.voyage.records[i+1].done)
	assert.equal(g.save.voyage.active,0)
	track(g,-1)
}
assert(hails.some(t=>t.includes('Incoming hail')))
const phenomena=new Set()
for(let sector=0;sector<14;sector++){
	g.enter(sector);fly(g,380)
	const id=calls.length+1+sector
	assert(g.save.voyage.inbox.includes(id))
	track(g,id)
	phenomena.add(objective(g.save).field)
	stage(g);stage(g,sector%2)
	assert(g.save.voyage.records[id].done)
	track(g,-1)
}
assert.equal(phenomena.size,3)
console.log('Eight captain arcs, cloaking, escort loss, 14 anomaly sites and all field effects passed')

// Regression tests for the cockpit actions, including a full nine-bar power grid.
function fixture(chapter,step,ship=28){
	const s=newRun()
	s.ship=ship
	const g=new Simulation(s)
	s.chapter=chapter
	s.voyage.records[0]={step}
	s.attacks={8:100}
	g.enter(objective(s).sector)
	g.allies=[];g.enemies=[]
	g.target=missionTarget(g)
	return g
}
function park(g,d){
	const mark=missionTarget(g)
	g.select(mark)
	Object.assign(g.player,{x:mark.x,z:mark.z-d,vx:0,vz:0,angle:0})
	return mark
}
{
	const g=fixture(1,0,21),p=g.player
	const initial={...g.powerAlloc},charge=p.shield
	const node=park(g,12)
	locate(g)
	assert(!g.shields&&g.scanning&&g.effectivePower.s===0)
	assert.deepEqual(g.powerAlloc,initial)
	fly(g,32)
	assert(g.shields&&!g.scanning&&!g.contacts.includes(node))
	assert.equal(p.shield,charge)
	assert.deepEqual(g.powerAlloc,initial)
	park(g,10);locate(g);fly(g,9)
	g.toggleShield();fly(g,2)
	assert(g.shields&&g.field.scan===0)
	locate(g);p.x+=70;fly(g)
	assert(g.shields&&!g.scanning)
	park(g,10);g.toggleShield()
	fly(g,32)
	assert(!g.shields&&objective(g.save).kind==='escort')
	g.toggleShield()
	assert(g.shields)
}
{
	const g=fixture(1,0)
	g.shiftPower('w')
	assert.equal(g.powerAlloc.s,0)
	assert(!g.shields)
	g.toggleShield()
	assert(g.shields&&g.powerAlloc.s===1)
}
{
	const g=fixture(2,0)
	const m=park(g,25)
	g.beginScan(m)
	fly(g,45)
	assert(g.field.marks.includes(m)&&!m.tractor&&!g.scanning)
	for(let i=0;i<50&&m.hp;i++)g.step(.05,{fire:true})
	assert(!g.contacts.includes(m)&&!m.hp)
	const reloaded=reload(g)
	assert.equal(reloaded.field.marks.length,2)
	const m2=park(reloaded,35)
	reloaded.step(.05,{torp:true})
	fly(reloaded,12)
	assert(!reloaded.contacts.includes(m2)&&!m2.hp)
	const m3=park(reloaded,10),before=reloaded.player.shield
	fly(reloaded)
	assert(!m3.hp&&reloaded.player.shield<before)
	assert.equal(objective(reloaded.save).kind,'defend')
}
{
	const g=fixture(2,0,31)
	const t=park(g,26)
	assert(g.shipStats.disruptors.on)
	for(let i=0;i<75&&t.hp;i++)g.step(.02,{disruptor:true})
	assert.equal(t.hp,0)
}
{
	const g=new Simulation(newRun())
	for(const base of [15,25,45,125,850,2600]){
		const before=g.save.reputation
		g.award(base,'Test')
		assert.equal(g.save.reputation-before,base/4)
	}
	const v=g.save.voyage
	v.inbox.push(1)
	assert(!panels('campaign',g).includes(calls[0].title))
	assert(panels('side',g).includes(calls[0].title))
	track(g,1)
	assert(!panels('log',g).includes(episodes[0].title))
	assert(!panels('campaign',g).includes(calls[0].title))
}
{
	let g=fixture(8,0)
	assert.equal(objective(g.save).requires,4)
	track(g,4)
	while(g.save.voyage.active===4)stage(g)
	assert.equal(objective(g.save).kind,'escort')
	g=reload(g)
	assert.equal(objective(g.save).kind,'escort')
	assert(!panels('side',g).includes(calls[3].title))
}
console.log('Passed automatic and interrupted scans, power isolation, mine combat, 25% REP, independent tabs and required assignments.')

