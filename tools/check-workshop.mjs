// Load the offline editor in Node. Only the UI, image decoder and GPU are stubbed.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {registerHooks} from 'node:module'
const html=readFileSync('Meridian-Fleet.html','utf8')
const {imports}=JSON.parse(html.match(/<script type="importmap">(.+?)<\/script>/)[1])
const assets=new Map([...html.matchAll(/id="asset-([^"]+)">([^<]+)/g)].map(m=>[m[1],m[2]]))
assert.equal(assets.size,83)
const code=html.slice(html.lastIndexOf('<script type="module">')+22,html.lastIndexOf('</script>'))
assert(code.includes('const credits='))
const editor=code.replace('new T.WebGLRenderer','new globalThis.StubRenderer').replace(/load\(\)\s*$/,'await load()')+
	'\nexport {models,edits,restore,data,render,select,fit,failures,ids,skirmish,resetSkirmish,stepSkirmish}'
imports.editor='data:text/javascript;base64,'+Buffer.from(editor).toString('base64')
registerHooks({
	resolve(name,c,next){return imports[name]?{url:'test:'+name,shortCircuit:true}:next(name,c)},
	load(url,c,next){
		if(!url.startsWith('test:'))return next(url,c)
		return {format:'module',source:Buffer.from(imports[url.slice(5)].split(',')[1],'base64').toString(),shortCircuit:true}
	}
})
const element=()=>({
	clientWidth:840,clientHeight:640,style:{setProperty(k,v){this[k]=v}},dataset:{},classList:{toggle(){},add(){},remove(){}},value:'',options:[],
	add(x){this.options.push(x)},addEventListener(){},scrollIntoView(){},remove(){},
	append(...args){this.lastElementChild=args.at(-1)},replaceChildren(){},
	setAttribute(){},getContext:()=>({createRadialGradient:()=>({addColorStop(){}}),fillRect(){}})
})
const dom=new Map([...html.split('id="asset-')[0].matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],element()]))
for(const m of html.matchAll(/type="(?:range|number)" id="(\w+)"(?:[^>]*?)min="(-?\d+)" max="(\d+)"/g)){
	Object.assign(dom.get(m[1]),{min:m[2],max:m[3]})
}
for(const m of html.matchAll(/id="(\w+)" type="number" min="(-?\d+)" max="(\d+)"/g)){
	Object.assign(dom.get(m[1]),{min:m[2],max:m[3]})
}
const modes=['single','pair','fleet','skirmish'].map(mode=>({...element(),dataset:{mode}}))
const rots=['-90','0','90','180'].map(rot=>({...element(),dataset:{rot}}))
const get=id=>id.startsWith('asset-')?{textContent:assets.get(id.slice(6))}:dom.get(id)
const mainEl=element()
Object.assign(globalThis,{
	document:{getElementById:get,createElement:element,querySelector:()=>mainEl,querySelectorAll:sel=>sel==='[data-rot]'?rots:modes},
	window:globalThis,self:globalThis,devicePixelRatio:1,innerWidth:1330,
	Option:class{constructor(text,value){this.value=value}},ResizeObserver:class{observe(){}},
	ProgressEvent:class{},addEventListener(){},requestAnimationFrame:()=>1,
	createImageBitmap:async()=>({width:512,height:512}),
	StubRenderer:class{setClearColor(){}setPixelRatio(){}setSize(){}render(scene,camera){scene.updateMatrixWorld();camera.updateMatrixWorld()}}
})
let saved
Object.defineProperty(globalThis,'localStorage',{value:{getItem:()=>null,setItem:(k,v)=>{saved=v}}})
const app=await import('editor'),T=await import('three')
const {displaySize,yard}=await import('src/catalog.js')
const {clearance}=await import('src/progression.js')
assert.deepEqual(app.failures,[])
assert.equal(app.models.size,83)
modes[2].onclick();app.render()
for(const [id,{obj,materials}] of app.models){
	assert(obj.visible)
	assert.equal(obj.userData.size,displaySize(id))
	assert(materials.size,'No editable surface on '+id)
	let count=0
	for(const [m,base] of materials){
		assert(m.color.equals(base))
		if(!m.isMeshStandardMaterial)continue
		const shader={fragmentShader:T.ShaderLib.standard.fragmentShader,uniforms:{}}
		m.onBeforeCompile(shader)
		assert(shader.fragmentShader.includes('material.specularColor = min'))
		assert(shader.fragmentShader.includes('roughnessFactor = mix'))
		assert(shader.fragmentShader.includes('surface * surface'))
		count++
	}
	assert(count,'Missing PBR hull '+id)
}
for(const id of app.ids){
	app.select(id)
	assert.equal(get('repRow').hidden,!yard.includes(id))
	for(const [k,v] of Object.entries({scale:125,rot:90,dark:27,shine:50,reflect:-15,contrast:30,powerBars:7,speed:24,hull:220,shield:140,torpCap:48})){
		get(k).oninput({target:{value:v}})
	}
	get('phaserType').onchange({target:{value:'type12'}})
	get('torpedoType').onchange({target:{value:'quantum'}})
	get('disruptorType').onchange({target:{value:'klingon'}})
	if(yard.includes(id))get('rep').oninput({target:{value:clearance[id]+250}})
	app.render()
	const m=app.models.get(id)
	assert.equal(m.obj.scale.x,1.25)
	assert.equal(get('rotValue').value,90)
	assert.deepEqual(m.finish.fleetFinish.value.toArray(),[-.15,.5,.3])
	assert.equal(get('powerBarsValue').value,7)
	assert.equal(get('speedValue').value,24)
	assert.equal(get('hullValue').value,220)
	assert.equal(get('shieldValue').value,140)
	assert.equal(get('torpCapValue').value,48)
	assert.equal(get('phaserType').value,'type12')
	assert.equal(get('torpedoType').value,'quantum')
	assert.equal(get('disruptorType').value,'klingon')
	if(yard.includes(id))assert.equal(get('repValue').value,clearance[id]+250)
	get('original').onclick();app.render()
	assert.equal(m.obj.scale.x,1)
	assert.deepEqual(m.finish.fleetFinish.value.toArray(),[0,0,0])
	if(yard.includes(id))assert.equal(get('repValue').value,clearance[id])
	get('original').onclick()
}
// Edit a shared weapon type in the weapon library.
get('weaponEdit').onchange({target:{value:'torpedoes:quantum'}})
get('wShieldDmg').onchange({target:{value:48}})
get('wHullDmg').onchange({target:{value:108}})
get('wRange').onchange({target:{value:210}})
assert.equal(app.data().weapons.torpedoes.quantum.hullDmg,108)
const json=JSON.stringify(app.data())
assert.equal(saved,json)
get('reset').onclick()
assert.notEqual(JSON.stringify(app.data()),json)
app.restore(json)
assert.equal(JSON.stringify(app.data()),json)
assert.throws(()=>app.restore(json.replace('"contrast":30','"contrast":101')))
assert.throws(()=>app.restore(json.replace('"rotationOffset":90','"rotationOffset":270')))
assert.throws(()=>app.restore(json.replace(/"reputationUnlock":\d+/,'"reputationUnlock":-50')))
assert.throws(()=>app.restore(json.replace('"powerBars":7','"powerBars":10')))
assert.throws(()=>app.restore(json.replace('"torpedoCapacity":48','"torpedoCapacity":250')))
assert.throws(()=>app.restore(json.replace('"phaser":"type12"','"phaser":"bogus"')))
assert.equal(JSON.stringify(app.data()),json)
// Run a live 1v1 skirmish between two ships until a winner is decided.
modes[3].onclick()
assert.equal(get('skirmishHud').hidden,false)
assert.equal(app.skirmish.fighters.length,2)
assert.equal(app.skirmish.running,true)
for(let i=0;i<600&&app.skirmish.running;i++){
	app.stepSkirmish(.1)
	app.render(i*100)
}
assert(app.skirmish.winner==='A'||app.skirmish.winner==='B','Skirmish should decide a winner')
assert(get('skirmishStatus').textContent.includes('wins'))
assert(get('skPwrA').textContent.includes('PWR'))
// Test species filter and inspector resizer.
assert(get('species').options.some(o=>o.value==='Klingon'))
get('species').value='Klingon';get('species').onchange()
get('species').value='';get('species').onchange()
get('resizer').onpointerdown({pointerId:1})
get('resizer').onpointermove({pointerId:1,clientX:900})
get('resizer').onpointerup({pointerId:1})
assert.equal(mainEl.style['--inspector'],'430px')
console.log('All',app.models.size,'editor models, weapon library, torpedo capacity, power bars, species filter, resizer, skirmish battle and validation checks passed.')
