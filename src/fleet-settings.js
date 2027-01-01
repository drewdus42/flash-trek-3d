// Ship scale, hull material, and optional rotation offset (degrees) from Meridian-Fleet-Settings.json.
// Format: [scale, hullDarkness, reflectivity, shininess, contrast, rotationOffsetDeg?]
export const fleetSettings={
	0:[1.37,19,0,14,0],            // Sovereign
	1:[1,41,55,20,0],              // Constitution
	3:[0.85,0,2,-18,-31],          // Enterprise
	4:[1,21,0,20,0],               // Olympic
	7:[0.58,-19,0,39,11],          // Weapon platform
	8:[1,16,0,10,-10],             // Akira
	10:[1.22,26,0,0,14],           // Kumari
	11:[1.29,0,0,0,0],             // D5 cruiser
	12:[1,-23,17,9,23],            // D’deridex
	13:[1,13,-40,29,0],            // D’Kyr
	14:[0.81,0,0,0,0],             // Bajoran freighter
	15:[0.62,0,0,31,0],            // Borg cube
	16:[1,33,0,13,0],              // Galor
	17:[1,-5,0,0,16],              // Dominion battleship
	18:[1,-41,-18,31,22],          // Chimera
	19:[1.35,12,0,32,-32],         // Duderstadt
	21:[1.35,42,0,26,28],          // Odyssey
	22:[0.93,-75,100,39,25],       // Protostar
	23:[1,26,-33,23,28],           // Prometheus
	24:[0.84,-41,-12,52,15],       // Constitution (SNW)
	25:[1,56,4,28,100],            // Constitution refit
	26:[0.81,57,43,43,86],         // Miranda
	27:[0.48,44,0,33,48],          // Norway
	28:[1,31,18,22,36],            // Oberth
	29:[0.68,38,9,28,49],          // Saber
	30:[2.73,50,-34,5,37],         // Dedication
	31:[0.87,5,16,16,13],          // Defiant
	32:[0.72,40,0,22,28],          // Earth Spacedock
	33:[1,20,0,27,0],              // Galaxy
	35:[1,25,0,18,38],             // Type 1 drydock
	37:[0.76,47,-23,43,23],        // Courageous
	38:[1,42,0,42,78],             // Essex
	40:[1.17,21,0,0,28],           // Intrepid (Voyager)
	41:[1.28,0,0,-20,22],          // Inquiry
	43:[1.87,0,0,0,0],             // Klingon freighter
	44:[1,21,0,-17,22],            // Vreedex
	45:[0.67,0,0,0,0],             // Species 8472 bioship
	46:[1.45,42,0,23,50],          // Raptor
	47:[1,30,-21,-17,51],          // Borg probe
	51:[1.38,41,0,0,0],            // Glenn
	52:[0.31,0,0,0,0,-90],         // Kazon raider
	53:[1,0,0,0,0,-90],            // Keldon
	55:[1,42,0,16,13],             // Lexington
	56:[0.6,0,0,0,0,-90],          // Maquis raider
	57:[1,0,0,0,0,180],            // Negh’Var
	58:[0.7,39,0,20,17,180],       // Romulan Bird of Prey
	60:[1,0,0,0,0,-90],            // Son’a battleship
	61:[1,37,0,0,0,90],            // Son’a destroyer
	62:[0.63,0,0,0,0],             // Arkonian warship
	63:[1.68,0,0,26,26],           // Breen cruiser
	64:[0.54,32,0,0,45],           // Steamrunner
	66:[0.54,56,0,0,0],            // Soulwolf
	67:[1,10,0,0,15],              // Bloodwing
	68:[1,34,0,0,0],               // K’Vek
	69:[0.61,44,0,19,30],          // Nova
	70:[0.88,0,0,0,0,180],         // ISS Defiant
	71:[1,41,0,0,41],              // ISS Enterprise
	72:[0.7,0,0,0,0],              // ISS Enterprise NX
	73:[1,-5,0,35,22],             // T’laru
	75:[1,47,0,0,0],               // California II
	76:[1,0,0,0,0,90],             // Vidiian warship
	78:[1,47,0,0,0,180],           // Excalibur
	79:[1,0,0,0,0,180],            // Typhoon
	85:[0.47,27,0,6,23],           // Phalanx turret
	89:[0.4,0,0,0,0],              // Terran hangar
	90:[2.05,0,0,0,0],             // Unimatrix
	91:[1,36,0,19,65]             // Protostar NX
}
export const hullScale=id=>fleetSettings[id]?.[0]??1
export const hullRotation=id=>fleetSettings[id]?.[5]??0
