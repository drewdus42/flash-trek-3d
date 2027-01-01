# Flash Trek 3D (Meridian)

A 3D Star Trek space flight, combat, and campaign game built with Three.js.

- **Play in Browser:** https://drewdus42.github.io/flash-trek-3d/
- **Android APK:** Download `Meridian.apk` from [Releases](https://github.com/drewdus42/flash-trek-3d/releases)

## Highlights
- **83 active 3D models** across Federation, Klingon, Romulan, Cardassian, Borg, Dominion, Breen, Son'a, Species 8472, Terran, Vulcan, Andorian, Bajoran, Kazon, Maquis, Vidiian, and Arkonian vessels & stations.
- **Dual progression:** Federation ships unlock via permanent **REP**; non-Federation ships are purchased with **gold-pressed latinum**.
- **Energy shifting & tactical combat:** Route power across Shields, Weapons, and Engines (keys `4`/`5`/`6` or hold Middle Mouse for the radial wheel) with canon phasers, torpedoes, and forward disruptors.
- **Story campaign & frontier missions:** Multi-episode campaign (*The Kestrel Convoy*), branching choices, away teams, escorts, rescues, and distress calls across 14 systems.

## Controls
| Key | Action |
| --- | --- |
| `W` / `S` · `A` / `D` | Thrust / Reverse · Turn (`Shift` Boost · `X` Brake) |
| `Space` / `Q` / `V` | Phasers / Torpedoes / Disruptors |
| `4` `5` `6` / `MMB` | Shift power (Shields / Weapons / Engines) |
| `Tab` / `C` / `G` | Cycle target / Contacts / Approach |
| `E` or `H` / `F` / `R` | Interact or Hail / Dock / Shields |
| `M` / `J` / `I` / `L` | Star Map / Missions / Ship / Next Objective |

## Local Dev & Credits
- Run locally: `node server.cjs` · Offline bundles: `node build.cjs` and `node build.cjs --tuner` · Android: `python android/build.py`
- 3D model attributions and licenses: [assets/models/wholock/CREDITS.md](assets/models/wholock/CREDITS.md)
