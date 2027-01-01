// Package the static game using only Node's standard library.
const fs=require('node:fs'),path=require('node:path').posix
process.chdir(__dirname)
const read=f=>fs.readFileSync(f,'utf8')
const encoded=f=>fs.readFileSync(f).toString('base64')
const imports={}
const tuner=process.argv.includes('--tuner')
const modules=['vendor/three/three.core.min.js','vendor/three/three.module.min.js','vendor/three/loaders/GLTFLoader.js','vendor/three/utils/BufferGeometryUtils.js',...fs.readdirSync('src').filter(f=>f.endsWith('.js')).map(f=>'src/'+f)]
for(const file of modules){
	const js=read(file).replace(/\bfrom\s*["'](\.{1,2}\/[^"']+.js)["']/g,(_,local)=>'from "' +path.join(path.dirname(file),local)+'"')
	imports[file]='data:text/javascript;base64,'+Buffer.from(js).toString('base64')
}
imports.three=imports['vendor/three/three.module.min.js']
delete imports['vendor/three/three.module.min.js']
const base='assets/models/wholock/'
const {activeModels}=require('./src/catalog.js')
const packSounds=require('./tools/sound-pack.cjs')
const {gzipSync}=require('node:zlib')
function packAssets(out){
	if(!tuner)fs.writeFileSync(out,packSounds())
	for(const name of activeModels){
		const item=name+'.glb'
		const low='assets/models/runtime/'+item
		const source=fs.existsSync(low)?low:base+item
		const bytes=gzipSync(fs.readFileSync(source),{level:4})
		fs.writeFileSync(out,'<script type="application/octet-stream" id="asset-'+name+'">'+bytes.toString('base64')+'</script>\n')
	}
}
const css=read('src/hud.css').replace('../vendor/archivo.woff2','data:font/woff2;base64,'+encoded('vendor/archivo.woff2'))
const credits=read(base+'CREDITS.md').replace(/\]\((\w+\/[\w_]+\.glb)\)/g,']')
const info=[credits,read('vendor/three/LICENSE'),read('vendor/archivo-LICENSE')].join('\n\n')
const html=read('index.html').replace(/<link rel="stylesheet".*?>/,'<style>'+css+'</style>')
	.replace(/<script type="importmap">.*?<\/script>/,'<script type="importmap">'+JSON.stringify({imports})+'</script>')
	.replace('<script type="module" src="src/main.js"></script>',()=>'<!--GLB_DATA-->'+'<script type="module">import "src/main.js"; document.querySelector("body").addEventListener("click",e=>{if(e.target.matches("a[href$=\\\"CREDITS.md\\\"]"))e.target.href=URL.createObjectURL(new Blob(['+JSON.stringify(info).replaceAll('<','\\u003c')+'],{type:"text/plain;charset=utf-8"}))},true)</script>')
const target=tuner?'Meridian-Fleet':'Meridian'
const page=tuner?read('tools/fleet.html')
	.replace('/*IMPORTS*/',()=>JSON.stringify({imports}))
	.replace('/*CREDITS*/',()=>JSON.stringify(info).replaceAll('<','\\u003c'))
	.replace('/*EDITOR*/',()=>read('tools/fleet-editor.mjs'))
	.replace('FONT_DATA',()=>encoded('vendor/archivo.woff2')):html
const out=fs.openSync(target+'.tmp','w')
try{
	const [head,tail]=page.split('<!--GLB_DATA-->')
	fs.writeFileSync(out,head)
	packAssets(out)
	fs.writeFileSync(out,tail)
}finally{fs.closeSync(out)}
fs.renameSync(target+'.tmp',target+'.html')
console.log('Built',target+'.html',fs.statSync(target+'.html').size)
