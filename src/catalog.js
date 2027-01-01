import {additions} from './roster.js'
import {hullScale} from './fleet-settings.js'
// IDs are persisted in player and sector saves. Append new entries only.
// Display name, folder/stem, length in flight units, exhaust XYZ, armour, handling.
export const METRES=25
export const classes=[
	['Sovereign','Federation/sovereign_class',685.8/METRES,.123,.029,-.47,1,1],
	['Constitution','Federation/constitution_class_tos',289/METRES,.173,.085,-.48,.9,1.2],
	null, // retired runabout
	['Enterprise','Federation/dsc_enterprise',442/METRES,.17,.066,-.46,1.14,.95],
	['Olympic','Federation/olympic_class',320/METRES,.15,.06,-.34,1,1],
	['Bird of Prey','Klingon/bird_of_prey',110/METRES,0,.07,-.35],
	['Bird of Prey','Klingon/bird_of_prey_enterprise',115/METRES,0,.07,-.41],
	['Weapon platform','Cardassian/cardassian_weapon_platform',230/METRES],
	['Akira','Federation/star_trek_-_akira_class',440/METRES,.31,-.04,-.45,1.08,1.12],
	null, // 9: Intrepid type permanently removed; ID reserved for save compatibility
	['Kumari','Andorian/star_trek_-_andorian_cruiser',360/METRES,.19,.02,-.29],
	['D5 cruiser','Klingon/star_trek_-_klingon_d5_class',155/METRES,.27,.01,-.39],
	['D’deridex','Romulan/star_trek_-_dderidex_class_warbird',1353/METRES,.34,0,-.17],
	['D’Kyr','Vulcan/star_trek_-_dkyr_class',600/METRES,0,0,-.38],
	['Bajoran freighter','Bajoran/star_trek_-_bajoran_freighter',250/METRES,0.18,0,-0.45],
	['Borg cube','Borg/star_trek_tng_borg_cube',3040/METRES],
	['Galor','Cardassian/star_trek_-_cardassian_galor',481/METRES,0.024,0.034,-0.47],
	['Dominion battleship','Dominion/dominion_battleship',1500/METRES,0.1,0.03,-0.45],
	['Chimera','Federation/chimera_class',440/METRES,0.208,0.067,-0.477,1.24,0.98],
	['Duderstadt','Federation/duderstadt_class',578.5/METRES,0.176,0.067,-0.483,1.15,1.02],
	null, // 20: Excelsior II permanently removed; ID reserved for save compatibility
	['Odyssey','Federation/odessey_class__enterprise_f',1060.16/METRES,0.13,0.048,-0.48,1.58,0.73],
	['Protostar','Federation/prodigy_protostar_class',139/METRES,0.185,0.017,-0.47,0.86,1.52],
	['Prometheus','Federation/prometheus_nx_59650',414/METRES,0.151,0.012,-0.467,1.32,1.15],
	['Constitution (SNW)','Federation/snw_constitution_class',442/METRES,0.18,0.071,-0.49,1.13,1],
	['Constitution refit','Federation/star_trek_-_constitution_refit',305/METRES,0.16,0.09,-0.48,1,1.17],
	['Miranda','Federation/star_trek_-_miranda_class',243/METRES,0.235,-0.094,-0.476,0.92,1.26],
	['Norway','Federation/star_trek_-_norway_class',355/METRES,0.286,-0.006,-0.47,1.02,1.16],
	['Oberth','Federation/star_trek_-_oberth_class',150/METRES,0.244,0.09,-0.147,0.77,1.38],
	['Saber','Federation/star_trek_-_saber_class',223/METRES,0.4,0.02,-0.412,0.98,1.35],
	['Dedication','Federation/star_trek_dedication_class_starship',520/METRES,0.175,0.052,-0.486,1.18,1.03],
	['Defiant','Federation/star_trek_defiant_class',120/METRES,0.123,0.017,-0.424,1.21,1.32],
	['Earth Spacedock','Federation/star_trek_earth_spacedock(1)',3800/METRES],
	['Galaxy','Federation/star_trek_tng_galaxy_class_model',642/METRES,0.202,0.016,-0.45,1.39,0.88],
	['California','Federation/star_trek_uss_cerritos_-_lower_decks',535/METRES,0.196,-0.099,-0.475,1.06,1],
	['Type 1 drydock','Federation/type_1_drydock_star_trek',420/METRES],
	null, // 36: Heracles permanently removed; ID reserved for save compatibility
	['Courageous','Federation/uss_courageous',280/METRES,0.322,-0.02,-0.45,1.03,1.24],
	['Essex','Federation/uss_essex_ncc-1952_star_trek_fan_design_ship',332/METRES,0.27,0.086,-0.477,1.08,1.1],
	null, // 39: Akira (Thunderchild) permanently removed; ID reserved for save compatibility
	['Intrepid (Voyager)','Federation/uss_voyager_4k_textures_star_trek_intrepid',344/METRES,0.169,-0.028,-0.442,1.12,1.25],
	['Inquiry','Federation/uss_zheng_he',630.94/METRES,0.217,0.053,-0.46,1.36,1.03],
	['D5 tanker','Klingon/star_trek_-_klingon_d5_tanker',124/METRES,0.383,0.012,-0.441],
	['Klingon freighter','Klingon/star_trek_-_klingon_freighter',165/METRES,0.061,0.025,-0.452],
	['Vreedex','Romulan/romulan_vreedex_high_poly',680/METRES,0.32,0.015,-0.451],
	['Species 8472 bioship','Species 8472/star_trek_-_species_8472_bioship',50/METRES]
]
export const firstAddition=classes.length
for(const [name,path,length] of additions)classes.push([name,path,length/METRES,.15,0,-.42])
const removedIds=new Set([34,48,59,74,77,93]) // California, Tactical cube, Reliant, Vengeance, Autolycus, Waldeinsamkeit
for(const id of removedIds)classes[id]=null
export const installations=new Set([7,32,35,...additions.flatMap((row,i)=>row.length===4?[i+firstAddition]:[])])
export const OBERTH=28,CUBE=15,DOMINION=17,CHIMERA=18,PROMETHEUS=23,SPACEDOCK=32,DRYDOCK=35,BIOSHIP=45
export const activeIds=classes.map((_,i)=>i).filter(i=>classes[i]!=null)
export const activeModels=activeIds.map(i=>classes[i][1])
export const replacements={9:40,20:19,36:33,39:8,34:75,48:15,59:26,74:21,77:37,93:19}
export const stations={0:65,1:83,2:89,4:87,6:86,9:88,10:81,11:84,12:80}
export const vertical=id=>id===7||id===SPACEDOCK
export const reversed=new Set([DOMINION,23,24,30,31,33,41])
export const yard=activeIds.filter(i=>!installations.has(i))
	.sort((a,b)=>classes[a][2]-classes[b][2])

// Tactical silhouettes use compressed lengths. Keep catalogue dimensions for identification.
export function framingSize(id){
	if(id===CUBE)return 43
	if(id===85)return 9
	if(id>=firstAddition&&installations.has(id))return id===87?56:id===65||id===90?47:35
	if(id===SPACEDOCK)return 64
	if(id===DRYDOCK)return 35
	if(id===DOMINION)return 28
	if(id===7)return 12
	return Math.max(4,Math.min(26,16.5*(classes[id][2]*METRES/686)**.63))
}
// Keep the camera distance unchanged so the full hull increase is visible.
export const displaySize=id=>framingSize(id)*(id===CHIMERA?1.5:1)*hullScale(id)
// Horizontal half-diagonals, rounded up from the fleet's measured bounding boxes.
const wideHulls={5:.8,6:.8,12:.7,[CUBE]:.72,17:.7,29:.7,42:.7,44:.7}
export const hullRadius=id=>displaySize(id)*(wideHulls[id]??(id>=firstAddition?.8:.64))
export const stationSize=type=>type>=firstAddition?displaySize(type):type===SPACEDOCK?44*hullScale(SPACEDOCK):type===DRYDOCK?35*hullScale(DRYDOCK):38

