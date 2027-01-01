import {classes,firstAddition,yard} from './catalog.js'
import {additions} from './roster.js'

// Reputation is permanent. Independent vessels have a one-time price in latinum.
export const federation=id=>classes[id]?.[1].startsWith('Federation/')
export const clearance={
	28:0,4:350,26:500,29:550,37:650,38:700,1:900,27:950,34:1150,25:1300,24:1400,3:1450,22:1750,40:2200,8:3000,31:3050,19:3650,23:3900,33:4000,18:4650,41:5250,30:5600,0:5950,21:8500,
	14:350,42:350,43:400,6:550,5:850,11:900,10:1400,13:1950,16:3000,44:5000,45:7800,12:8000,17:14350,15:21000
}
export const stationShips={
	0:[28,14,4,26,29,27,75,31,8,33],1:[16,17],2:[14,43,45,15],
	4:[28,4,26,29,1,25,24,3,40,19,33,0,21],6:[10,27,37,38,31,8,23,18,41,30],
	9:[28,4,13,22,40,19],10:[42,43,6,5,11],11:[44,12],12:[10,13,5,1,26,25,24,3,27,0]
}
const removedShips=new Set([34,48,59,74,77,93])
additions.forEach(([, , , ,price,sector],i)=>{
	const id=i+firstAddition
	if(price==null||removedShips.has(id))return
	clearance[id]=price
	stationShips[sector].push(id)
})
export const soldAt=(sector,id)=>!removedShips.has(id)&&(stationShips[sector]?.includes(id)??false)
export const portsFor=id=>Object.keys(stationShips).map(Number).filter(sec=>soldAt(sec,id))
export const stock=s=>yard.filter(id=>s.owned.includes(id)||soldAt(s.sector,id))
export const balance=(s,id)=>federation(id)?s.reputation:s.latinum
export const shipPrice=(s,id)=>{
	const base=clearance[id]
	if(!federation(id)&&s?.sector===0&&s?.act1?.flags?.act1_bribed_vell)return Math.round(base*.9)
	return base
}
export const canCommand=(s,id)=>{
	if(id===8&&s?.act1?.flags?.meridian_refit&&!s?.act1?.flags?.meridian_unlocked)return false
	return yard.includes(id)&&(s.owned.includes(id)||balance(s,id)>=shipPrice(s,id))
}
export const canTransfer=(s,id)=>canCommand(s,id)&&(s.owned.includes(id)||soldAt(s.sector,id))
export function commission(s,id){
	if(!canTransfer(s,id))return false
	if(!s.owned.includes(id)){
		if(!federation(id))s.latinum-=shipPrice(s,id)
		s.owned.push(id)
	}
	s.ship=id
	return true
}
export const upgradeAt={power:[900,3600,8200],grid:[650,3000,7200],drive:[1100,4200,9000]}
export const assignmentAt=[0,150,500,300]
export const fleetReward=base=>base/4
export const latinumReward=base=>Math.round(base*.5)
export const payout=base=>fleetReward(base)+' REP · '+latinumReward(base)+' latinum'
export const assignmentReward=[45,60,85,55]
export function nextCommand(s){
	return stock(s).filter(id=>federation(id)&&!canCommand(s,id)).sort((a,b)=>clearance[a]-clearance[b])[0]
}