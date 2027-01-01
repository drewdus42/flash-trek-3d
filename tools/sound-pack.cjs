// One resolver for the desktop bundle, development server and APK.
const fs=require('node:fs'),path=require('node:path')
const {channelFor}=require('../src/sound-files.js')
const folder=path.join(__dirname,'../assets/audio')
function packSounds(){
	const files=new Map()
	if(fs.existsSync(folder))for(const file of fs.readdirSync(folder).sort()){
		if(!/\.(ogg|wav|mp3)$/i.test(file))continue
		const key=channelFor(file)
		if(!key){console.warn('Unmapped audio:',file);continue}
		// A short channel name overrides its archive filename.
		if(!files.has(key)||path.parse(file).name.toLowerCase()===key.toLowerCase())files.set(key,file)
	}
	return [...files].map(([key,file])=>{
		const data=fs.readFileSync(path.join(folder,file)).toString('base64')
		return '<script type="application/octet-stream" id="clip-'+key+'">'+data+'</script>\n'
	}).join('')
}
module.exports=packSounds
if(require.main===module)process.stdout.write(packSounds())
