# Meridian • The Kestrel Convoy

Open **Meridian.html** directly in a current WebGL 2 browser, or double-click **Play.cmd** on Windows. The standalone file bundles the game, fonts, 42 compressed GLBs and the renderer. It does not require a server or an API key. Models decode as needed for the current sector and ship. The single file still holds all compressed models in memory.

## Fleet workshop

Open **Meridian-Fleet.html** on a desktop with WebGL 2. It uses the same 36 active models and game scales as the main build. The largest textures are limited to 1024 pixels per side for this view. Use Compare or All models to view ships at a shared scale. Drag to rotate, Shift-drag to pan and scroll to zoom. Select a model to edit it. Original temporarily shows the shipped values. Fit reframes the current selection.

Use **Export JSON** to save **Meridian-Fleet-Settings.json**. Import restores those settings in the workshop. The game remains unchanged until settings are applied to its source. Scale is a multiplier on displaySize. Hull darkness is a percentage relative to the shipped finish. The workshop multiplies opaque base colors by (1 − darkness / 100) raised to 2.2 in linear RGB, leaving emission unchanged. Rebuild with `node build.cjs --tuner`.

## First watch

New captains start aboard a Danube runabout. Bajor is under attack. Ships maneuver immediately. On launch, combat waits for the first order. After warp, combat resumes when you regain control, even if you leave the helm untouched. If a ship or station blocks the normal arrival point, the helm picks a nearby clear approach that fits your hull at full exit stretch. Hail the raiders to negotiate or fire on them. A damaged captain may surrender. The next order appears in the upper left and in the captain’s log. Use the mission action under the order to pick up escape pods after the siege. Then approach Derna and send an away team.

| Control | Action |
| --- | --- |
| W / S · A / D | Forward / reverse · Turn |
| Shift / X / wheel | Boost / brake / zoom |
| C / Tab | List local contacts / cycle all contacts |
| Click | Select a contact. Clicking a hostile also fires phasers. |
| Space / Q | Phasers / homing torpedo, including against selected friendlies |
| Right click | Target and launch a torpedo. Hold to fire again after each reload. |
| Hold both mouse buttons | Fire phasers and torpedoes together. Release either button to stop that weapon. |
| R | Toggle shields. Lowering them increases phaser recharge. |
| G | Approach target or cancel. Manual steering cancels approach. |
| H or E | Hail a ship or interact with a site |
| F | Approach the station, then press again in range to dock |
| L | Plot a mission course, close on a contact, or use a nearby objective |
| J / I | Missions and contracts / ship, inventory, standing and specialties |
| M / Enter | Stellar chart / engage warp to the selected system |
| Escape | Pause / close the panel |

### Touch controls

Use landscape orientation. Drag the left stick in the direction you want to fly. Drag farther to accelerate. Hold Boost, Rev or Stop to boost, reverse or brake. Pinch open space or tap + and - to zoom.

Tap a ship to select it without firing. Next cycles targets. Contacts lists nearby ships and sites. Approach starts autopilot and steering cancels it. Use the action beside Approach to hail, dock or send an away team when in range. Hold either weapon to repeat fire while steering. Shield toggles protection.

Open Map to choose a destination and engage warp. Log holds missions and the campaign. Ship shows your cargo and upgrades. Drag a shipyard preview to inspect it. Android Back returns to the previous panel or pauses flight. Press Back again from pause to leave the app. Switching apps saves progress on the device. Android and browser saves are separate.

The tractor beam engages within 875 m. Dock within 800 m of a station. Each warp costs one day and takes 15 integrity points from every ongoing siege. Local weapons fire can also damage a station. Defeat or negotiate with the raiders to reopen an occupied station. Each system has a friendly captain’s one-time request. Docking at an active station refills the torpedo bay. Fleet reputation permanently unlocks ships, upgrades and dispatches. Faction standing affects truces. Donate salvaged coils to earn reputation. Rank progression earns points to spend on specialties in Ship.

### The Kestrel Convoy

Twelve refugee ships are trapped behind a weapons grid at Chin’toka. Across 16 episodes, you have to reach the convoy, secure medical relief, and open an escape route. The campaign includes 50 main objectives and two supporting assignments with three objectives each. An assignment finished early stays complete. Your decisions determine the available evacuation plans, each with a different final mission.

Fleet reputation is awarded at one quarter of the old rate, including fractional points. A 125-point objective earns 31.25 REP. Ship thresholds, upgrades and faction standing retain their original values.

- **J** opens orders and incoming calls. **L** or the button under the gold objective performs the next action. **M** opens the sector map.
- Campaign shows your current order and any required help. Side missions holds optional hails and anomalies. Dispatches lists local contracts and sieges. Record keeps decisions and recent events. Switching pauses the current encounter, including damage and remaining time. Local raids continue.
- Stay within 875 m of an escape pod until your tractor retrieves it. The rescue clock starts near the scene. You can evacuate the survivors without winning the battle.
- Approach a transport within 1.25 km and hail to start an escort. The ship stops if separation exceeds 2.5 km. Hail to rejoin formation. Raised shields extend protection to a mission ship within 1.625 km as long as you have more than 15 shield points.
- Track a moving distortion to within 1.2 km. Use **E** on the selected distortion or **L** to pulse. Lock expires after 12 seconds before bonuses. Damage persists when a target recloaks.
- Approach within 500 m of a survey node. Select Scan or press L. Your shields drop automatically for three seconds and then return to their prior state. Raising shields or moving out of range cancels the scan. R toggles shields independently of the power bars.
- Lock proximity mines and shoot them with phasers, torpedoes or forward disruptors. Stay beyond the 450 m blast radius. The mission button can take you to firing range and fire once you arrive.
- Failed objectives can be retried from the log. Sinking the player ship returns you to the start of the current objective. Other objectives remain complete.

### Audio

The standalone game, development server and Android build use the same audio mappings in `src/sound-files.js`. All 31 supplied MP3s are included offline. Press a key or touch a control to enable playback. Open **Pause > Preview sounds** to play individual clips. The game adjusts levels at playback and fades long combat cues without changing the source audio.

Phasers, tractor beams, engine ambience and red alerts loop while active. A red alert lasts while the current system is under attack. Opening a menu or entering warp stops these loops. Cloaking, decloaking, the intruder alert, Klingon and Romulan torpedoes and the Borg tractor beam are preview-only until those events exist in the simulation. Missing effects use built-in Web Audio cues.

Use **Pause > Load sound clips** for local overrides. The game saves them in IndexedDB when available. **Reset imported sounds** restores the bundled clips and leaves game progress intact.

To include more sounds in both builds, put MP3, WAV or OGG files in `assets/audio` and rebuild. Use a mapped filename or a channel name below. For example, `warp.mp3` replaces the synthetic warp sound.

`beam`, `enemy`, `launch`, `blast`, `impact`, `warp`, `arrival`, `shield`, `shieldHit`, `hullHit`, `hail`, `transport`, `scan`, `tractor`, `alert`, `dock`.

### Planetary exploration

 Each system has two survey sites. Away teams require three fit officers. Refit at a station to restore officers, hull, shields and torpedoes. Hails combine local dialogue with the current target, faction standing, damage, the campaign and nearby threats. These are offline authored rules, not a hosted language model.

The Kestrel Convoy uses three new local save slots under meridian.convoy. Previous saves are untouched and do not appear in these slots. Use the same browser and file path to continue playing.

## Scale and navigation

Distance readouts use 25 m per flight unit. Catalogue lengths remain reference values. Tactical models use a compressed scale with a minimum shuttle size, capped capital ships and separate sizes for the cube and stations. Shield envelopes, separation, targeting and warp clearance use the displayed hull. Planets and moons have clear orbital zones. Foreground rocks keep fixed transforms and fade in opacity before crossing a world's visible disc. Hull materials use the standard glTF shaders. Flight and shipyard renderers check each loaded hull in isolation on first use. Blank draws retry with simpler textured materials and finally a solid color. The 230 m platform height is a gameplay estimate. Sol uses Earth Spacedock and Andoria uses the Type 1 drydock. The other ports use procedural stand-ins. Planets, satellites and travel distances use compressed scales. Some satellite names, stations and local situations are invented. The chart is a schematic across the Alpha and Beta quadrants, with direct warp between any two points. It intentionally mixes ship eras.

| Model | Adopted length | Reference |
| --- | ---: | --- |
| Sovereign | 685.8 m | [Enterprise-E specifications](https://www.stdimension.org/Classes/SovereignClassE.htm) |
| Constitution / Discovery-era Enterprise | 289 / 442 m | [Scale comparison](https://www.ex-astris-scientia.org/articles/scaling-issues.htm) |
| Danube | 23.1 m | [Starship Handbook](https://trek.escape-committee.co.uk/Starship%20Handbook.pdf#page=32) |
| Olympic | approx. 320 m | [Starfleet classes](https://www.ex-astris-scientia.org/schematics/starfleet_ships2.htm) |
| Bird of Prey / early variant | 110 / approx. 115 m | [Klingon ships](https://www.ex-astris-scientia.org/schematics/klingon_ships.htm) |
| Akira / Intrepid type | 440 / 165 m | [Fleet estimates](https://www.ex-astris-scientia.org/schematics/size-annotations.htm) |
| Kumari / D5 / D’deridex / D’Kyr | 360 / 155 / 1,353 / 600 m | [Fleet estimates](https://www.ex-astris-scientia.org/schematics/size-annotations.htm) |
| Galaxy / Intrepid (Voyager) / Defiant / Saber | 642 / 344 / 120 / 223 m | [Fleet annotations](https://www.ex-astris-scientia.org/schematics/size-annotations.htm) |
| Duderstadt / Excelsior II / Odyssey / Inquiry | 578.5 / 588 / 1,060.16 / 630.94 m | Same chart, using publicity sizes where estimates differ |
| Miranda / Norway / Oberth / Prometheus / Protostar | 243 / 355 / 150 / 414 / 139 m | Same chart |
| Earth Spacedock height / Type 1 drydock length | 3,800 / 420 m | Same chart |
| Borg cube / Galor / Dominion battleship / bioship | 3,040 / 481 / 1,500 / 50 m | Same chart |
| Bajoran freighter / D5 tanker | 250 / 124 m | Same chart |

Other lengths, including fan designs, are gameplay estimates. All hull values and handling are game balance decisions. At any functioning port choose **Shipyard** to compare 19 commands. Select any hull to load a rotating 3D preview. Drag to turn and tilt it, or use the rotation control to pause and resume. Stat differences are percentage points relative to your current hull. **Take command** switches to any unlocked ship without spending reputation. New games include a Borg contact at Betazed, a bioship at Denobula and a Dominion attack at Chin’toka. Existing battles and saves are preserved. Subsequent attacks in those systems use the new encounters.

The map draws on [stellar cartography references](https://starcharts.dev/startrek/). The campaign and dialogue are original. [Space RPG 4](https://play.google.com/store/apps/details?id=com.esaptonor.spacerpg4) informed the mix of exploration, combat, trading and faction decisions.

## Development

Use Node.js 24 or newer. Run `node server.cjs` and visit [the development build](http://localhost:4174) or run `node build.cjs` to regenerate Meridian.html. Run `node test.mjs` for the packaged game checks and `node tools/check-campaign.mjs` for all campaign branches. Tests use the actual loader and simulation with mocked image decoding and drawing, so they do not verify device appearance or performance.

### Android build

Meridian.apk is an offline development build for Android 8 or newer with a WebGL 2 capable Android System WebView. The app loads each model from the package when needed. It requires no internet connection.

On Windows, set JAVA_HOME to JDK 21 and ANDROID_HOME to an Android SDK with platform 36 and Build Tools 36.0.0. From the project root, run `node tools/check-touch.mjs` and `python -X utf8 android/build.py`. The build reads the source files directly, signs the APK, checks alignment and signature, and tests the package contents. Keep `android/.local/meridian-dev.p12` private and reuse it for updates. This is a local testing key with a development password.

### Runtime assets

All 46 supplied GLBs remain under assets/models/wholock. The replacements table in src/catalog.js reserves ten inactive model IDs and maps old sector contacts to available hulls. Both builds package only the 36 active models. A saved captain flying an inactive hull transfers to the Danube. Inactive purchases stay recorded but hidden. The Chimera is enlarged by 50% in flight with unchanged camera framing. Its deployment takes 0.94 seconds. It holds for one second, warps for 4.35 seconds, holds for one second at the destination, then retracts over one second. The sequence takes 8.29 seconds plus any sector loading time. Other ships take 4.35 seconds. The shipyard preview remains in the closed flight pose.

The source library includes all eight reduced models. These lighter static versions in assets/models/runtime/Federation total 62.18 MB, down from 315.50 MB of originals. Five are in the current builds. The model importer uses Blender’s collapse modifier on individual parts, retains the first UV set, removes animation, packs normals and reduces the larger drydock texture maps. Source files remain available for editing.

Rebuild those eight copies from the project directory with `blender -b --factory-startup --python-exit-code 1 -P tools/reduce.py` using Blender 5 and FFmpeg on PATH. Run `node tools/check-lod.mjs` for front-to-back bounds and projected triangle coverage at three angles, then rebuild and test the game. Model IDs in src/catalog.js are persistent. Append new models to avoid changing saved commands.

[Model credits](assets/models/wholock/CREDITS.md) lists creators, sources, individual terms and triangle counts. The files include CC BY, CC BY-NC-ND, CC BY-NC-SA and Sketchfab Standard assets. This build is for local testing. Check permission for modified models and embedded source data before sharing it. The game adjusts scale, lighting and materials at runtime. Three.js r172 and Archivo licenses are in vendor and embedded in the offline credits.
