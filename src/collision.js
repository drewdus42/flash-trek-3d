import {displaySize,stationSize} from './catalog.js'

// Sample the horizontal silhouette once in the model's aligned flight pose.
// Store only the outer vertices, shared by all instances of a class.
const profiles=new Map()
export function measureHull(id,root,sourceLength){
	if(profiles.has(id))return
	root.updateMatrixWorld(true)
	const scale=displaySize(id)/sourceLength
	const rays=Array.from({length:32},(_,i)=>({
		x:Math.cos(i*Math.PI/16),z:Math.sin(i*Math.PI/16),distance:-Infinity
	}))
	root.traverse(mesh=>{
		if(!mesh.isMesh||!mesh.visible)return
		const p=mesh.geometry.attributes.position,m=mesh.matrixWorld.elements
		for(let i=0;i<p.count;i++){
			const u=p.getX(i),v=p.getY(i),w=p.getZ(i)
			const x=(m[0]*u+m[4]*v+m[8]*w+m[12])*scale
			const z=(m[2]*u+m[6]*v+m[10]*w+m[14])*scale
			for(const r of rays){
				const d=x*r.x+z*r.z
				if(d>r.distance){r.distance=d;r.px=x;r.pz=z}
			}
		}
	})
	const points=[]
	for(const {px:x,pz:z} of rays){
		if(!points.some(p=>Math.hypot(x-p.x,z-p.z)<.001))points.push({x,z})
	}
	if(points.length>=3)profiles.set(id,profile(points))
}
function profile(points){
	return {points,radius:Math.max(...points.map(p=>Math.hypot(p.x,p.z)))}
}
const discs=new Map()
function disc(radius){
	if(!discs.has(radius))discs.set(radius,profile(Array.from({length:32},(_,i)=>({
		x:Math.cos(i*Math.PI/16)*radius,z:Math.sin(i*Math.PI/16)*radius
	}))))
	return discs.get(radius)
}
const rotated=new WeakMap()
export function footprint(body,id=body.type){
	const shape=body.kind==='mine'?disc(1.6):profiles.get(id)??disc(body.kind==='station'?stationSize(id)/2:displaySize(id)/2)
	let outline=rotated.get(body)
	if(outline?.shape!==shape){
		outline={body,shape,radius:shape.radius,points:shape.points.map(()=>({x:0,z:0}))}
		rotated.set(body,outline)
	}
	const angle=body.angle||0
	if(outline.angle!==angle){
		const c=Math.cos(angle),s=Math.sin(angle)
		for(let i=0;i<shape.points.length;i++){
			const p=shape.points[i],q=outline.points[i]
			q.x=c*p.x+s*p.z;q.z=c*p.z-s*p.x
		}
		outline.angle=angle
	}
	return outline
}
// Test both sets of edge normals and return the shortest separation vector.
export function contact(a,b){
	const dx=a.body.x-b.body.x,dz=a.body.z-b.body.z
	if(dx*dx+dz*dz>=(a.radius+b.radius)**2)return null
	let depth=Infinity,x=0,z=0
	for(const poly of [a.points,b.points]){
		let prev=poly.at(-1)
		for(const p of poly){
			const u=p.z-prev.z,v=prev.x-p.x,len=Math.hypot(u,v)
			prev=p
			let loA=Infinity,hiA=-Infinity,loB=Infinity,hiB=-Infinity
			for(const q of a.points){
				const d=q.x*u+q.z*v
				loA=Math.min(loA,d);hiA=Math.max(hiA,d)
			}
			for(const q of b.points){
				const d=q.x*u+q.z*v
				loB=Math.min(loB,d);hiB=Math.max(hiB,d)
			}
			const offset=dx*u+dz*v,pos=hiB-loA-offset,neg=hiA+offset-loB
			if(pos<=0||neg<=0)return null
			const overlap=Math.min(pos,neg)/len
			if(overlap<depth){
				depth=overlap
				const k=(pos<neg?1:-1)*(depth+.001)/len
				x=u*k;z=v*k
			}
		}
	}
	return {x,z}
}

// Clip the center-bound weapon segment against the target's hull edges.
// Beams reach the surface immediately. Torpedoes travel one step at a time.
export function hullImpact(source,target,step=Infinity,id=target.type){
	const dx=source.x-target.x,dz=source.z-target.z,d=Math.hypot(dx,dz)
	const {points,radius}=footprint(target,id)
	if(d>radius+step)return null
	let k=1
	let prev=points.at(-1)
	for(const p of points){
		const nx=p.z-prev.z,nz=prev.x-p.x
		const dot=dx*nx+dz*nz
		if(dot>0)k=Math.min(k,(prev.x*nx+prev.z*nz)/dot)
		prev=p
	}
	if(d*(1-k)>step+1e-7)return null
	return {x:target.x+dx*k,z:target.z+dz*k}
}
