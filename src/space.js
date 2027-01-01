import * as T from 'three'
export function randomSource(seed){
	return ()=>((seed=Math.imul(1664525,seed)+1013904223|0)>>>0)/4294967296
}
const vertexShader=`
varying vec2 v;
void main(){ v=uv; gl_Position=vec4(position.xy,1.,1.); }`
const noiseGLSL=`
uniform sampler2D noiseTex;
varying vec2 v;
float noise2d(vec2 p){return texture2D(noiseTex,(p+.5)/256.).r;}
float fbm(vec2 p){
	float f=0., a=.51;
	for(int i=0;i<9;i++){f+=a*noise2d(p);p=mat2(.80,-.60,.60,.80)*p*2.09+2.11;a*=.505;}
	return f;
}
`
// The red and green channels hold separate cloud fields, blue holds stellar granulation.
const bakeShader=noiseGLSL+`
void main(){
	vec2 p=v*vec2(7.3,4.6);
	vec2 w=vec2(fbm(p*.8),fbm(p*.8+13.35))-.5;
	vec2 q=p+2.6*w;
	float a=fbm(q+fbm(1.65*q)*.93);
	float b=fbm(q*1.2+12.5+w*2.1);
	vec2 z=p*5.;
	float c=fbm(z+vec2(fbm(z),fbm(z+4.8))*2.1);
	gl_FragColor=vec4(a,b,c,1.);
}`
const skyShader=noiseGLSL+`
uniform vec2 course, bubble;
uniform sampler2D cloud;
uniform float time, aspect, warp, seed;
uniform int systemId;
vec3 palette(vec3 c){
	if(systemId==1)return c.bgr*vec3(.66,.95,1.18)+vec3(.02,.12,.14)*c.r;
	if(systemId==2)return vec3(c.r*.82+c.g*.13,c.g*.63,c.b+.68*c.r);
	return c;
}
void main(){
	vec2 p=(v-.5)*vec2(aspect,1.);
	vec2 uv=p*vec2(.28,.45)+.5+seed*vec2(.183,.351);
	vec3 n=texture2D(cloud,uv).rgb;
	float a=n.r,b=n.g;
	float d=p.y-.18*p.x+.22*sin(2.8*p.x+.35)+.32*(b-.5);
	float lane=exp(-abs(d+.03)*4.);
	float f=pow(max(0.,a+.35*b-.32),2.)*(.32+lane*2.8);
	vec3 col=vec3(.009,.016,.041)+vec3(.08,.12,.24)*pow(b,2.);
	col+=vec3(.15,.25,.5)*f+vec3(.32,.74,.88)*pow(max(f-.36,0.),1.8)*.65;
	col+=vec3(.17,.045,.19)*smoothstep(.31,.8,b)*lane;
	col*=.32+.94*smoothstep(.15,.67,a);
	vec2 pos=p-vec2(aspect*.311,.53);
	float l=length(pos)/.398;
	float edge=l-1.;
	float halo=exp(-max(0.,edge)*2.6);
	float dust=smoothstep(-.39,.41,p.x+p.y*.85+(a-.5)*1.25);
	vec3 gas=vec3(.72,.135,.032)*pow(max(0.,b+.54*a-.34),1.7)*1.6;
	gas+=vec3(.76,.36,.10)*pow(max(0.,b+a-.9),2.);
	col=mix(col,col*vec3(.6,.3,.36)+palette(gas),dust);
	col+=palette(vec3(.56,.117,.012)*halo*(.34+1.6*n.g)+vec3(.36,.06,.01)*exp(-max(0.,edge)*7.));
	if(l<1.36){
		vec2 dir=pos/max(length(pos),.0001);
		vec2 s=pos/.398/(1.+sqrt(max(0.,1.-l*l))*.62);
		float mag=texture2D(cloud,.5+s*.41+vec2(time*.001,0.)).r;
		vec3 sw=texture2D(cloud,.5+s*.26+mag*.037-vec2(time*.0013,0.)).rgb;
		float fil=texture2D(cloud,.5+s*.429+sw.g*.055).b;
		float grain=noise2d(s*285.+mag*14.);
		float lava=sw.b*.6+mag*.29+fil*.46+grain*.17-.31;
		float hot=smoothstep(.28,.91,lava+pow(min(l,1.),6.)*.33);
		vec3 sun=vec3(.74,.051,.008)+vec3(.45,.29,.018)*hot+vec3(.7,.58,.16)*pow(hot,4.);
		sun+=vec3(.5,.57,.24)*pow(min(l,1.),39.);
		float t=texture2D(cloud,dir*.38+vec2(time*.002,0.)+pos*.083).b;
		float flame=texture2D(cloud,dir*.64+pos*.375+t*.062).b;
		float plume=max(0.,t+flame-.78)*.085;
		float rim=1.-smoothstep(-.007,.004,edge-plume*.21);
		col+=palette(vec3(1.,.48,.044)*(exp(-abs(edge)*24.)*.72+exp(-abs(edge)*7.)*plume*7.));
		col+=palette(vec3(.88,.29,.008)*smoothstep(.4,1.,plume/(abs(edge)+.002)));
		col=mix(col,palette(sun),rim);
	}
	col*=1.-.30*dot(v-.5,v-.5)*1.7;
	if(warp>0.){
		vec2 z=vec2(dot(p,course),dot(p,vec2(-course.y,course.x)));
		float h=length(vec2(max(0.,z.x-bubble.x),z.y));
		float rip=noise2d(vec2(z.x*6.+time*9.,z.y*47.))*.022;
		float pulse=abs(h-bubble.y+.02*min(0.,z.x)+rip-.011);
		vec3 slip=vec3(.047,.105,.24)+vec3(.3,.55,.97)*noise2d(vec2(z.x+time*5.,z.y*50.))*.5;
		slip+=vec3(.36,.70,1.)*exp(-pulse*39.)+vec3(.35,.20,.69)*exp(-pulse*13.);
		float st=noise2d(vec2(z.x*3.+time*10.,floor(z.y*590.)));
		slip+=vec3(.8,.9,1.)*smoothstep(.875,.998,st);
		col=mix(col,slip,warp);
	}
	gl_FragColor=vec4(col,1.);
}`
export function space(renderer,scene){
	const rng=randomSource(4003)
	const pixels=Uint8Array.from({length:256*256},()=>rng()*256)
	const noiseTex=new T.DataTexture(pixels,256,256,T.RedFormat)
	noiseTex.wrapS=noiseTex.wrapT=T.RepeatWrapping
	noiseTex.minFilter=noiseTex.magFilter=T.LinearFilter
	noiseTex.needsUpdate=true
	const plane=new T.PlaneGeometry(2,2)
	const target=new T.WebGLRenderTarget(2048,1280,{wrapS:T.MirroredRepeatWrapping,wrapT:T.MirroredRepeatWrapping})
	const uniforms={noiseTex:{value:noiseTex},cloud:{value:null},time:{value:0},aspect:{value:1},warp:{value:0},course:{value:new T.Vector2(1,0)},bubble:{value:new T.Vector2(.012,.132)},systemId:{value:0},seed:{value:0}}
	const bake=new T.Mesh(plane,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:bakeShader}))
	bake.frustumCulled=false
	renderer.setRenderTarget(target)
	renderer.render(bake,new T.Camera())
	renderer.setRenderTarget(null)
	bake.material.dispose()
	uniforms.cloud.value=target.texture
	const sky=new T.Mesh(plane,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:skyShader,depthWrite:false,depthTest:false}))
	sky.frustumCulled=false
	sky.renderOrder=-100
	scene.add(sky)
	return uniforms
}

export function belt(scene){
	const rand=randomSource(582)
	// Each instance samples one position on a linear, two-texel opacity ramp.
	// This keeps the stock lighting and leaves the rock transforms immutable.
	const ramp=new T.DataTexture(new Uint8Array([0,0,0,255,255,255,255,255]),2,1)
	ramp.minFilter=ramp.magFilter=T.LinearFilter
	ramp.needsUpdate=true
	const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.96,flatShading:true,
		alphaMap:ramp,transparent:true,alphaTest:.004})
	const field=new T.Group()
	scene.add(field)
	const rocks=[],batches=[]
	for(let k=0;k<8;k++){
		const geo=new T.IcosahedronGeometry(1,k<4?14:5)
		const attr=geo.attributes.position, colors=[]
		const sx=.63+rand()*.64, sy=.56+rand()*.53
		for(let i=0;i<attr.count;i++){
			const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i)
			let v=0
			for(let j=1;j<6;j++){
				const h=2**j
				v+=Math.sin(h*x*1.6+k)*Math.sin(h*y*1.9+x)*Math.cos(h*z*1.8-y+k)*.56/h
			}
			const r=1+v+.075*Math.sin(x*4+k+z*6)
			attr.setXYZ(i,x*r*sx,y*r*sy,z*r)
			const shade=Math.max(.018,.073+v*.31+.029*Math.sin(x*53+y*14)*Math.cos(z*71))
			colors.push(shade,shade*.86,shade*.84)
		}
		geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
		const count=k<4?30:170
		const fade=new T.InstancedBufferAttribute(new Float32Array(count*2),2)
		fade.setUsage(T.DynamicDrawUsage)
		geo.setAttribute('uv',fade)
		const mesh=new T.InstancedMesh(geo,material,count)
		mesh.renderOrder=-10
		field.add(mesh)
		const belts=[];batches.push({mesh,belts})
		const m=new T.Object3D()
		for(let i=0;i<count;i++){
			const a=rand()*Math.PI*2, radius=(42+rand()*320)*2.5
			let x=Math.cos(a)*radius,z=Math.sin(a)*radius,y=-rand()*38-10
			let size=(k<4?1.2+rand()**3*6:.2+rand()**3*1.8)
			if(i<9){
				x=(rand()-.5)*228*2.5;z=(rand()-.5)*184*2.5;y=-rand()*52-14
			}
			if(k<4&&i===0)[x,y,z,size]=[[-58*2.5,4,16*2.5,6.8],[44*2.5,-8,24*2.5,5.5],[-14*2.5,-24,-61*2.5,3.7],[69*2.5,5,-2*2.5,4.2]][k]
			if(Math.abs(x)<26&&Math.abs(z*.82-y*.57)<22)y-=47
			m.position.set(x,Math.min(y,-11-size*1.9),z);m.scale.setScalar(size)
			m.rotation.set(rand()*5,rand()*6,rand()*5);m.updateMatrix()
			mesh.setMatrixAt(i,m.matrix)
			fade.setXY(i,.75,.5)
			const rock={x,y:m.position.y,z,size,large:k<4,factor:1}
			belts.push(rock)
			if(rock.large)rocks.push(rock)
		}
	}
	// Keep the orbit physically empty and the line of sight clear even when
	// camera parallax would bring a foreground asteroid over the planet.
	const ray=new T.Vector3(),delta=new T.Vector3()
	let last=null,cx,cz
	function clearOrbit(game,camera){
		const eye=camera.position
		if(last===game.bodies&&cx===eye.x&&cz===eye.z)return
		last=game.bodies;cx=eye.x;cz=eye.z
		rocks.length=0
		const zones=game.bodies.map(body=>{
			const offset=new T.Vector3().subVectors(body,eye)
			return {body,offset,distance:offset.length()}
		})
		for(const {mesh,belts} of batches){
			const fade=mesh.geometry.attributes.uv
			let dirty=false
			for(let i=0;i<belts.length;i++){
				const rock=belts[i]
				let opacity=1
				ray.subVectors(rock,eye)
				const range=ray.length()
				ray.divideScalar(range)
				for(const {body,offset,distance} of zones){
					const padding=rock.size*2
					if(Math.hypot(rock.x-body.x,rock.z-body.z)<body.radius+padding+12){opacity=0;break}
					const along=ray.dot(offset)
					if(along<=0)continue
					const gap=delta.copy(offset).addScaledVector(ray,-along).length()-body.radius-padding*distance/range-3
					opacity=Math.min(opacity,T.MathUtils.smoothstep(gap,0,18))
				}
				if(rock.large&&opacity>.25)rocks.push(rock)
				if(opacity===rock.factor)continue
				rock.factor=opacity;dirty=true
				fade.setX(i,.25+.5*opacity)
			}
			if(dirty)fade.needsUpdate=true
		}
	}
	return {field,rocks,clearOrbit,batches}
}

export function starlight(scene,uniforms){
	const rng=randomSource(713)
	const geo=new T.BufferGeometry()
	const coords=Float32Array.from({length:8700},()=>rng())
	geo.setAttribute('position',new T.BufferAttribute(coords,3))
	const stars=new T.Points(geo,new T.ShaderMaterial({
		uniforms,depthWrite:false,transparent:true,blending:T.AdditiveBlending,
		vertexShader:`
		uniform float aspect;
		varying float light;
		void main(){
			vec2 p=position.xy-.5;
			
			float l=length((p-vec2(.311,.53))*vec2(aspect,1.));
			light=smoothstep(.405,.52,l)*(.18+.8*pow(position.z,3.));
			gl_Position=vec4(p*2.,.99999,1.);
			gl_PointSize=1.1+pow(position.z,16.)*2.4;
		}`,
		fragmentShader:`varying float light; void main(){
			gl_FragColor=vec4(.82,.92,1.,light*(1.-smoothstep(.05,.51,length(gl_PointCoord-.5))));
		}`
	}))
	stars.frustumCulled=false
	stars.renderOrder=-60
	scene.add(stars)
	return stars
}
