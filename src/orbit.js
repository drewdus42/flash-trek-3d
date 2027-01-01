import * as T from 'three'
import {mergeGeometries} from '../vendor/three/utils/BufferGeometryUtils.js'
import {worlds} from './galaxy.js'


// Reusable modular station silhouettes. Merge each material batch into one draw.
const stations=new Map()
export function station(style){
	if(stations.has(style))return stations.get(style).clone()
	const group=new T.Group(),batches=[[],[],[],[],[]]
	function add(g,i,x,y,z,ry=0,rx=0,rz=0){
		g.rotateX(rx);g.rotateZ(rz);g.rotateY(ry);g.translate(x,y,z)
		batches[i].push(g)
	}
	function pillar(top,bottom,h,y,i=0,x=0,z=0){
		add(new T.CylinderGeometry(top,bottom,h,32),i,x,y,z)
	}
	function hoop(radius,width,y,i){
		add(new T.TorusGeometry(radius,width,10,96),i,0,y,0,0,Math.PI/2)
	}
	const count=[6,8,5][style]
	const r=[15,11,13][style]
	hoop(r,.92,0,0);hoop(r,.82,-.9,1);hoop(r+.78,.10,.36,2)
	hoop(r-1.08,.23,.25,1);hoop(r*.53,.62,.2,1);hoop(r*.54,.055,.86,3)
	pillar(2,2.8,12,-1,1);pillar(4.2,3,2.5,1);pillar(3.6,4.5,1.3,2.85)
	pillar(3.75,3.76,.22,3.2,2);pillar(1.7,2.8,2.7,4.5);pillar(.17,.37,4,7.6,1)
	pillar(.21,.21,.38,9.7,3);pillar(.7,1.55,3,-8,0)
	if(style===1){pillar(6.9,4.7,4,4);pillar(5.8,7,1.6,6.7,1);hoop(6.6,.16,6.5,2)}
	for(let i=0;i<count;i++){
		const a=i*Math.PI*2/count,s=Math.sin(a),c=Math.cos(a)
		const box=(w,h,l,d,y,m,tilt=0)=>add(new T.BoxGeometry(w,h,l),m,d*s,y,d*c,a,tilt)
		box(1,.98,r-1,r*.5,0,0);box(.36,.22,r-1,r*.5,.5,1)
		box(1.6,1.6,3.4,r-.6,.3,1);box(1.15,.18,2.5,r-.35,1.17,0)
		box(.84,.32,.3,r+1.2,.25,2)
		if(style===0||i%2===0){
			const side=style===0&&i%2?-1:1
			box(1.24,8,1.4,r-1.35,3.35*side,0,-side*.39)
			box(.86,2.4,1,r-3,7.76*side,1,-side*.28)
			box(.66,.28,.73,r-3.32,8.84*side,3)
		}
		for(let j=1;j<15;j++){
			const t=a+Math.PI*2*j/(count*15)
			add(new T.BoxGeometry(.23,.115,.08),j%4?2:4,Math.sin(t)*(r+.92),0,Math.cos(t)*(r+.92),t)
		}
	}
	const colors=[style===0?0x988371:0x8194a3,0x24374a,0x80eaff,0xff6536,0xffdf98]
	batches.forEach((batch,i)=>{
		const mat=i<2?new T.MeshStandardMaterial({color:colors[i],metalness:.44,roughness:.56}):new T.MeshBasicMaterial({color:colors[i]})
		group.add(new T.Mesh(mergeGeometries(batch),mat))
	})
	stations.set(style,group)
	return group.clone()
}

const globe=new T.SphereGeometry(1,72,48)
const vertexShader=`
varying vec3 local,normalV,eye;
void main(){
	local=position;
	normalV=normalMatrix*normal;
	vec4 pos=modelViewMatrix*vec4(position,1.);
	eye=-pos.xyz;
	gl_Position=projectionMatrix*pos;
}`
const planetShader=`
varying vec3 local,normalV,eye;
uniform vec3 land;
uniform float seed,clock,moon,dry;
uniform sampler2D cloud;
void main(){
	vec3 n=normalize(normalV),v=normalize(eye),q=normalize(local);
	vec3 w=pow(abs(q),vec3(4.));
	w/=dot(w,vec3(1.));
	vec3 p=q*.44+vec3(seed*.27,.45,.48);
	vec3 a=texture2D(cloud,p.xy).rgb*w.z+texture2D(cloud,p.zy).rgb*w.x+texture2D(cloud,p.xz).rgb*w.y;
	float relief=a.x*.63+a.y*.28+a.z*.09;
	float coast=smoothstep(.497,.512,relief);
	vec3 rock=land*(.64+1.8*(a.z-.35)+.35*a.x);
	vec3 sea=mix(vec3(.006,.04,.15),vec3(.045,.31,.49),smoothstep(.24,.525,relief));
	vec3 surface=mix(sea,rock,max(coast,dry));
	float ice=smoothstep(.77,.98,abs(q.y)+.19*(a.z-.45));
	float vapor=smoothstep(.51,.79,a.y+.18*(a.z-.47)+.04*sin(q.z*43.+clock*.05));
	surface=mix(surface,vec3(.81,.9,1.),max(ice*(1.-dry),vapor*.85)*(1.-moon));
	float lit=dot(n,normalize(vec3(.73,.61,.29)));
	float limb=pow(1.-max(dot(n,v),0.),2.6);
	vec3 atm=mix(vec3(.18,.64,1.),land,dry*.84);
	vec3 color=surface*(.065+.95*smoothstep(-.12,.72,lit));
	color+=atm*limb*(1.2+lit)*(.9-.76*moon);
	color+=vec3(1.,.57,.14)*smoothstep(.79,.92,a.z)*coast*(1.-moon)*(1.-smoothstep(-.35,.08,lit));
	gl_FragColor=vec4(color,1.);
}`
export function planet(body,id,sky){
	const secondary=body.slot===1
	const terrain=secondary?(id===5?'#dfa370':'#9a98a2'):worlds[id]
	const mesh=new T.Mesh(globe,new T.ShaderMaterial({
		uniforms:{land:{value:new T.Color(terrain).convertLinearToSRGB()},seed:{value:id+body.slot*8},clock:sky.time,
			cloud:sky.cloud,moon:{value:+secondary},dry:{value:+(secondary||[1,5,6,10,13].includes(id))}},
		vertexShader,fragmentShader:planetShader
	}))
	mesh.scale.setScalar(body.radius)
	return mesh
}
const shellShader=`
varying vec3 local,normalV,eye;
uniform float energy,age;
uniform vec3 source,tint;
void main(){
	vec3 n=normalize(normalV),v=normalize(eye);
	float edge=pow(1.-max(0.,dot(n,v)),2.7);
	float r=distance(normalize(local),source);
	float wave=exp(-14.*abs(r-age*2.2));
	float flash=(wave+exp(-r*2.7)*2.)*(1.-smoothstep(.15,1.,age));
	gl_FragColor=vec4(tint+flash*.44,energy*(.014+edge*.27+flash*.68));
}`
export function addShield(ship,id){
	const [x,y,z]=ship.userData.extents,length=ship.userData.size
	const shield=new T.Mesh(globe,new T.ShaderMaterial({vertexShader,fragmentShader:shellShader,
		uniforms:{energy:{value:0},age:{value:1},source:{value:new T.Vector3()},tint:{value:new T.Color()}},
		transparent:true,depthWrite:false,blending:T.AdditiveBlending}))
	shield.scale.set(Math.max(x*.68,length*.19),Math.max(y*.72,length*.21),Math.max(z*.65,length*.25))
	shield.renderOrder=3;ship.add(shield)
	ship.userData.shield=shield
}
export function shields(ship,t,enabled,player){
	const mesh=ship.userData.shield
	mesh.visible=enabled&&(t.shield>0||t.hit>0&&t.absorbed>0)
	if(!mesh.visible)return
	const u=mesh.material.uniforms
	u.energy.value=player?1:t.hit>0?1:.35
	u.age.value=t.absorbed?1-t.hit/.65:1
	const angle=t.impact||0
	u.source.value.set(Math.sin(angle),.14,Math.cos(angle)).normalize()
	u.tint.value.set(t.hostile?0xff6242:0x329cff)
}
const cone=new T.CylinderGeometry(1.3,.14,1,24,1,true)
const up=new T.Vector3(0,1,0),axis=new T.Vector3()
export function tractor(){
	const mesh=new T.Mesh(cone,new T.ShaderMaterial({
		uniforms:{time:{value:0}},transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending,
		vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
		fragmentShader:`varying vec2 v;uniform float time;
		void main(){float band=pow(.5+.5*sin(v.y*47.+time*14.),10.);
		gl_FragColor=vec4(.15,.74,1.,.11+.28*band+.16*pow(.5+.5*sin(v.x*75.398),10.));}`
	}))
	mesh.renderOrder=4
	return mesh
}
export function pull(mesh,p,t,time){
	axis.set(t.x-p.x,0,t.z-p.z)
	mesh.scale.y=axis.length()
	mesh.position.set((p.x+t.x)/2,0,(p.z+t.z)/2)
	mesh.quaternion.setFromUnitVectors(up,axis.normalize())
	mesh.material.uniforms.time.value=time
}
