import assert from 'node:assert/strict'
import {bindHelm} from '../src/touch.js'
const events={},canvas={id:'world',setPointerCapture(){},closest(){return null}}
globalThis.window=globalThis.document={addEventListener:(kind,fn)=>events[kind]=fn}
const pad={firstElementChild:{style:{}},style:{},classList:{set:new Set(),add(c){this.set.add(c)},remove(c){this.set.delete(c)}},getBoundingClientRect:()=>({left:0,top:0,width:100,height:100}),setPointerCapture(){},closest:q=>q==='#stick'?pad:null}
const btn=action=>({dataset:{action},classList:{add(){},remove(){}},setPointerCapture(){},closest(q){return q==='[data-action]'?this:null}})
let shots=0,torps=0,aims=0,magnification=1
const held=new Map(),stick={}
const reset=bindHelm({pad,held,stick,allowed:()=>true,unlock(){},fire(){shots++},torpedo(){torps++},aim(){aims++;return true},zoom(k){magnification*=k}})
const send=(type,pointerId,target,clientX,clientY)=>events[type]({type,pointerId,pointerType:'touch',target,clientX,clientY})
send('pointerdown',1,pad,50,0)
send('pointerdown',2,btn('fire'))
send('pointerdown',3,btn('boost'))
send('pointerdown',4,btn('torpedo'))
assert.equal(stick.gas,1);assert.equal(stick.steer,Math.PI)
assert.deepEqual([...held.values()],['Space','ShiftLeft','KeyQ'])
assert.equal(shots,1);assert.equal(torps,1)
send('pointerup',2)
assert.equal(held.size,2)
send('pointermove',1,pad,100,50);assert.equal(stick.steer,Math.PI/2)
send('pointercancel',1)
assert.equal(stick.gas,0)
send('lostpointercapture',3)
assert.equal(held.size,1)
send('pointerdown',5,canvas,50,100);send('pointerdown',6,canvas,150,100)
send('pointermove',6,canvas,250,100);send('pointerup',6,canvas,250,100);send('pointerup',5,canvas,50,100)
assert.equal(magnification,2);assert.equal(aims,0)
send('pointerdown',7,canvas,50,100);send('pointerup',7,canvas,50,100)
assert.equal(aims,1)
// Floating left-side joystick: dragging on the left side spawns #stick under finger and steers.
send('pointerdown',10,canvas,180,220)
send('pointermove',10,canvas,180,170)
assert(pad.classList.set.has('floating'))
assert.equal(pad.style.left,'130px')
assert.equal(pad.style.top,'170px')
assert(stick.gas>0.9)
send('pointerup',10,canvas,180,170)
assert(!pad.classList.set.has('floating'))
assert.equal(stick.gas,0)
assert.equal(aims,1)
send('pointerdown',8,btn('reverse'));send('pointerdown',9,btn('brake'))
assert.equal(held.get(8),'KeyS');assert.equal(held.get(9),'KeyX')
reset();assert.equal(held.size,0)
for(const first of [0,2])for(const releaseFirst of [0,2]){
	const mouse=(type,button,buttons)=>events[type]({type,button,buttons,pointerId:1,pointerType:'mouse',target:canvas})
	const old=[shots,torps,aims]
	mouse('pointerdown',first,first===0?1:2)
	mouse('mousedown',first,first===0?1:2)
	mouse('mousedown',2-first,3)
	assert.deepEqual([...held.values()].sort(),['KeyQ','Space'])
	assert.deepEqual([shots,torps,aims],old.map(n=>n+1))
	mouse('mouseup',releaseFirst,releaseFirst===0?2:1)
	assert.deepEqual([...held.values()],[releaseFirst===0?'KeyQ':'Space'])
	mouse('pointerup',2-releaseFirst,0)
	mouse('mouseup',2-releaseFirst,0)
	assert.equal(held.size,0)
}
console.log('Both mouse press orders and independent weapon releases passed.')
console.log('Simultaneous stick, boost, phasers, torpedoes, cancellation, pinch, tap, reverse and stop passed.')
