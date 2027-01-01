import {channels,channelFor,clipKeys,bundledAudio} from './sound-files.js'
export {channels}
// Short original Web Audio effects. Optional crew-supplied clips take priority.
let context,noise,master
const clips=new Map(),last=new Map(),playing=new Map()
let restored,dbPromise
const imported=new Set(),temporary=new Set()
export const clipStatus=()=>clips.size+' effects loaded'+(temporary.size?' · '+temporary.size+' session only':'')
export const availableClips=()=>clipKeys.filter(k=>clips.has(k))
export const audioReady=()=>restored||Promise.resolve()
function database(){
	if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
		const request=indexedDB.open('meridian.audio',1)
		request.onupgradeneeded=()=>request.result.createObjectStore('clips')
		request.onsuccess=()=>resolve(request.result)
		request.onerror=request.onblocked=()=>reject(new Error('Sound storage unavailable'))
	})
	return dbPromise
}
async function clipStore(update){
	const db=await database()
	return new Promise((resolve,reject)=>{
		const tx=db.transaction('clips',update?'readwrite':'readonly')
		const table=tx.objectStore('clips')
		const read=update?null:table.getAll()
		if(update)update(table)
		tx.oncomplete=()=>resolve(read?.result)
		tx.onabort=()=>reject(tx.error)
	})
}
async function restore(){
	for(const kind of clipKeys){
		const node=document.getElementById('clip-'+kind)
		if(node?.textContent)await decode(kind,Uint8Array.from(atob(node.textContent),c=>c.charCodeAt(0)).buffer)
		else if(bundledAudio[kind]&&typeof fetch==='function'&&location?.protocol?.startsWith('http')){
			try{const res=await fetch('./assets/audio/'+encodeURIComponent(bundledAudio[kind]));if(res.ok)await decode(kind,await res.arrayBuffer())}catch{}
		}
	}
	const saved=await clipStore().catch(()=>[])
	for(const {kind,bytes} of saved){
		if(clipKeys.includes(kind)&&await decode(kind,bytes))imported.add(kind)
	}
}
export async function resetClips(){
	await restored
	try{await clipStore(table=>table.clear())}
	catch(err){if(imported.size>temporary.size)throw err}
	for(const kind of imported)clips.delete(kind)
	imported.clear();temporary.clear()
	restored=restore()
	await restored
}
export let muted=false
try{if(typeof window!=='undefined')muted=localStorage.getItem('meridian.mute')==='1'}catch{}
export function toggleAudio(){
	muted=!muted
	if(master)master.gain.setTargetAtTime(muted?0:.65,context.currentTime,.025)
	try{localStorage.setItem('meridian.mute',muted?'1':'0')}catch{}
}
async function decode(kind,buffer){
	try{
		const audio=await context.decodeAudioData(buffer)
		// Match short-term levels, limit peaks and skip leading silence. The
		// source file and imported bytes remain untouched.
		let peak=0,energy=0,first=audio.length,end=0
		for(let c=0;c<audio.numberOfChannels;c++){
			const data=audio.getChannelData(c)
			for(let i=0;i<data.length;i++){
				const a=Math.abs(data[i])
				if(a>.012){first=Math.min(i,first);end=Math.max(i,end)}
				peak=Math.max(peak,a);energy+=a*a
			}
		}
		const rms=Math.sqrt(energy/(audio.length*audio.numberOfChannels))
		const level=Math.min(2.5,.55/peak,.105/rms)||1
		const offset=first<audio.length?Math.max(0,first/audio.sampleRate-.018):0
		const loopEnd=end>first?Math.min(audio.duration,end/audio.sampleRate+.06):audio.duration
		clips.set(kind,{audio,level,offset,loopEnd})
		return true
	}
	catch{return false}
}
export async function loadClips(files){
	unlock()
	if(!context)return 0
	await restored
	const added=new Map()
	for(const file of files){
		const kind=channelFor(file.name)
		if(!kind||file.size>8*1024*1024)continue
		try{
			const bytes=await file.arrayBuffer()
			// AudioContext detaches the buffer it decodes. Preserve the compressed input.
			if(await decode(kind,bytes.slice(0))){
				added.set(kind,{kind,bytes})
				imported.add(kind)
			}
		}catch{continue}
	}
	if(added.size){
		try{
			await clipStore(table=>added.forEach((entry,key)=>table.put(entry,key)))
			for(const key of added.keys())temporary.delete(key)
		}catch{
			for(const key of added.keys())temporary.add(key)
		}
	}
	return added.size
}
export function unlock(){
	if(!window.AudioContext)return
	if(!context){
		context=new AudioContext()
		master=context.createGain()
		master.gain.value=muted?0:.65
		const limiter=context.createDynamicsCompressor()
		limiter.threshold.value=-15;limiter.ratio.value=6
		master.connect(limiter);limiter.connect(context.destination)
		noise=context.createBuffer(1,context.sampleRate,context.sampleRate)
		const channel=noise.getChannelData(0)
		for(let i=0;i<channel.length;i++)channel[i]=Math.random()*2-1
		restored=restore()
	}
	if(context.state==='suspended')context.resume().catch(()=>{})
}
function layer(type,f0,f1,seconds,level,delay=0,rise=.008,hold=.14,wobble=0){
	const t=context.currentTime+delay,end=t+seconds,gain=context.createGain()
	gain.gain.setValueAtTime(.0001,t)
	gain.gain.exponentialRampToValueAtTime(level,t+rise)
	gain.gain.setValueAtTime(level*.82,t+Math.max(rise,seconds*hold))
	gain.gain.exponentialRampToValueAtTime(.0001,end)
	gain.connect(master)
	const filtered=type==='noise'
	const src=filtered?context.createBufferSource():context.createOscillator()
	let freq
	if(filtered){
		const band=context.createBiquadFilter()
		src.buffer=noise;src.loop=true;band.type='bandpass';band.Q.value=1.6
		src.connect(band);band.connect(gain);freq=band.frequency
	}else{
		src.type=type;src.connect(gain);freq=src.frequency
	}
	freq.setValueAtTime(f0,t);freq.exponentialRampToValueAtTime(f1,end)
	if(wobble){
		const mod=context.createOscillator(),intensity=context.createGain()
		intensity.gain.value=f0*.072
		mod.frequency.value=wobble;mod.connect(intensity);intensity.connect(freq)
		mod.start(t);mod.stop(end)
	}
	src.start(t);src.stop(end)
}
const variants={
	beam:['beam','beam2','beam3'],ally:['weapons','beam2','beam'],
	klingon:['disruptor','klingonBeam'],borg:['borgPhaser','borgBeam'],
	blast:['blast3','blast4'],impact:['impact','impact2','impact3'],
	hullHit:['impact2','impact3'],tractor:['tractor1'],alert:['federationAlert','voyagerAlert'],
	voyager:['voyagerAlert','federationAlert'],federation:['federationAlert','voyagerAlert']
}
const limits={enemy:.8,launch:1.2,blast:2.5,impact:.85,hullHit:.62,shieldHit:.58,spawn:3.6}
const sequence=new Map()
function choose(kind,variant){
	if(imported.has(kind))return kind
	const choices=variants[variant||kind]?.filter(k=>clips.has(k))
	if(choices?.length){
		const n=sequence.get(kind)||0
		sequence.set(kind,n+1)
		return choices[n%choices.length]
	}
	return clips.has(kind)?kind:null
}
function playClip(key,group,limit,volume=1){
	const {audio,level,offset}=clips.get(key)
	const src=context.createBufferSource(),gain=context.createGain()
	const t=context.currentTime,d=Math.min(limit??Infinity,audio.duration-offset)
	src.buffer=audio
	gain.gain.setValueAtTime(level*volume,t)
	gain.gain.setValueAtTime(level*volume,t+d-Math.min(.16,d*.22))
	gain.gain.linearRampToValueAtTime(0,t+d)
	src.connect(gain);gain.connect(master)
	playing.set(group,src)
	src.onended=()=>{if(playing.get(group)===src)playing.delete(group)}
	src.start(t,offset,d)
}
export function stopPreview(){playing.get('preview')?.stop()}
export function previewClip(key){
	stopPreview()
	if(clips.has(key)&&!muted)playClip(key,'preview')
}
const loops=new Map()
function sustain(group,key,volume){
	if(!context)return
	if(muted||!clips.has(key))key=null
	const current=loops.get(group)
	if((current?.key??null)===key)return
	const now=context.currentTime
	if(current){
		const fade=group==='beam' ? .022 : .065
		current.gain.gain.setTargetAtTime(0,now,fade)
		current.src.stop(now+fade*5);loops.delete(group)
	}
	if(!key)return
	const {audio,level,offset,loopEnd}=clips.get(key)
	const src=context.createBufferSource(),gain=context.createGain()
	src.buffer=audio;src.loop=true;src.loopStart=offset;src.loopEnd=loopEnd
	gain.gain.value=0;gain.gain.setTargetAtTime(level*volume,now,group==='engine' ? .35 : .012)
	src.connect(gain);gain.connect(master);src.start(now,offset)
	loops.set(group,{key,gain,src})
}
export const engineSound=key=>sustain('engine',key,.115)
export function flightAudio(hum,beam,tractor,alert){
	engineSound(hum)
	for(const [kind,active,volume] of [['beam',beam,.92],['tractor',tractor,.62],['alert',alert,.31]]){
		const key=active?(loops.get(kind)?.key??choose(kind,kind==='alert'?alert:null)):null
		sustain(kind,key,volume)
	}
}
export function sound(kind,variant){
	if(muted||context?.state!=='running')return
	const t=context.currentTime
	if(t-(last.get(kind)??-1)<.065)return
	last.set(kind,t)
	// Continuous effects follow the simulation. Keep the synthetic pulse
	// fallback for builds without a matching clip.
	if(['beam','tractor','alert'].includes(kind)){
		if(clips.has(kind)||variants[variant||kind]?.some(k=>clips.has(k)))return
	}
	if(playing.has(kind)&&['enemy','shieldHit','hullHit'].includes(kind))return
	const key=choose(kind,variant)
	if(key)return playClip(key,kind,limits[kind],kind==='enemy' ? .7 : 1)
	switch(kind){
		case 'beam': case 'enemy': {
			const k=kind==='beam'?1:.52
			layer('triangle',1880*k,1150*k,.23,.082,0,.009,.57,83*k)
			layer('noise',4000*k,850*k,.27,.14)
			layer('sine',720*k,530*k,.31,.065,0,.015,.46,46)
			break
		}
		case 'launch':
			layer('triangle',540,82,.63,.15,0,.012,.15,30)
			layer('noise',3770,168,.56,.4);layer('sine',114,42,.8,.25);break
		case 'warp':
			layer('sine',45,420,1.37,.17,0,.87,.74,21)
			layer('noise',220,5800,1.57,.38,0,1.04,.76)
			layer('noise',1100,120,2.7,.18,1.15,.08,.66)
			layer('sine',143,32,.84,.28,1.14);break
		case 'arrival':
			layer('noise',3300,110,.87,.39);layer('triangle',260,38,.68,.15);break
		case 'hullHit': case 'impact': case 'blast': {
			const k=kind==='blast'?1.4:.68
			layer('noise',4100,65,k,.57)
			layer('sine',136,28,k,.3)
			layer('noise',620,90,k*1.5,.42,.035,.05,.22)
			break
		}
		case 'shieldHit': case 'shield':
			layer('sine',kind==='shield'?230:920,kind==='shield'?1100:210,.52,.105,0,.02,.17,64)
			layer('noise',1800,330,.42,.25);break
		case 'hail': case 'dock': case 'scan':
			layer('sine',kind==='hail'?830:580,kind==='dock'?320:1710,.19,.095,0,.01,.45,19)
			layer('noise',2700,1300,.12,.08);break
		case 'tractor': case 'transport':
			for(let i=0;i<5;i++)layer('sine',430+i*173,1840+i*127,kind==='transport'?1.65:.64,.033,i*.026,.12,.45,33+i)
			layer('noise',615,4320,1.18,.17,0,.17,.32);break
		case 'alert':
			for(const delay of [0,.83])layer('triangle',220,560,.64,.075,delay,.09,.65,25)
	}
}
