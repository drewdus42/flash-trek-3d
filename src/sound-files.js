// Non-musical effects listed by https://www.trekcore.com/audio/
export const effects={
	beam:'weapons/tng_phaser_clean.mp3',
	enemy:'weapons/tng_disruptor_clean.mp3',
	launch:'weapons/tng_torpedo_clean.mp3',
	blast:'explosions/largeexplosion1.mp3',
	impact:'explosions/smallexplosion1.mp3',
	warp:'warp/tng_warp_out1.mp3',
	arrival:'warp/tng_warp_exit.mp3',
	shield:'brig/forcefield_on.mp3',
	shieldHit:'explosions/shield_sizzle.mp3',
	hullHit:'explosions/tos_hullhit_1.mp3',
	hail:'computer/hailbeep_clean.mp3',
	transport:'transporters/tng_transporter1.mp3',
	scan:'tricorder/tng_tricorder1.mp3',
	tractor:'other/tng_tractor_clean.mp3',
	alert:'redalertandklaxons/tng_red_alert1.mp3',
	dock:'computer/input_ok_1_clean.mp3'
}
// File stems are the supplied filenames, including the original spellings.
export const extras={
	spawn:['new ship baught and spawn','New command'],
	beam2:['tng_phaser2_clean','Phaser II'],
	beam3:['tng_phaser3_clean','Phaser III'],
	weapons:['tng_weapons2_clean','Federation weapons'],
	klingonBeam:['kligon phaser','Klingon phaser'],
	disruptor:['klingon disrupter','Klingon disruptor'],
	klingonTorp:['klingon torpedo 1','Klingon torpedo'],
	romulanTorp:['romulan_torpedo','Romulan torpedo'],
	borgBeam:['borg_beam_clean','Borg beam'],
	borgPhaser:['borg_phaser_clean','Borg phaser'],
	borgTractor:['borg_tractor_beam','Borg tractor beam'],
	blast3:['largeexplosion3','Explosion III'],
	blast4:['largeexplosion4','Explosion IV'],
	impact2:['smallexplosion2','Impact II'],
	impact3:['smallexplosion3','Impact III'],
	tractor1:['tractor beam 1','Tractor lock'],
	federationAlert:['red alert federation','Federation red alert'],
	voyagerAlert:['red alert voyager','Voyager red alert'],
	intruder:['intruder alert','Intruder alert'],
	engine1:['ship hum 1','Ship hum I'],
	engine2:['ship hum 2','Ship hum II'],
	engine3:['ship hum 3','Ship hum III'],
	borgHum:['borg_engine_hum','Borg engine'],
	klingonCloak:['cloak_klingon','Klingon cloak'],
	klingonReveal:['decloak_birdofprey','Bird of Prey decloak'],
	romulanCloak:['cloak_romulan','Romulan cloak'],
	romulanReveal:['decloak_romulan','Romulan decloak']
}
export const channels=Object.keys(effects)
export const clipKeys=[...channels,...Object.keys(extras)]
export const clipLabel=k=>extras[k]?.[1]||k.replace(/([A-Z])/g,' $1').replace(/^./,c=>c.toUpperCase())
export function channelFor(file){
	const stem=file.toLowerCase().replace(/\.[^.]+$/,'').replace(/ *\(\d+\)$/,'')
	return clipKeys.find(k=>k.toLowerCase()===stem||extras[k]?.[0]===stem||effects[k]?.split('/').pop()===stem+'.mp3')
}
// Exact case-sensitive filenames in assets/audio/ for static web / GitHub Pages hosting.
export const bundledAudio={
	voyagerAlert:'Red alert voyager.mp3',engine1:'Ship hum 1.mp3',borgBeam:'borg_beam_clean.mp3',
	borgHum:'borg_engine_hum.mp3',borgPhaser:'borg_phaser_clean.mp3',borgTractor:'borg_tractor_beam.mp3',
	klingonCloak:'cloak_klingon.mp3',romulanCloak:'cloak_romulan.mp3',klingonReveal:'decloak_birdofprey.mp3',
	romulanReveal:'decloak_romulan.mp3',intruder:'intruder alert.mp3',klingonBeam:'kligon phaser.mp3',
	disruptor:'klingon disrupter.mp3',klingonTorp:'klingon torpedo 1.mp3',blast3:'largeexplosion3.mp3',
	blast4:'largeexplosion4.mp3',spawn:'new ship baught and spawn.mp3',federationAlert:'red alert federation.mp3',
	romulanTorp:'romulan_torpedo.mp3',shieldHit:'shield_sizzle.mp3',engine2:'ship hum 2.mp3',
	engine3:'ship hum 3.mp3',impact:'smallexplosion1.mp3',impact2:'smallexplosion2.mp3',
	impact3:'smallexplosion3.mp3',beam2:'tng_phaser2_clean.mp3',beam3:'tng_phaser3_clean.mp3',
	beam:'tng_phaser_clean.mp3',launch:'tng_torpedo_clean.mp3',weapons:'tng_weapons2_clean.mp3',
	tractor1:'tractor beam 1.mp3'
}
