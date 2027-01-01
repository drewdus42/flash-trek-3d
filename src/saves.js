import {classes,replacements,OBERTH} from './catalog.js'
import {systems,rank,makeSave} from './galaxy.js'

export const SLOT_COUNT=3
const ACTIVE_KEY='meridian.exchange.v2.active'
const slotKey=i=>'meridian.exchange.v2.slot.'+i

function storageGet(k){
	try{return localStorage.getItem(k)}catch{return null}
}
function storageSet(k,v){
	localStorage.setItem(k,v)
}
function storageRemove(k){
	localStorage.removeItem(k)
}
// Retire only this game's former campaigns on this origin.
try{
	for(const prefix of ['meridian.convoy','meridian.muster','meridian.echo.v2','meridian.patrol.v1','meridian.exchange']){
		storageRemove(prefix)
		storageRemove(prefix+'.active')
		for(let i=0;i<SLOT_COUNT;i++)storageRemove(prefix+'.slot.'+i)
	}
}catch{} // Private browsing may disable storage.
function parse(raw){
	if(!raw)return null
	try{
		const data=JSON.parse(raw)
		return data&&typeof data==='object'?data:null
	}catch{return null}
}

export function readSlot(i){
	if(i<0||i>=SLOT_COUNT)return null
	const raw=parse(storageGet(slotKey(i)))
	if(raw)return {...makeSave(),...raw}
	return null
}

export function writeSlot(i,save){
	if(i<0||i>=SLOT_COUNT)return false
	try{
		save.savedAt=Date.now()
		storageSet(slotKey(i),JSON.stringify(save))
		storageSet(ACTIVE_KEY,String(i))
		return true
	}catch{return false}
}

export function deleteSlot(i){
	if(i<0||i>=SLOT_COUNT)return false
	try{
		storageRemove(slotKey(i))
		return true
	}catch{return false}
}

export function getActiveSlot(){
	const n=Number(storageGet(ACTIVE_KEY))
	if(Number.isInteger(n)&&n>=0&&n<SLOT_COUNT&&readSlot(n))return n
	for(let i=0;i<SLOT_COUNT;i++)if(readSlot(i))return i
	return 0
}

export function setActiveSlot(i){
	if(i<0||i>=SLOT_COUNT)return
	try{storageSet(ACTIVE_KEY,String(i))}catch{}
}

export function firstEmptySlot(){
	for(let i=0;i<SLOT_COUNT;i++)if(!readSlot(i))return i
	return -1
}

export function listSlots(){
	return Array.from({length:SLOT_COUNT},(_,i)=>{
		const data=readSlot(i)
		if(!data)return {slot:i,empty:true}
		const shipId=replacements[data.ship]??data.ship
		const ship=(classes[shipId]||classes[OBERTH])[0]
		const sys=systems[data.sector]?.name||systems[0].name
		const rep=Math.max(data.reputation||0,data.xp||0)
		return {
			slot:i,empty:false,ship,sector:sys,day:(data.turn||0)+1,
			reputation:rep,rank:rank({reputation:rep}),
			chapter:data.chapter||0,ending:data.ending||'',
			savedAt:data.savedAt||0
		}
	})
}
