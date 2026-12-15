# The Cabin — The Far Side: Expansion Plan

The first plan (`PLAN.md`) made the cabin and its clearing into a place you could walk through. This plan keeps all of that as **the front** and opens the one door that plan kept shut. The barred door at the back of the room now lifts its bar and swings in, and beyond it is **the far side**: a much larger, still, frost-bound country seen under a different moon, with its own ruins, water, village, woods and railway, built at far higher density than the clearing in front.

It is written in the same shape as `PLAN.md` and is meant to be built in nine phases. Phase 1 lays the shared foundation and the first area. Phases 2 to 8 each add one area or one system in their own file and can be built side by side off the phase 1 branch. Phase 9 ties it together.

---

## 1. Vision, Tone & Design Pillars

### Target Atmosphere: The Room Was Only the Front

The front stays exactly as it is: rain, the porch lamp, the warm room, the watcher. The far side is its negative. Where the front is wet, loud and close, the far side is dry, silent and enormous. Frost on everything, no wind, no rain, a pale low moon in a different part of the sky, and lights burning in places nobody tends. The dread comes from scale and stillness: you can walk for minutes and the warm doorway behind you keeps getting smaller.

| Do (Otherworldly Dread) | Don't (Halloween / Haunted-House Clichés) |
| --- | --- |
| A doorway that simply opens onto somewhere else, with no effect, flash or sound to announce it | Glowing portals, swirling vortices, teleport flashes or loading screens |
| Huge quiet spaces with readable landmarks you can walk to | Empty filler terrain or invisible walls in the middle of a field |
| Places that echo the front: the cabin's burned twin, the spire from the puddle, the sketch's creek | Explanatory notes, signs that spell out a story, voices |
| Lamps lit in empty houses, a train halt with no train, a boat tied up at a lake nobody fishes | Monsters, chases, gore, jump scares |
| Detail you find by walking close: tools on a bench, frost on a rail, a door left open an inch | Copy-pasted props, flat cards up close, obviously repeated buildings |

### Six Thematic Pillars

1. **The Same Place, Burned.** The far side is laid on the same ground as the front. Where the cabin stands, the far side has its burned ruin, and the ruin's back doorway is the way home.
2. **A Country, Not a Level.** Six areas a few minutes' walk apart, joined by paths, each with a landmark visible from the others through the haze.
3. **Stillness as the Rule.** No wind, no rain, no birds. Anything that moves on the far side moves because something wants it to.
4. **Lit, Not Inhabited.** Lamps burn, a stove is warm, a table is laid. Nobody is ever there.
5. **The Door Stays Open Behind You.** The warm room is always visible through the doorway from the far side, and walking back through it is always possible. The far side never traps the viewer.
6. **Detail Rewards Closeness.** Every area is dressed at the density of the cabin's interior wherever the viewer can walk up to it.

---

## 2. Hard Technical Constraints

Unchanged from `PLAN.md` unless stated here:

- **Zero external assets, zero libraries.** Vanilla JS, WebGL 2, GLSL ES 3.00, Canvas 2D, Web Audio. Every mesh, texture and sound is generated at load.
- **Single self-contained deliverable.** Sources stay classic global scripts under `src/`, assembled by `node src/assemble.mjs` into one offline `index.html`. The external-reference gate stays.
- **No size cap.** *Changed:* the old 150 KB limit on `index.html` is dropped at Spencer's direction ("you can extend, no limit on size"). Detail and content come first. The build should still avoid embedded base64 media; everything stays procedural.
- **Determinism and the presets.** Views `1`–`4`, `?still` and `?still&samples=N` must render exactly as before at `t = 0`: the barred door starts shut, the viewer starts on the front, and nothing on the far side is drawn or simulated until the door opens. New far-side builders never call `rnd()` at script load time and always build from their own seeds (`aside`).
- **No game UI.** *Kept:* no crosshair, HUD, prompts, minimap or menus. The experience only needs click-to-look, `Esc` to let go of the mouse, and walking. The `H` help line stays hidden until toggled and only changes its wording.
- **Shared coordinates.** The far side uses the same metres and axes as the front (`Y` up, porch facing `+Z`). It is not offset somewhere else; it overlaps the front and is separated from it by the doorway (Section 4.1). This keeps the camera continuous through the threshold, so temporal antialiasing and the shadow maps never see a jump.

---

## 3. Controls

*Changed:* click-and-drag look is replaced by captured mouse look, like a game.

| Input | Front and far side |
| --- | --- |
| Click on the scene | Captures the mouse (pointer lock). The cursor disappears and moving the mouse turns the view freely. |
| Mouse move (captured) | Look around: full turn, up and down short of straight. |
| `Esc` | Lets go of the mouse (the browser's own pointer-lock exit). |
| Click while captured | Reaches for whatever is at the center of the view, the same as `E`: the front door, the handset, the barred door, the sketch. A click never reaches while the mouse is free; that click only captures. |
| `W A S D` / arrows | Walk. `Shift` walks faster. |
| Wheel / pinch | Zoom, as before. |
| `1`–`4`, `5`, `6` | Preset views. `5` and `6` are new and stand on the far side (Section 3.1). |
| `E`, `M`, `P`, `F`, `H` | Reach, sound, pause, fullscreen, help, as before. |
| Touch screens | Drag still looks around and a tap still reaches, since phones have no pointer lock. If a desktop browser refuses pointer lock, drag works there too. |

There is no on-screen marker for the center of the view. Reaching works on what is in the middle of the screen, which is where the eye already is.

### 3.1 Preset Views

- `1`–`4`: unchanged, door shut, on the front.
- `5` (new): on the far side, just outside the ruin's back doorway, looking out over the ash yard and the meadow toward the spire.
- `6` (new): on the far side, from the meadow looking back at the ruin, with the warm room showing through its doorway.
- Phase 9 may add `7`–`9` for the later areas.

---

## 4. The Threshold System

### 4.1 One Space, Two Regions, One Doorway

Every piece of geometry belongs to a **region**: `0` the front (everything that exists today) or `1` the far side. The viewer also stands in a region. The two regions overlap in space and are separated by a one-sided **portal**: the rectangle of the barred doorway in the plane `z = -5.69` (the outer face of the back wall), `x ∈ [-2.84, -1.76]`, `y ∈ [0.80, 2.96]`.

- Looking from the front, a point is shown from the far side exactly when the line from the eye to it crosses the portal rectangle from the room side (`z > -5.69` to `z < -5.69`). From the far side, the reverse: a point is shown from the front only when the line crosses the rectangle from behind (`z < -5.69` to `z > -5.69`).
- Every fragment shader works out which region it is showing (`place`) from that test and discards fragments whose geometry belongs to the other region. The sky, the mist, the moon, the shadows and the lights all follow `place`, so the room's warm air stops at the threshold and the far side's cold haze starts there.
- Crossing the plane inside the rectangle flips the viewer's region. There is no teleport: the eye moves continuously.
- While the door is shut, while the viewer can't see the doorway, and in every reflection pass, the portal is off and nothing on the far side is drawn.

On the far side the cabin's place is taken by its burned **ruin**. Its back doorway lines up with the portal, so from behind the ruin the doorway shows the warm room, and walking through it brings the viewer home. Seen from any other angle the ruin is just a ruin.

### 4.2 The Barred Door

- The leaf (five planks, battens, brace, hinge straps, hasp) becomes a hinged actor on its left edge (`x = -2.84`), swinging into the room.
- The crossbar becomes its own actor: reaching for the door lifts it out of its brackets and lays it on the floor against the wall to the right; the leaf then swings in. Reaching again swings it shut and drops the bar back.
- The cold light strips under and beside the door go out once it opens.
- The back wall, its inner boards and the frame are cut through for the opening. The outer clapboards stay whole: from outside the cabin there is no door, and the portal never shows from outside.

### 4.3 Far-Side Atmosphere

- **Sky:** a pale low moon (`farMoon`) in the south-east, much larger than the front's, stars, a faint aurora-like sheen, no clouds.
- **Haze:** dry and blue-white, thin near the viewer, thick toward the horizon, ground-hugging in hollows. Visibility about 250 m.
- **Frost:** every up-facing surface carries frost that sparkles faintly with the view.
- **No wind, no rain:** plants don't sway and no rain falls. Dust motes and the chimney smoke belong to the front.
- **Light:** the moon with a 4096² shadow map that follows the viewer, cold sky fill, and up to 12 placed lamps at once (warm, steady, no shadows).

---

## 5. Spatial Blueprint of the Far Side

Same frame as the front. The ruin covers the cabin's footprint. The walkable country is `x ∈ [-176, 176]`, `z ∈ [-336, 48]`; the terrain runs on to `x ∈ [-256, 256]`, `z ∈ [-400, 112]` and rises into wooded hills that close the horizon.

```text
            z = +48  (far side's front yard: ash and dead pines where the trail would be)
   -----------------------------------------------------------------------------
   |                                  [RUIN]  (0, -3)  back doorway -> home     |
   |                         ash yard (0, -10), r ~ 20 m                          |
   |                    frost meadow, z -18 .. -60                                |
   |                          [SPIRE & STONE RING] (1.2, -36)                     |
   |                                                                             |
   |   [BLACK MERE]  (-72, -92)                         [HOLLOW VILLAGE] (74, -84)|
   |    lake ~80 x 56 m, boathouse,                       7 houses, chapel,       |
   |    boardwalk, island                                 well, lane              |
   |                                                                             |
   |                      [PALE WOOD]  (-8, -176)                                 |
   |   ~~~~~~~~~~~~~~~~~~ [RAVINE & CREEK]  z ~ -204, footbridge ~~~~~~~~~~~~~~~~ |
   |                                                                             |
   |   ==================== [RAIL LINE]  z ~ -284 =========== [HALT] (64, -284)   |
   -----------------------------------------------------------------------------
            z = -336                       x = -176 .. +176
```

The anchor of each area is a constant in `src/far.js` (`farSites`), so sound and anomaly phases can place things at an area before that area is built.

| Site | Anchor `[x, y, z]` | Landmark seen from afar | Built in |
| --- | --- | --- | --- |
| `ruin` | `[0, 0, -2.9]` | Burned chimney stack | Phase 1 |
| `spire` | `[1.2, 0, -36]` | The spire (~33 m) from the puddle reflections | Phase 2 |
| `mere` | `[-72, 0, -92]` | Boathouse lamp over black water | Phase 3 |
| `village` | `[74, 0, -84]` | Chapel bell tower, lit windows | Phase 4 |
| `wood` | `[-8, 0, -176]` | Pale birch trunks | Phase 5 |
| `ravine` | `[0, 0, -204]` | Footbridge lamps | Phase 5 |
| `halt` | `[64, 0, -284]` | Signal post lamp, water tower | Phase 6 |

Paths (worn, frost-free tracks) join the ash yard to every site; phase 1 lays them all (`farPaths` in `src/far-ruin.js`), with a lamp post at each fork and about every 30 m along them, a few of them out. None crosses the ravine or the rail line; phases 5 and 6 bridge those. `farClearings` and `farBands` in the same file mark the ground each site keeps clear of the woods.

---

## 6. Module-by-Module Architecture

### 6.1 Script Load Order (`src/template.html`)

Phase 1 adds `far.js` (engine and API), `far-ruin.js` (its own area) and the empty files for phases 2–8, so no later phase has to touch the template:

```html
<script src="geometry.js"></script>
<script src="cabin.js"></script>
<script src="interior.js"></script>
<script src="forest.js"></script>
<script src="details.js"></script>
<script src="far.js"></script>          <!-- Phase 1: threshold, far-side terrain, kits, lights, walking -->
<script src="far-ruin.js"></script>     <!-- Phase 1: the ruin, ash yard, meadow, country-wide woods and paths -->
<script src="far-spire.js"></script>    <!-- Phase 2 -->
<script src="far-mere.js"></script>     <!-- Phase 3 -->
<script src="far-village.js"></script>  <!-- Phase 4 -->
<script src="far-wood.js"></script>     <!-- Phase 5 -->
<script src="far-rail.js"></script>     <!-- Phase 6 -->
<script src="maps.js"></script>
<script src="anomalies.js"></script>
<script src="lighting.js"></script>
<script src="rain.js"></script>
<script src="render.js"></script>
<script src="sound.js"></script>
<script src="far-sound.js"></script>    <!-- Phase 7 -->
<script src="far-director.js"></script> <!-- Phase 8 -->
<script src="walk.js"></script>
<script src="main.js"></script>
```

### 6.2 The Far-Side API (`src/far.js`, Phase 1)

Area files only call these. None of them draws a random number at load; all work happens inside the callbacks, which the renderer runs from each area's own seed.

- `farArea(name, {shape, build})` registers an area. `shape(field)` runs before the terrain exists and may change it: `field.raise(x, z, r, h)`, `field.flatten(x, z, r, h, edge)`, `field.carve(points, width, depth)` for channels and lake beds, `field.path(points, width)` for worn tracks, `field.paint(x, z, r, cover)` for ground cover (`'frost'`, `'ash'`, `'stone'`, `'mud'`, `'snow'`). `build()` runs after, with `batch` pointing at the far side's static geometry, so every helper in `geometry.js` works as usual.
- `farGround(x, z)` is the terrain height; `farNormal(x, z)` its normal.
- `farKit(lods)` makes an instanced mesh from builder functions, one per level of detail (`[[build, untilMetres], ...]`). Each `build(level)` is called with its level (0 nearest), and every level draws from the kit's own seed, so all of them show the same object. `farPlace(kit, x, z, {y, turn, scale, lean})` places one copy; `y` defaults to the ground. Copies are grouped in 32 m cells, culled and drawn with one instanced call per cell.
- `farLight(p, color, radius)` adds a steady lamp; the 12 nearest to the eye light the scene each frame. Each returns an object whose `gain` later phases may change (phase 8 dims them).
- `farFloor(fn)` adds a walkable surface: `fn(x, z)` returns a height or `null`. Floors above head height are walked under, so stairs, bridges and upper floors work.
- `farPillar(x, z, r, y0, y1)`, `farWall(ax, az, bx, bz, thick, y0, y1)`, `farBox(x0, x1, z0, z1, y0, y1)` block walking.
- `farRoom(lo, hi)` marks an indoor volume: the sky's light and the haze fade inside it.
- `far.waterLevel`: set by phase 3 to the Mere's surface height; it turns on the far side's reflection pass.
- `far.onFrame.push(fn)` runs every frame with `{eye, forward, region, door, dt, t}`; `far.onSound.push(fn)` runs once when the sound engine starts, with the engine. Phases 7 and 8 hang everything off these.
- `farSites` holds the area anchors above. `PORTAL` holds the doorway rectangle.

### 6.3 Materials

Existing IDs `0`–`25` keep their meaning on both sides, with frost added on the far side. Phase 1 reserves and shades five new IDs so later phases never need to edit the shaders:

| ID | Name | Use |
| --- | --- | --- |
| 26 | `CHAR` | Charred timber: black, alligator-cracked, dull sheen |
| 27 | `LAMP` | Steady emissive light in the vertex color: lamp glass, lit windows |
| 28 | `ICE` | Glossy pale ice and frozen water edges |
| 29 | `PLASTER` | Lime-washed walls, cracked and stained |
| 30 | `SLATE` | Roof slate and cut stone, dark and frost-dusted |

A later phase that truly needs another material adds one small branch in `lighting.js` inside its own clearly marked block, and lists it in its PR.

### 6.4 Rendering (`src/render.js`, `src/lighting.js`, `src/rain.js`, `src/maps.js`)

- **Terrain:** one heightmap (0.5 m texels, R32F, ~1025²) and a cover map, both built on the CPU from the areas' `shape` calls. Drawn as a quadtree of 32×32 grid tiles from 16 m to 256 m wide, with skirts against cracks, sampled in the vertex shader.
- **Static far geometry** goes into 32 m tiles with bounding boxes, culled against the view.
- **Kits:** instanced, with up to three levels of detail per kit, chosen per cell by distance.
- **Shadows:** a 4096² moon shadow map covering 128 m round the viewer, baked again when they move 20 m from its center. The front's three shadow maps are untouched.
- **Depth:** the front keeps its depth range (0.055–135 m). Once the door is open or the viewer is on the far side, the far plane moves out to 700 m (near plane 0.08 m on the far side).
- **Reflections:** the front's puddle and mirror passes are unchanged. On the far side the reflection pass flips about `far.waterLevel` once phase 3 sets it.
- **Rain and dust** stay on the front: rain never falls beyond the doorway, and neither is drawn while the viewer is on the far side.

### 6.5 Walking (`src/walk.js`)

The front's zones and colliders are unchanged. A passage through the doorway opens while the door is open. On the far side, the viewer may stand anywhere inside the walkable bounds that is not blocked, not under deep water, and not steeper than 40°. Height is the highest floor or ground within half a metre of the viewer's feet.

### 6.6 The Director & Sound (`src/anomalies.js`, `src/sound.js`)

The front's dread director pauses while the viewer is on the far side and picks up where it was on return. The front's rain, roof and room sound fade out on the far side; footsteps continue. Phases 7 and 8 give the far side its own sound and anomalies, in their own files.

---

## 7. Phased Roadmap

Every phase leaves a working, buildable `index.html`. Phases 2–8 each start from the **phase 1 branch** (`far-side-phase-1`) and change only their own file plus the rebuilt `index.html`, so they can be built side by side.

### Phase 1 — Mouse-Look Controls, the Back Door & the Far-Side Foundation
- **Files:** `PLAN-FAR-SIDE.md` (new), `src/far.js` (new), `src/far-ruin.js` (new), empty `src/far-spire.js`, `far-mere.js`, `far-village.js`, `far-wood.js`, `far-rail.js`, `far-sound.js`, `far-director.js` (new), `src/template.html`, `src/main.js`, `src/walk.js`, `src/render.js`, `src/lighting.js`, `src/rain.js`, `src/geometry.js`, `src/cabin.js`, `src/interior.js`, `src/sound.js`, `README.md`, `index.html`.
- **Deliverables:**
  - Pointer-lock mouse look, `Esc` to release, click-to-reach while captured, touch and drag fallback.
  - The barred door opens: bar and leaf actors, wall and boards cut through, cold light out when open.
  - The threshold (portal) in every pass: scene, glass, veils, sky, finish, rain.
  - `src/far.js`: the API in 6.2, heightmap terrain with LOD, tiled static geometry, kits, lamps, rooms, floors, colliders, far shadow map, far sky and haze, frost, the five new materials, far water shading, far walking, hooks.
  - `src/far-ruin.js`: the burned ruin with its back steps, the ash yard, the frost meadow, rocks, the country-wide dead woods (several thousand instanced trees), the boundary hills, and the paths and lamp posts to every site.
  - Views `5` and `6`; README controls.
- **Verification:** views `1`–`4` and `?still` render exactly as before; the door opens and shuts; walking through it and back works from any angle; the room shows through the ruin's doorway from behind; shaders compile; the far side holds frame rate.

### Phase 2 — The Spire & the Stone Ring
- **File:** `src/far-spire.js`.
- **Goal:** build the ~33 m spire from the puddle reflections at `farSites.spire` for real, inside a ring of standing stones, with a spiral stair to a gallery near the top that looks out over the whole country.
- **Deliverables:** spire masonry with crumbling buttresses and prongs at the crown, inner spiral stair (floors), gallery with parapet, 12–16 standing stones (kit), fallen stones, frost-split rubble, a cold lamp at the gallery, colliders.
- **Verification:** climb to the gallery and back down without falling through or clipping; the spire reads from the ruin's doorway.

### Phase 3 — The Black Mere
- **File:** `src/far-mere.js`.
- **Goal:** a large, perfectly still black lake at `farSites.mere` that mirrors the moon and the lamps, with a boardwalk, a boathouse and an island.
- **Deliverables:** basin carved with `field.carve`, `far.waterLevel` set, water surface (`WATER`) and ice rim (`ICE`), boardwalk on piles (floors) from the meadow path, boathouse with a lamp and a moored rowboat, reeds and frozen sedge (kits), a small island with a dead tree reached by stepping stones.
- **Verification:** the reflection pass runs only near the Mere; no wading into deep water; reflections line up.

### Phase 4 — The Hollow Village
- **File:** `src/far-village.js`.
- **Goal:** a village of seven houses on a lane at `farSites.village`, a chapel with a bell tower, a well on a green, every window lit and nobody home; two houses can be entered.
- **Deliverables:** house kit variations (plaster, timber, slate roofs), two full interiors (stove, table laid, beds, stairs to an upper floor) using `farRoom`, `farFloor` and lamps, chapel with pews and bell, well, fences, woodpiles, carts, lane cobbles.
- **Verification:** walk into both houses and upstairs; lights stay within the 12-lamp budget at any spot.

### Phase 5 — The Pale Wood & the Ravine
- **File:** `src/far-wood.js`.
- **Goal:** a dense pale birch wood at `farSites.wood`, and south of it a deep ravine with a frozen creek, crossed by a footbridge and a fallen tree.
- **Deliverables:** birch kits (three sizes, three detail levels), fallen logs, ferns and frost grass kits, ravine carved across the country, frozen creek (`ICE`), footbridge (floors), a hunter's shelter with a lamp, rock faces.
- **Verification:** the wood stays at frame rate at its densest; the ravine can be crossed only by the bridge or the log.

### Phase 6 — The Rail Halt
- **File:** `src/far-rail.js`.
- **Goal:** a railway embankment that crosses the whole country at `z ≈ -284`, with a small halt at `farSites.halt`: platform, waiting room, signal, water tower and a handcar on the rails.
- **Deliverables:** embankment shaped with `field`, rails and sleepers (kit), a trestle where the line crosses a gully, the halt buildings with a lit waiting room (`farRoom`), signal post with a lamp, handcar, telegraph poles with wires.
- **Verification:** walk the platform and into the waiting room; the line reaches both edges of the country.

### Phase 7 — Far-Side Sound
- **File:** `src/far-sound.js`.
- **Goal:** the far side's own soundscape through `far.onSound` and `far.onFrame`: near-silence that makes small sounds loud.
- **Deliverables:** frost and stone footsteps by ground cover, deep low wind with no wind, the room's faint warmth heard through the doorway, the Mere's ice ticking, a bell that sounds once from the village, a train whistle very far off, lamps' faint hum.
- **Verification:** mute, pause and tab changes work; crossing the threshold crossfades without clicks.

### Phase 8 — Far-Side Anomalies
- **File:** `src/far-director.js`.
- **Goal:** the far side's own quiet anomalies through `far.onFrame` and far-side actors, under the same rule as the front: nothing happens in view.
- **Deliverables:** lamps that go out behind the viewer and are lit again ahead, the figure seen once at a distance in the village lane and never close, footprints in the frost that were not there before, the ruin's doorway briefly showing the room empty, the train halt's signal changing.
- **Verification:** every change happens out of view; `?still` and the presets stay untouched.

### Phase 9 — Integration, Presets & Build Lock
- **Files:** `src/main.js` (views `7`–`9`), `README.md`, tuning in any file, `index.html`.
- **Goal:** tie the areas together after phases 2–8 are merged: presets, lighting and haze tuning across areas, performance audit, final README.
- **Must wait** for every other phase.

### 7.1 What Can Be Built Side by Side

- **Phase 1** comes first and is the base for everything.
- **Phases 2, 3, 4, 5, 6, 7 and 8** can all be built side by side, each on its own branch off `far-side-phase-1`. Each one changes only its own `src/far-*.js` file and `index.html`.
- **Phase 9** waits for all of them.

### 7.2 Merge Order

1. Phase 1.
2. Phases 2–8, in any order.
3. Phase 9.

Notes for merging:
- Merge phase 1 with a merge commit, not a squash, so the branches built on it stay clean. If it is squashed, each later branch is rebased onto `main` (`git rebase --onto main far-side-phase-1`) before review.
- The PRs for phases 2–8 target `far-side-phase-1` while it is open, so each shows only its own changes; once phase 1 is merged they are retargeted to `main`.
- The only file two later phases share is the generated `index.html`. After each merge, the next branch merges `main` and rebuilds `index.html` with `node src/assemble.mjs`; never hand-merge it.

---

## 8. Performance & Load Budgets

| Metric | Front today | Far side target | Guardrail |
| --- | --- | --- | --- |
| Built `index.html` size | ~143 KB | No cap | Procedural only, no embedded media |
| Startup generation | ~1–1.5 s | ≤ 4 s on a laptop after all phases | Far side builds once at load; heavy loops in typed arrays |
| Triangles drawn per frame | ~0.5 M | ≤ 2 M | LOD kits, terrain quadtree, 32 m culling |
| Draw calls per frame | ~40 | ≤ 450 | One instanced call per kit per cell |
| Shadow re-bakes | Only when the director moves a prop | Far map at most once per 20 m walked | Static far geometry only |
| Lamps lighting a pixel | 9 fixed | 12 nearest | No per-lamp shadows |
| Frame pacing (desktop 1080p) | 60 fps | 60 fps | Existing adaptive resolution |

---

## 9. Verification & QA Checklist

1. **Build gate:** `node src/assemble.mjs` succeeds; the page opens from `file://` with the network off.
2. **Presets:** `?view=1&still`, `?view=2&still`, `?view=3&still`, `?view=4&still` are identical to before the far side existed.
3. **Controls:** click captures; mouse look turns all the way round; `Esc` releases; a click while captured reaches; touch drag and tap still work.
4. **Door:** opens and shuts on reach, from inside the room only; never opens into the viewer; the bar and cold light behave.
5. **Threshold:** from the room the doorway shows the far side; from behind the ruin it shows the room; from beside or inside the ruin it shows neither; walking through both ways flips the region without a jump; no flicker at the frame edges; no rain beyond the doorway.
6. **Far side:** walk to every site and the boundary; no holes in the terrain, no LOD cracks, no falling through floors; lamps and shadows hold; frame rate holds.
7. **Front untouched:** the watcher, the mirror, the puddles and all phase 6 interactions behave as before.

---

## 10. Decisions That Change the Old Plan

These are deliberate changes to rules in `PLAN.md`, listed so they can be disagreed with:

1. **The 150 KB size budget is dropped.** Spencer asked for no size limit.
2. **Drag-to-look is replaced by click-to-capture mouse look** with `Esc` to release. Drag stays for touch screens and as a fallback.
3. **The barred door opens.** `PLAN.md` made it "a heavily barred inner door that never opens"; now it is the way to the far side.
4. **The world is no longer just the clearing.** A second, much larger region exists behind the back door.
5. **No game UI is kept.** No crosshair or center dot even though reaching is now aimed at the middle of the screen.
6. **The far side has no wind and no rain.** The storm stays on the front.
7. **The director pauses on the far side** until phase 8 gives the far side its own anomalies.
8. **Two new preset views (`5`, `6`)** stand on the far side; `1`–`4` are unchanged.
9. **The depth range grows on the far side** (far plane 700 m); the front keeps its range while the door is shut.
