import {displaySize,stationSize,METRES} from './catalog.js'
import {campaign,missionTarget,objective} from './operations.js'
import {hullImpact} from './collision.js'
import {dist,clamp,MAP_SCALE} from './simulation.js'
const $=s=>document.querySelector(s)
const tau=Math.PI*2,cyan='#87e3ff',red='#ff7566',gold='#ffc360'
import {range as distance} from './menus.js'
const text=(id,str)=>{const el=$(id);if(el.textContent!==str)el.textContent=str}
function line(c,x,y,a,b,color,width=1){
	c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.lineWidth=width;c.strokeStyle=color;c.stroke()
}
function ring(c,x,y,r,color,width=1,start=0,end=tau){
	c.beginPath();c.arc(x,y,r,start,end);c.strokeStyle=color;c.lineWidth=width;c.stroke()
}
function dot(c,x,y,r,color){
	c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill()
}
function label(c,str,x,y,size,color){
	c.save();c.font='650 '+size+'px Archivo, Arial';c.textAlign='center';c.letterSpacing='1.5px'
	c.shadowColor='#030918';c.shadowBlur=5;c.fillStyle=color;c.fillText(str,x,y);c.restore()
}
function triangle(c,x,y,angle,size,color){
	c.save();c.translate(x,y);c.rotate(angle)
	c.beginPath();c.moveTo(0,-size);c.lineTo(size*.7,size*.85);c.lineTo(0,size*.5);c.lineTo(-size*.7,size*.85);c.closePath()
	c.fillStyle=color;c.fill();c.restore()
}
function fit(c,w,h){
	const ratio=Math.min(2,devicePixelRatio)
	if(c.canvas.width!==Math.round(w*ratio)||c.canvas.height!==Math.round(h*ratio)){
		c.canvas.width=Math.round(w*ratio);c.canvas.height=Math.round(h*ratio)
	}
	c.setTransform(ratio,0,0,ratio,0,0);c.clearRect(0,0,w,h)
}
export function createHud(screen,rocks){
	const c=$('#overlay').getContext('2d'),r=$('#scan').getContext('2d')
	let effects=[]
	function effect(type,a,b,weaponType){
		if(type==='launch')return
		if(type==='beam')effects.push({a,b,weaponType,age:0,life:.145})
		else{
			for(let i=0;i<(type==='blast'?54:15);i++){
				const angle=Math.random()*tau,v=Math.random()*17
				effects.push({x:a.x,z:a.z,age:0,life:.25+Math.random()*.66,dx:Math.cos(angle)*v,dz:Math.sin(angle)*v})
			}
			effects.push({x:a.x,z:a.z,age:0,life:.65,flash:true})
		}
	}
	function radar(game,p){
		const size=$('#scan').clientWidth,m=size/2,scale=size/(400*MAP_SCALE)
		fit(r,size,size)
		r.save();r.translate(m,m)
		for(let i=-4;i<=4;i++){
			line(r,i*m/4,-m,i*m/4,m,'#678ca01c')
			line(r,-m,i*m/4,m,i*m/4,'#678ca01c')
		}
		r.setLineDash([3,4])
		for(let i=1;i<=3;i++)ring(r,0,0,m*i*.28,'#75b7dd50')
		r.setLineDash([])
		for(const t of rocks)ring(r,(t.x-p.x)*scale,(t.z-p.z)*scale,1+t.size*.32,'#7793aa6b')
		for(const t of game.bodies){
			const bx=(t.x-p.x)*scale,by=(t.z-p.z)*scale
			const moon=t.slot===1
			const br=Math.max(moon?4.5:7.5,t.radius*scale)
			r.beginPath();r.arc(bx,by,br,0,tau)
			r.fillStyle=moon?'#e6cfa066':'#4eb3e855';r.fill()
			r.lineWidth=moon?1.3:1.8;r.strokeStyle=moon?'#ffe4a8':'#8ce0ff';r.stroke()
			if(size>=130)label(r,t.name.toUpperCase(),bx,by+br+9,7.5,moon?'#ffe4a8':'#b8ecff')
		}
		const dock=game.port
		if(dock){
			const sx=(dock.x-p.x)*scale,sy=(dock.z-p.z)*scale,col=game.offline?red:'#7ef2ff'
			r.save();r.translate(sx,sy);r.rotate(Math.PI/4)
			r.fillStyle=game.offline?'#ff5e4d66':'#4fd8ff55';r.fillRect(-5,-5,10,10)
			r.lineWidth=1.8;r.strokeStyle=col;r.strokeRect(-5,-5,10,10)
			r.restore()
			dot(r,sx,sy,1.8,'#ffffff')
			if(size>=130)label(r,'STATION',sx,sy+14,7.5,col)
		}
		if(game.target){
			const x=(game.target.x-p.x)*scale,y=(game.target.z-p.z)*scale
			ring(r,x,y,8,'#ffffffaf')
			if(game.auto)line(r,0,0,x,y,gold)
		}
		for(const t of game.enemies){
			const x=(t.x-p.x)*scale,y=(t.z-p.z)*scale
			triangle(r,x,y,Math.PI-t.angle,4,red)
			if(t===game.target)ring(r,x,y,7,red)
		}
		for(const t of game.drops)dot(r,(t.x-p.x)*scale,(t.z-p.z)*scale,2.5,t.kind==='mine'?red:gold)
		for(const t of game.allies){
			const x=(t.x-p.x)*scale,y=(t.z-p.z)*scale
			if(t.type===4){line(r,x-4,y,x+4,y,cyan,2);line(r,x,y-4,x,y+4,cyan,2)}
			else triangle(r,x,y,Math.PI-t.angle,4,cyan)
		}
		triangle(r,0,0,Math.PI-p.angle,7,'white')
		r.restore()
		label(r,'N',m,13,9,'#a4cee2')
	}
	function draw(game,zoom,dt,time,menu,warp){
		const p=game.player,w=innerWidth,h=innerHeight,m=w/2,n=h/2,scale=h*zoom/82.8
		fit(c,w,h)
		if(warp||menu)return
		text('#location',game.system.name)
		text('#sector',game.system.region+'   /   Day '+(game.save.turn+1))
		text('#repCount',String(game.save.reputation))
		text('#latCount',String(game.save.latinum||0))
		text('#order',game.mission)
		const order=objective(game.save),goal=missionTarget(game),local=order&&order.sector===game.save.sector
		const stage=campaign(game.save).stage
		const shortcut=!order?'Open log':
			!local&&stage!=='p_beat1'?'Plot course':
			!goal?'Open log':
			goal.disabled&&dist(goal,p)<=22?'Board [E]':
			goal.kind==='pod'&&goal.boardable&&dist(goal,p)<=28?'Board [E]':
			goal.kind==='station'&&game.nearDock?'Dock [F]':
			goal.kind==='mine'?(dist(goal,p)>28?'Target mine':'Fire on mine'):
			goal.kind==='world'&&dist(goal,p)<=goal.radius+20?'Away team':
			goal.kind==='pod'?'Intercept pod':goal.hostile?'Approach target':'Set course'
		text('#missionAction',shortcut)
		const ra=$('#redAlert');if(ra)ra.hidden=!game.redAlert
		const bh=$('#bombHud')
		if(bh){
			const bomb=game.bombFreighter
			if(bomb&&bomb.hp>0&&game.port){
				bh.hidden=false
				const dM=Math.round(dist(bomb,game.port)*25)
				text('#bombDist',dM+'m')
				const pct=clamp(100*(1-dist(bomb,game.port)/320),4,100)
				$('#bombBar').style.width=pct+'%'
			}else bh.hidden=true
		}
		// Prologue staged HUD highlight pulse
		$('#defense')?.classList.toggle('hud-pulse',stage==='p_beat4a'&&!game.shields)
		$('#power')?.classList.toggle('hud-pulse',stage==='p_beat4a')
		$('#laser')?.classList.toggle('hud-pulse',stage==='p_beat4b')
		$('#missile')?.classList.toggle('hud-pulse',stage==='p_beat4c')
		text('#progress',game.attacked?(game.offline?'Offline':Math.ceil(game.save.attacks[game.save.sector])+'%'):'')
		const sel=game.target||game.port||game.bodies[0]
		text('#team',sel.hostile?'Hostile':sel.kind||'Friendly')
		$('#team').style.color=sel.hostile?red:cyan
		text('#distance',distance(dist(sel,p)))
		text('#targetName',sel.name)
		text('#use',game.interaction)
		text('#track',game.auto?'Cancel':'Approach')
		text('#ammo',String(p.ammo))
		for(const [id,value] of [['shield',p.shield],['hull',p.hp]]){
			const pct=id==='shield'?value/game.maxShields*100:value
			text('#'+id+'Text',id==='shield'&&!game.shields?'DOWN':Math.ceil(pct)+'%')
			$('#'+id+'Bar').style.setProperty('--amount',(id==='shield'&&!game.shields?0:pct)+'%')
		}
		const st=game.shipStats
		$('#laser').hidden=!st.phasers.on
		$('#missile').hidden=!st.torpedoes.on||!game.maxAmmo
		$('#disruptor').hidden=!st.disruptors.on
		if(st.phasers.on){$('#laser').title=st.phasers.name+' (hold Space)';$('#laser i').style.width=p.energy+'%'}
		if(st.torpedoes.on&&game.maxAmmo){$('#missile').title=st.torpedoes.name+' (Q)';$('#missile i').style.width=(p.ammo?100*(1-Math.max(0,p.reload)/1.45):0)+'%'}
		if(st.disruptors.on){$('#disruptor').title=st.disruptors.name+' (3 / V)';$('#disruptor i').style.width=100*(1-Math.max(0,p.disruptorCd||0)/.65)+'%'}
		const alloc=game.powerAlloc,eff=game.effectivePower
		$('#defense').setAttribute('aria-pressed',String(game.shields))
		text('#shieldMode',game.scanning?'SCAN':game.shields?'SHD':'OFF')
		for(const [k,id] of [['s','#pwrS'],['w','#pwrW'],['e','#pwrE']]){
			const el=$(id)
			let html=''
			for(let i=0;i<3;i++)html+='<em class="'+(i<eff[k]?'on':i<alloc[k]&&(k!=='s'||game.shields)?'lost':'')+'"></em>'
			if(el.innerHTML!==html)el.innerHTML=html
		}
		$('#dock').hidden=!game.nearDock
		radar(game,p)
		const radius=clamp((displaySize(game.save.ship)*.5+4)*scale,54,Math.min(h*.31,w*.43))
		const heading=Math.atan2(Math.cos(p.angle)*.81,Math.sin(p.angle))
		for(const side of [0,Math.PI]){
			for(let i=-9;i<=9;i++){
				const angle=side+i*.027,l=i%5?5:10
				const cos=Math.cos(angle),sin=Math.sin(angle)
				line(c,m+cos*radius,n+sin*radius,m+cos*(radius+l),n+sin*(radius+l),'#c1edffad',1.4)
			}
			ring(c,m,n,radius-4,'#a8e7ff65',1,side-.24,side+.24)
		}
		triangle(c,m+(radius+7)*Math.cos(heading),n+(radius+7)*Math.sin(heading),heading+Math.PI/2,6,cyan)
		for(const t of game.contacts){
			const hostile=t.hostile,active=game.target===t,port=t.kind==='station',world=t.kind==='world',drop=t.kind&&!world&&!port
			const color=t.disabled?gold:hostile?red:drop||t.operation?gold:cyan
			let [x,y,depth]=screen(t)
			const len=dist(t,p),dim=port?stationSize(t.type):t.type!=null?displaySize(t.type):world?t.radius*1.7:3
			const rad=clamp(dim*scale*.58*100/Math.max(40,100-(t.z-p.z)*.586-(t.y||0)*.81),15,w*.2)
			if(depth>1||x<24||x>w-24||y<24||y>h-24){
				if(!active&&!port&&!drop&&!t.operation)continue
				const ang=Math.atan2((t.z-p.z)*.81,t.x-p.x)
				const ux=Math.cos(ang),uy=Math.sin(ang),rr=Math.min((m-26)/Math.abs(ux),(n-36)/Math.abs(uy))
				x=m+ux*rr;y=n+uy*rr
				triangle(c,x,y,ang+Math.PI/2,7,color)
				label(c,port?'DOCK':distance(len),clamp(x,42,w-42),y+(uy<0?20:-13),10,color)
				continue
			}
			if(t.kind==='mine'){
				ring(c,x,y,14+2*Math.sin(time*6),red,1.5)
				if(len<55)ring(c,x,y,scale*18,'#ff69487a',1.4)
				if(!active)label(c,'MINE',x,y-23,10,red)
			}
			if(t.kind==='beacon'){
				const color=({hunt:'#78ffbe',mines:red,pulse:'#c99bff',ion:'#86dbff',shear:'#f7b867'})[t.field]||gold
				const phase=game.field?.clock||0
				ring(c,x,y,22+3*Math.sin(time*4),color,1.2)
				for(let k=0;k<3;k++){
					const a=k*tau/3+time*(t.field==='hunt'?-2:1)
					ring(c,x,y,31+5*Math.sin(time*2+k),color,2,a,a+.8)
				}
				if(t.field==='pulse')ring(c,x,y,48*scale*(1-phase%8/8),color,1.5)
				
				if(t.field==='hunt')label(c,'TACHYON WAKE',x,y-44,10,color)
				if(game.scanTime>0&&game.marker===t)ring(c,x,y,28,cyan,3,-Math.PI/2,-Math.PI/2+tau*game.scanTime/6)
				if(len<36)ring(c,x,y,scale*20,'#9ff4ff40',1)
			}
			if(t===game.convoy&&game.field?.link){
				const dx=x-m,dy=y-n
				for(let i=0;i<7;i++){
					const f=(time*.7+i/7)%1
					dot(c,m+dx*f,n+dy*f,1.6,'#7feaffbb')
				}
			}
			if(t===game.convoy&&!active){
				label(c,t.name.toUpperCase(),x,y-rad-10,10,gold)
				line(c,x-25,y-rad-4,x+25,y-rad-4,'#071625',4)
				line(c,x-25,y-rad-4,x-25+50*t.hp/t.max,y-rad-4,gold,2)
				line(c,x-25,y-rad-1,x-25+50*t.shield/t.limit,y-rad-1,cyan,2)
			}
			if(world&&!active){
				label(c,t.name.toUpperCase(),x,clamp(y,32,h-28),10,'#c8dbef')
				continue
			}
			if(active){
				c.save();c.shadowColor='#130402';c.shadowBlur=4
				for(let i=0;i<4;i++){
					const a=i*Math.PI/2+Math.PI/4
					ring(c,x,y,rad,color,1.7,a-.19,a+.19)
				}
				const above=clamp(y-rad-8,36,h-26)
				label(c,t.disabled?'BOARD [E] · '+t.name.toUpperCase():t.name.toUpperCase(),x,above-9,w<760?10:12,t.disabled?gold:hostile?'#ff9886':'#cdf5ff')
				if(!t.kind){
					line(c,x-32,above,x+32,above,'#251e26',5)
					line(c,x-32,above+1,x-32+64*t.hp/t.max,above+1,color,2)
					line(c,x-32,above-2,x-32+64*t.shield/t.limit,above-2,cyan,2)
				}
				label(c,distance(len),x,y+rad+15,11,t.disabled?gold:hostile?'#ffb7a6':cyan)
				c.restore()
			}else if(port){
				const cy=y-rad*.92
				label(c,game.system.port.toUpperCase(),x,cy-12,11,'#c4f4ff')
				triangle(c,x,cy,Math.PI,5,cyan)
			}else if(drop&&t.kind!=='mine'){
				c.save();c.translate(x,y);c.rotate(Math.PI/4);c.strokeStyle=gold;c.strokeRect(-9,-9,18,18);c.restore()
			}else triangle(c,x,y-rad,Math.PI,5,color)
		}
		if(p.hit>0&&!p.absorbed){
			ring(c,m,n,radius,'rgba(255,98,66,'+p.hit+')',3)
			const grad=c.createRadialGradient(m,n,n*.6,m,n,Math.hypot(m,n))
			grad.addColorStop(0,'transparent');grad.addColorStop(1,'rgba(255,63,25,'+p.hit*1.6+')')
			c.fillStyle=grad;c.fillRect(0,0,w,h)
		}
		for(const f of effects){
			f.age+=dt
			c.globalAlpha=clamp(1-f.age/f.life,0,1)
			if(f.b){
				const a=f.a===p?{x:p.x+Math.sin(p.angle)*displaySize(game.save.ship)*.29,z:p.z+Math.cos(p.angle)*displaySize(game.save.ship)*.29}:f.a
				const impact=hullImpact(a,f.b,Infinity,f.b===p?game.save.ship:f.b.type)
				const [x,y]=screen(a),[u,v]=screen(impact)
				const wt=f.weaponType
				const col=wt==='polaron'?'#c76bff':wt==='cutting'?'#52ff66':wt==='particle'?'#ffbe3d':f.a===p?'#ff7628':'#66ff61'
				c.shadowBlur=14;c.shadowColor=col
				line(c,x,y,u,v,col,5);line(c,x,y,u,v,'#fffed4',2);dot(c,u,v,6,'white');c.shadowBlur=0
			}else if(f.flash){
				const [x,y]=screen(f),size=scale*(3+f.age*17)
				const g=c.createRadialGradient(x,y,0,x,y,size)
				g.addColorStop(0,'white');g.addColorStop(.26,'#ffb435');g.addColorStop(1,'#ff540000')
				dot(c,x,y,size,g);ring(c,x,y,size,'#ffb357',2)
			}else{
				const [x,y]=screen({x:f.x+f.dx*f.age,z:f.z+f.dz*f.age})
				line(c,x,y,x-f.dx*.55,y-f.dz*.55,'#ffce70',2)
			}
		}
		c.globalAlpha=1;effects=effects.filter(f=>f.age<f.life)
	}
	return {draw,effect,reset:()=>{effects=[]}}
}
