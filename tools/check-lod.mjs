// Compare projected triangle coverage in the game's normal flight view.
// No rendering context or external dependencies required.
import {readFileSync,readdirSync} from 'node:fs'
import assert from 'node:assert/strict'
import {Matrix4,Vector3,Quaternion} from '../vendor/three/three.core.min.js'

function readModel(file){
	const bytes=readFileSync(file),size=bytes.readUInt32LE(12)
	const gltf=JSON.parse(bytes.subarray(20,20+size))
	function accessor(i){
		const a=gltf.accessors[i],v=gltf.bufferViews[a.bufferView]
		const ctor={5126:Float32Array,5123:Uint16Array,5125:Uint32Array,5121:Uint8Array}[a.componentType]
		const n={VEC3:3,SCALAR:1}[a.type],stride=v.byteStride/ctor.BYTES_PER_ELEMENT||n
		const base=bytes.byteOffset+28+size+(a.byteOffset||0)+(v.byteOffset||0)
		const data=new ctor(bytes.buffer,base,(a.count-1)*stride+n)
		return {data,stride,count:a.count}
	}
	const parts=[]
	let triangles=0
	const lo=new Vector3(Infinity,Infinity,Infinity),hi=lo.clone().negate()
	function walk(id,parent){
		const n=gltf.nodes[id]
		const mat=n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(
			new Vector3(...n.translation||[]),new Quaternion(...n.rotation||[]),new Vector3(...n.scale||[1,1,1]))
		mat.premultiply(parent)
		if(n.mesh!=null)for(const p of gltf.meshes[n.mesh].primitives){
			if(p.mode!=null&&p.mode!==4)continue
			const {data,stride,count}=accessor(p.attributes.POSITION)
			const index=accessor(p.indices).data
			const coords=new Float32Array(count*3),v=new Vector3()
			for(let j=0;j<count;j++){
				v.fromArray(data,j*stride).applyMatrix4(mat)
				lo.min(v);hi.max(v);v.toArray(coords,j*3)
			}
			parts.push({coords,index});triangles+=index.length/3
		}
		for(const c of n.children||[])walk(c,mat)
	}
	for(const root of gltf.scenes[gltf.scene??0].nodes)walk(root,new Matrix4())
	return {parts,lo,hi,triangles,bytes:bytes.length}
}
const width=448
function project(model,center,factor,angle){
	const mask=new Uint8Array(width*width)
	const s=Math.sin(angle),c=Math.cos(angle)
	for(const {coords,index} of model.parts){
		const xy=new Float32Array(coords.length/3*2)
		for(let j=0,k=0;j<coords.length;j+=3){
			xy[k++]=width/2+(coords[j]-center.x)*factor
			xy[k++]=width/2+((coords[j+2]-center.z)*c-(coords[j+1]-center.y)*s)*factor
		}
		for(let n=0;n<index.length;n+=3){
			const a=2*index[n],b=2*index[n+1],d=2*index[n+2]
			const ax=xy[a],ay=xy[a+1],bx=xy[b],by=xy[b+1],dx=xy[d],dy=xy[d+1]
			const x0=Math.ceil(Math.min(ax,bx,dx)),x1=Math.floor(Math.max(ax,bx,dx))
			const y0=Math.ceil(Math.min(ay,by,dy)),y1=Math.floor(Math.max(ay,by,dy))
			for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
				const u=(bx-ax)*(y-ay)-(by-ay)*(x-ax)
				const v=(dx-bx)*(y-by)-(dy-by)*(x-bx)
				const w=(ax-dx)*(y-dy)-(ay-dy)*(x-dx)
				if((u>=0&&v>=0&&w>=0)||(u<=0&&v<=0&&w<=0))mask[y*width+x]=1
			}
		}
	}
	return mask
}
for(const file of readdirSync('assets/models/runtime/Federation').filter(f=>f.endsWith('.glb'))){
	const source=readModel('assets/models/wholock/Federation/'+file)
	const lod=readModel('assets/models/runtime/Federation/'+file)
	assert(lod.bytes<source.bytes&&lod.triangles<source.triangles,file)
	const size=source.hi.clone().sub(source.lo)
	const ratios=lod.hi.clone().sub(lod.lo).divide(size)
	assert(ratios.toArray().every(x=>Math.abs(1-x)<.01),file+' dimensions')
	const center=source.hi.clone().lerp(source.lo,.5)
	const scale=width*.94/size.length()
	const matches=[0,Math.atan2(58.6,81),Math.PI/2].map(angle=>{
		const a=project(source,center,scale,angle),b=project(lod,center,scale,angle)
		let union=0,both=0
		for(let i=0;i<a.length;i++){union+=a[i]|b[i];both+=a[i]&b[i]}
		return +(100*both/union).toFixed(2)
	})
	console.log(file,matches)
	if(!matches.every(value=>value>90)){
		console.error(file+' silhouette mismatch');process.exitCode=1
	}
}
