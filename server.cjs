const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const packSounds=require('./tools/sound-pack.cjs')
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.glb':'model/gltf-binary','.woff2':'font/woff2','.md':'text/plain; charset=utf-8'}
const port = Number(process.env.PORT || 4174)
http.createServer((req,res)=>{
	let name
	try {name=decodeURIComponent(new URL(req.url,'http://localhost').pathname)} catch {return res.writeHead(400).end()}
	if (name==='/') name='/index.html'
	const file=path.resolve(__dirname,'.'+name)
	const mime=types[path.extname(file)]
	if(!file.startsWith(__dirname+path.sep)||!mime) return res.writeHead(404).end()
	if(name==='/index.html'){
		res.writeHead(200,{'Content-Type':mime,'Cache-Control':'no-cache'})
		return res.end(fs.readFileSync(file,'utf8').replace('</body>',()=>packSounds()+'</body>'))
	}
	fs.stat(file,(err,info)=>{
		if(err||!info.isFile())return res.writeHead(404).end()
		res.writeHead(200,{'Content-Type':mime,'Content-Length':info.size,'Cache-Control':name.endsWith('.glb')?'max-age=86400':'no-cache'})
		fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res)
	})
}).listen(port,'::1',()=>console.log('Meridian at http://localhost:'+port))

