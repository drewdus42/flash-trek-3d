// Overrides to the combat archetypes in roster.js
// Tuned for canon Star Trek lore, ship scale, and smooth tier progression.
export const variants={
	47:{speed:20,hull:260,shield:225,powerBars:6},                          // Borg probe
	48:{speed:7,hull:880,shield:640,powerBars:9},                           // Tactical cube
	50:{speed:23,hull:275,shield:245,powerBars:6},                          // D'hailkhina warbird
	51:{speed:21,hull:255,shield:225,powerBars:6},                          // Glenn (750m Crossfield)
	52:{speed:23,hull:125,shield:65,powerBars:4},                           // Kazon raider (lighter than D5)
	53:{speed:17,hull:275,shield:195,powerBars:5},                          // Keldon heavy cruiser
	55:{speed:16,hull:460,shield:415,powerBars:8},                          // Lexington dreadnought
	56:{speed:32,hull:105,shield:80,powerBars:4},                           // Maquis raider (fast guerrilla)
	57:{speed:14,hull:445,shield:320,powerBars:7,torpedo:'photon',disruptor:'klingon'}, // Negh'Var
	58:{speed:27,hull:125,shield:75,powerBars:4,torpedo:'plasma',disruptor:'romulan'},  // Romulan Bird of Prey
	60:{speed:14,hull:460,shield:360,powerBars:8,disruptor:'phase'},        // Son'a battleship
	61:{speed:19,hull:225,shield:160,powerBars:5,disruptor:'phase'},        // Son'a destroyer
	62:{speed:22,hull:120,shield:68,powerBars:4,disruptor:'phase'},         // Arkonian warship
	63:{speed:20,hull:270,shield:220,powerBars:6,phaser:'polaron',disruptor:'none',torpedo:'photon'}, // Breen cruiser
	67:{speed:24,hull:175,shield:115,powerBars:4,torpedo:'photon'},        // Bloodwing
	68:{speed:18,hull:245,shield:165,powerBars:5,phaser:'none',disruptor:'klingon'}, // K'Vek
	69:{speed:24,hull:120,shield:105,powerBars:4,phaser:'type6'},          // Nova science scout
	70:{speed:32,hull:215,shield:190,powerBars:6},                          // ISS Defiant
	72:{speed:22,hull:145,shield:105,powerBars:4,phaser:'type4',torpedo:'spatial'}, // ISS Enterprise NX
	73:{speed:12,hull:495,shield:325,powerBars:7},                          // T'laru carrier warbird
	74:{speed:18,hull:565,shield:400,powerBars:8,disruptor:'pulse_cannon'}, // Vengeance dreadnought
	76:{speed:17,hull:220,shield:145,powerBars:5,phaser:'particle',disruptor:'none'}, // Vidiian warship
	78:{speed:13,hull:545,shield:485,powerBars:8},                          // Excalibur
	79:{speed:16,hull:455,shield:380,powerBars:7},                          // Typhoon battleship
	82:{speed:22,hull:245,shield:215,powerBars:6},                          // Luna class
	91:{speed:35,hull:185,shield:185,powerBars:6},                          // Protostar NX
	92:{speed:12,hull:590,shield:510,powerBars:8},                          // Theurgy refit
	93:{speed:21,hull:300,shield:280,powerBars:7}                           // Waldeinsamkeit survey
}
