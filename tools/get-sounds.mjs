// Optional, one-time download of individual sound effects for a private build.
import {effects,channelFor} from '../src/sound-files.js'
import {mkdir,readdir,writeFile} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'

const folder=fileURLToPath(new URL('../assets/audio/',import.meta.url))
await mkdir(folder,{recursive:true})
const existing=new Set((await readdir(folder)).filter(f=>/\.(wav|mp3|ogg)$/i.test(f)).map(channelFor))
let failed=0
for(const [key,path] of Object.entries(effects)){
	if(existing.has(key))continue
	const url='https://www.trekcore.com/audio/'+path
	try{
		const res=await fetch(url,{signal:AbortSignal.timeout(15000),redirect:'error'})
		if(!res.ok)throw Error('HTTP '+res.status)
		const data=Buffer.from(await res.arrayBuffer())
		if(data.length<128||data.length>8388608||!(data.toString('ascii',0,3)==='ID3'||
			(data[0]===255&&(data[1]&224)===224)))throw Error('Invalid MP3 response')
		await writeFile(join(folder,path.split('/').pop()),data,{flag:'wx'})
		console.log('Saved',key)
	}catch(err){
		console.error(key,err.cause?.code||err.message,url)
		failed++
		if(['ENOTFOUND','EAI_AGAIN'].includes(err.cause?.code))break
	}
}
if(failed)process.exitCode=1
