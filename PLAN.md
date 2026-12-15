# The Cabin — Atmospheric, Interior & Environmental Dread Plan

## 1. Vision, Tone & Design Pillars

*The Cabin* currently succeeds because it feels tangibly real: wet cedar shakes, rusted iron fasteners, rain-slicked soil, and a single warm lantern pushing back against pine fog. The next stage transforms it from a scenic nocturnal diorama into an **explorable, deeply unsettling threshold space**—a place that looks ordinary at first glance and quietly refuses to obey ordinary rules the longer you stay.

### Target Atmosphere: Otherworldly Dread (Not Halloween)

The experience should cultivate a sustained, creeping **sense of wrongness and dread**: the feeling of arriving somewhere rural, familiar, and dimly hospitable, only to realize the place is caught in a hairline fracture between worlds—and that something about your arrival was already expected.

| Do (Otherworldly Dread) | Don't (Halloween / Haunted-House Clichés) |
| --- | --- |
| Subtle contradictions between what you see outside, inside, and in reflections | Gore, blood smears, skulls, pumpkins, cobwebs, or grotesque decorations |
| Restraint, stillness, and silence that makes the player question their own memory | Jump scares, sudden loud stingers, chasing monsters, or screen-flashing horror |
| Architectural & perceptual anomalies that happen *just* outside direct sight | Visible teleporting, theatrical glowing portals, or sci-fi HUD overlays |
| Domestic objects arranged as if someone stepped out seconds ago—yet wrong on closer look | Generic "abandoned ruin" clutter or explanatory text notes spelling out a plot |
| Clean, naturalistic cinematography with barely perceptible optical/acoustic tension | Heavy VHS glitches, chromatic-aberration spam, or melodramatic color filters |

### Five Thematic Pillars

1. **The Ordinary World With Cracks in It.** Everything begins grounded in wet timber, soot, stone, and pine needles. The uncanny lands harder because the architecture and physics look authentic right up until they quietly contradict themselves.
2. **An Arrival That Feels Arranged.** The cabin is not merely deserted—the lantern is freshly burning, the hearth still holds live embers, the door stands ajar by just enough to look welcoming, and weathered markers line the trail. You feel drawn rather than stumbling upon it by chance.
3. **Unreliable Thresholds.** Crossing a boundary—porch to interior, interior back to porch, real view to puddle reflection—changes what occupies the room. Spaces do not agree across the glass.
4. **Time Held Out of Phase.** Motion behaves strangely around attention: a rocking chair stops the instant your gaze reaches it; a wall clock freezes while watched and jumps when ignored; suspended dust motes hesitate mid-air; the rain briefly holds its breath.
5. **The Unexplained & the Broken Tether.** Dread thrives on what stays closed and unanswered: a heavily barred inner door that never opens, a wall handset whose severed cord still hums with an open line, and a patient silhouette at the edge of the treeline that dissolves whenever you look closely.

---

## 2. Hard Technical Constraints

Every addition must preserve the repository's core engineering identity:

- **Zero external assets.** No 3D models, image textures, audio files, fonts, or network requests. Every triangle, texture pixel, foliage mask, shader effect, and audio waveform is synthesized procedurally in code at runtime.
- **Zero game engines or libraries.** Pure vanilla JavaScript, raw WebGL 2, GLSL ES 3.00, Canvas 2D procedural map generation, and the Web Audio API.
- **Single self-contained deliverable.** Source files remain modular under `src/` (classic global-scope scripts in explicit load order in `src/template.html`), assembled into one standalone offline `index.html` via `node src/assemble.mjs`. The build script's strict external-reference gate (`src=`, `href=`, `http://`, `https://`, `fetch(`) remains enforced.
- **Preservation of existing camera modes and determinism.**
  - Preset views (`1`, `2`, `3`) and `?still` / `?still&samples=N` must remain 100% deterministic at `t = 0` so initial exterior framing retains parity with `cabin-4k.png` (enhanced by genuine interior depth behind the glass).
  - Adaptive resolution scaling, `prefers-reduced-motion`, LDR fallback when `EXT_color_buffer_float` is absent, and WebGL context-loss recovery must continue working cleanly.
- **No intrusive game UI.** No floating interaction prompts, minimaps, crosshairs, or text banners. All storytelling is diegetic and environmental; the minimal `H` controls overlay remains hidden until toggled.

---

## 3. Spatial & Architectural Blueprint

All dimensions below align directly to the existing coordinate frame in `src/cabin.js` and `src/forest.js` (metres, `Y` up, porch facing `+Z`, interior extending toward `-Z`).

### 3.1 Existing Shell Audit & Required Structural Changes

Today `src/cabin.js` builds a closed exterior shell with three structural shortcuts that must be converted into real architecture:

1. **Solid front & side walls behind painted window quads (`cabin.js:52-55, 81-85`).** Front walls (`z = -0.19`) and side walls (`x = ±3.39`) are unbroken boxes with opaque `WINDOW` quads glued on the outside. These must be rebuilt as framed wall segments with **true rectangular window openings**, recessed jambs, interior casings, and two-sided translucent glass panes.
2. **Interior baffle wall & stub floor (`cabin.js:58-59`).** The dark blocker box at `z = -2.8` and `2.4 m` stub floor behind the door are removed and replaced with a full `6.56 m × 5.26 m` interior room (`x ∈ [-3.28, +3.28]`, `z ∈ [-5.57, -0.31]`, floor top `y = 0.78`).
3. **Unfinished exterior backsides & rear forest (`cabin.js:8-18, 60-69`; `forest.js:147-155`).** Currently `yaw` is clamped to `[-1.42, 1.152]`, hiding that the back wall lacks horizontal cladding, the left/back walls lack rubble footing stones, and `treeLine()` places almost no trees for `z > 12` behind the player. Unlocking full 360° lookaround requires finishing the cabin's left/back exterior masonry and clapboards and extending terrain, trees, brush, and fog behind the trailhead (`z` out to `+46`).

### 3.2 Interior Floor Plan (Top-Down, `y = 0.78`)

```text
                           z = -5.57 (Rear Inner Wall)
         +------------------------------------------------------------+
         |  [BOLTED INNER DOOR]        (Tarnished)       [WINDOW 5]   |
         |   sealed partition           Wall Mirror      (Boarded /   |
         |  w/ cold seam below          on back wall      Dark Glass) |
         |   x: -2.9..-1.7                                            |
         |                                                +----------+|
         |  [LOFT LADDER]                                 |  STONE   ||
         |   up to front/rear                             |  HEARTH  ||
x=-3.28  |   sleeping loft                                | & MANTEL || x=+3.28
(Left    |                                                | aligned  || (Right
 Wall)   | [WINDOW 6]             +--------------+        | to roof  ||  Wall)
         | (Moonward              |  PLANK TABLE |        | chimney  ||
         |  Slit -X)              |  oil lamp,   |        | x: 2.595 ||
         |                        |  sketch, cup |        | z:-3.568 ||
         |  [WALL HANDSET]        +--------------+        +----------+|
         |   severed cord             [Stool]                         |
         |   & wall clock                                             |
         |                                               [WINDOW 4]   |
         |  * WATCHER ANCHOR                               (Side      |
         |    (-2.41, -0.52)          [Ajar Door           Window)    |
         |    (behind W1)              hinge +0.558]                  |
         +--[WINDOW 1]--------------/ /--------------[WINDOW 2]-------+
         |        (z = -0.31 / Front Inner Wall / z = 0.00)           |
         |   Lantern (-0.93, 2.55, 0.91)              [Rocking Chair] |
         |                   PORCH DECK (z: 0..1.9)    (2.61, 0.91)   |
         +------------------[  PORCH STEPS  ]-------------------------+
                             z: 1.9 .. 3.4 -> Trail (+Z)
```

### 3.3 Vertical Section & Overhead Loft

- **Floorboards (`y = 0.78`).** Individual weathered wide planks running along `Z` with subtle height jitter, iron nail heads, and slightly darker damp staining just inside the doorway threshold.
- **Interior Walls (`y = 0.78` to `3.95`).** Darkened rough-sawn horizontal boards framed by exposed vertical timber studs, corner posts, baseboards, and top wall plates.
- **Stone Hearth & Chimney Breast (`x ∈ [2.25, 3.28]`, `z ∈ [-4.15, -2.98]`).** Rises straight from the floorboards through the roof deck to meet the existing exterior stone chimney (`x = 2.595, z = -3.568`). Contains charred logs, gray ash bed, glowing low embers (`EMBER` material), and a blackened iron kettle hook.
- **Partial Timber Loft (`y = 3.65`, `z ∈ [-1.95, -0.31]` across the front gable or rear half).** Explains the warm amber light visible in the front attic window (`id === 3`, `y = 5.152`). Accessible visually via a leaning timber ladder and exposed floor joists; shadowed upper crawlspace contains only a dim tucked lantern glow and rough crates—plus an alternate upper anchor for the Watcher on later cycles.
- **Exposed Roof Underside (`y = 3.95` to `7.05`).** Interior rafters, ridge board, purlins, and collar ties visible when looking upward inside, reinforcing claustrophobic vertical scale while keeping the exterior shake roof geometry intact.
- **Moonward Left-Wall Casement (`Window 6`, `x = -3.54`, `y = 2.25`, `z = -3.10`).** Because `moon = norm([-0.618, 0.313, -0.807])` illuminates from the `-X / -Z` quadrant, adding a narrow, partially boarded casement on the left wall lets real 4096×4096 lunar shadow-mapped moonlight slice diagonally across the interior floorboards and dust motes.

### 3.4 Surrounding Exterior Expansion

- **360° Forest Enclosure.** Extend `land()` to `z ∈ [-66, +46]` and populate `treeLine()`, `splitRail()`, `brush()`, and `understory()` behind the starting camera (`z > 12`) so turning around reveals the wet trail curving away into dense, fog-choked pines rather than an open horizon.
- **Side Clearing & Woodpile Access.** Allow walking off the trail edge to the right-side clearing (`x ∈ [3.7, 5.8]`, `z ∈ [-4.6, 3.2]`) beside the stacked logs (`logs()`), letting players peer into the hearth-lit side window (`id === 4`), the dark boarded rear window (`id === 5`), and a deep gap in the pines where the **atmospheric seam** occasionally manifests.
- **Trail Prearrangement Markers.** Three small, unassuming weathered cairns / notched wooden stakes beside the split-rail fence and porch steps—subtle enough to seem mundane at first, eerie once noticed.

---

## 4. The Environmental Anomaly & Dread System

A dedicated, zero-UI **Dread & Observation Director** (`src/anomalies.js`) orchestrates every uncanny phenomenon using strict spatial, visibility, and pacing rules. Anomalies never trigger randomly on-screen; they react to **threshold crossings**, **line-of-sight occlusion**, **sustained staring/zooming**, and **dwell time**.

### 4.1 Core State Model & Visibility Guards

```text
Zones:
  TRAIL          -> z > 3.35 (or side clearing x > 3.55)
  STEPS          -> 1.85 < z <= 3.35, |x| <= 1.05
  PORCH          -> 0.05 < z <= 1.85, |x| <= 3.45
  THRESHOLD      -> -0.32 <= z <= 0.05, |x| <= 0.65
  INTERIOR       -> z < -0.32, |x| <= 3.28, z >= -5.57

Tracked State:
  zone, prevZone
  interiorVisits       // increments each time player settles inside (z < -0.85)
  exteriorReturns      // increments each time player exits back to PORCH/TRAIL after a visit
  dread                // smooth scalar [0..1] driven by visits, dwell time, and proximity to seams
  watcherState         // 'WINDOW_1' | 'ABSENT_INSIDE' | 'WINDOW_1_TILT' | 'ATTIC_3' | 'WINDOW_5' | 'REFLECTION_ONLY'
  watcherSeenOutside   // confirms player actually looked at Window 1 before first entry
  rockerPhase / angle  // slowly drifts off-camera, locks rigid when inside view frustum
  clockMinutes         // stops while watched, jumps +17..+34 min when unseen
  stormBreathTimer     // brief 1.5s rain & drip silence on key threshold contradictions
```

**Unbreakable Sightline Rule (`isPointObserved(worldPos, eye, forward, fov, occluders)`):**
Any state change that adds, removes, or moves a physical object MUST pass one of two conditions before committing:
1. The anchor lies outside the camera view frustum (`dot(norm(worldPos - eye), forward) < cos(fov * 0.65)`), **or**
2. A solid wall/jamb raycast (`segmentHitsCabinWall(eye, worldPos)`) confirms complete architectural occlusion.

### 4.2 Signature Illusion: The Window Watcher

The left front window (`Window 1`, center `[-2.208, 2.073, 0.1]`) already contains a shadowy silhouette in `behindGlass()`. Converting the cabin into a real interior turns this into the centerpiece dread mechanic:

- **Natural Geometric Blind Spot (Zero Pop-In Guarantee).**
  - The Watcher's interior anchor sits at `(-2.41, 0.78..2.45, -0.52)`—directly behind the left half of `Window 1` (matching the original silhouette's `q.x = 0.356` alignment).
  - The front door opening spans `x ∈ [-0.55, +0.55]` at `z = 0`, separated from `Window 1` by `~1.5 m` of solid timber wall (`x ∈ [-1.52, -0.58]`).
  - Mathematically, any sightline from the doorway (`x ≈ 0, z ∈ [-0.45, +0.45]`) toward `(-2.41, -0.52)` intersects the solid front wall. Therefore, **crossing the doorway in either direction inherently occludes the Watcher's anchor**.
- **Two-Layer Representation.**
  - **3D Silhouette Mesh (`figureStream`):** A minimal, deeply shadowed, slightly tall human form standing motionless behind the tattered curtain—no facial features, low-albedo rim-absorbing shader so even flashlight-close porch inspection resolves only a still, dark shape behind wet sooty glass.
  - **Glass Condensation & Soot Modulation (`glassFS`):** When `watcherVisibleInMain === true`, the exterior pane adds a subtle dark transmittance silhouette + soft breath-fog bloom on the glass right in front of the figure's head. When `watcherVisibleInMain === false` (inside), the 3D mesh is omitted, the soot silhouette clears cleanly, and only a **faint, fading condensation ring** remains on the interior glass pane for ~8 seconds—proof that *something* was just pressed near the pane, even though the corner is completely empty.
- **Exact Lifecycle Across Visits:**
  1. **Initial Approach (Trail & Porch, `exteriorReturns === 0`).** The Watcher stands motionless behind `Window 1`. Walking right up to the porch glass does *not* make it jump or vanish; it remains unnaturally still behind the rain-streaked curtain, subtly receding ~8 cm deeper into the dark if the player zooms straight in.
  2. **First Entry (`interiorVisits === 1`).** As the player steps through the ajar door (`z < -0.15`), the door jamb occludes `(-2.41, -0.52)` and `watcherState` flips to `ABSENT_INSIDE`. Turning left inside reveals an empty wooden corner, fluttering thin curtain, cold air, and the faint fading condensation halo on the glass.
  3. **First Exit (`exteriorReturns === 1`).** Stepping back out through the doorway (`z > +0.15`) again occludes the corner; `watcherState` flips back to `WINDOW_1` (or `WINDOW_1_TILT`—head canted ~11° toward the doorway). Looking back at `Window 1` from the porch or trail shows the figure standing right where it was before. Simultaneously, `stormBreathTimer` triggers a subtle 1.5-second hush in the rain drips.
  4. **Escalation on Later Cycles (`exteriorReturns >= 2`).**
     - Cycle 2: On entering a second time, the wooden stool near the table has quietly turned to face the doorway instead of the hearth. On exiting, `Window 1` is unexpectedly **empty**, and the Watcher stands silently behind the lit **attic gable window (`Window 3`, `y = 5.152`)** looking down at the porch.
     - Cycle 3+: Occasionally stands behind the dark boarded right-side rear window (`Window 5`) when the player walks around the side clearing, or disappears from the windows completely while persisting **only in the water puddle reflection**.

### 4.3 Reflection Discrepancies (Puddle & Interior Mirror)

`src/render.js` already executes a dedicated half-resolution mirrored pass (`reflected: 1`) for the trail puddles (`pond`). Exploiting that existing pass yields profound uncanny dissonance at virtually zero GPU cost:

- **The Puddle Remembers.** Dynamic actors carry independent `drawInMain` and `drawInMirror` visibility flags. Even after `Window 1` empties (or while the porch stands vacant behind you), `reflected === 1` can render the Watcher standing in the window—or standing motionlessly on the porch beside the lantern—only visible when looking down into the wet trail puddle.
- **The Impossible Distant Silhouette.** A tall, narrow, weathered spire / ruined archway silhouette (`reflectionAnomalyStream`) rises far behind the cabin's roof ridge (`z ≈ -36, y ∈ [4, 24]`), **rendered strictly when `reflected === 1`** (and briefly glimpsed at very low opacity when looking *outward* through the warped interior window glass). Looking straight up into the real misty sky reveals only pines and moonlit clouds.
- **Tarnished Interior Wall Mirror.** Mounted on the cabin's back wall (`z = -5.54, x = +0.25, y = 2.15`). Rather than requiring an expensive second real-time reflection pass, it renders a **dedicated low-resolution planar/cubemap or stylized dark-glass mirror pass** (updated only while inside the cabin, reusing the existing `mirror` framebuffer since the outdoor trail puddles are invisible from inside!). Because it reuses the exact same `mirror` FBO (`51.5%` res), it costs **zero extra render targets**—and subtly disagrees with the room: in the tarnished silvered glass, the ajar front door behind you appears *closed*, or a faint dark figure stands in the doorway that disappears when you spin around.

### 4.4 Interior & Architectural Anomalies

1. **The Sealed Inner Door (Rear-Left Partition / Cellar Door).**
   - Placed along the rear-left wall (`x ∈ [-2.85, -1.75], z = -5.52`)—a heavy planked door barred from the *inside* of the cabin with a rusted iron hasp and thick timber crossbar.
   - A razor-thin horizontal seam along the floor threshold and vertical hinge crack emits a **pale, cold, greenish-white light** (distinct from both the warm hearth orange and cool blue moonlight) with slow wispy curl.
   - Attempting to interact (`E` / click) produces a heavy dull rattle of the iron latch without opening. When `dread > 0.4` and the player has their back turned to it, a single muffled hollow thump or dry timber shift sounds from behind the planks.
2. **The Severed Wall Handset (Broken Tether).**
   - A weathered dark-bakelite wall telephone mounted on the left interior timber stud (`x = -3.22, y = 2.02, z = -2.15`).
   - Its coiled cord hangs down and terminates visibly in a **cleanly frayed/cut stump** inches above the floorboards—clearly disconnected from anything.
   - Despite being severed, approaching within `1.8 m` reveals a faint warm-filament hum, quiet intermittent relay clicks, and a hollow, distant open-line room-tone synthesized in Web Audio. Interacting briefly raises the eerie carrier tone and triggers a faint rhythmic triple-click—as if something on the other end waited for you to lift it.
3. **The Gaze-Locked Wall Clock.**
   - A rustic wooden pendulum wall clock (`x = -3.22, y = 2.68, z = -3.45`) with a procedurally painted Roman/aged dial and moving brass hands + pendulum (`clockHandStream`, `pendulumStream`).
   - While outside the camera frustum, it ticks at an unsettling, slightly uneven cadence (`0.93 s`–`1.09 s`). The moment your gaze falls within ~22° of the clock face, the pendulum arrests gently and the ticking stops. Looking away and looking back shows the minute hand jumped forward (or backward) by 18–35 minutes.
4. **The Table Arrangement & Procedural Sketch.**
   - Rough plank table (`x = -0.35, z = -3.15`) holding a glowing brass/glass oil lamp, a chipped enamel mug (with faint curling vapor only on Visit 1, stone cold on Visit 2), and a **procedurally drawn charcoal/ink map sheet** generated onto a `512×512` Canvas 2D texture (`maps.js`): an austere, wordless ink diagram showing a winding creek/trail, a small pitched-roof cabin, a tall arched spire beyond trees, and a vertical hairline fracture slicing through the paper—no readable prose or lore dumps, pure visual unease.
5. **Suspended Dust Motes & Subtle Spatial Wrongness.**
   - ~650 instanced dust motes drifting inside the cabin lit by the oil lamp, hearth, and lunar window rays. Whenever `dread > 0.55` or right before an off-camera shift, their drift velocity eases smoothly to near-zero—hanging frozen in mid-air for 2–3 seconds before resuming.
   - Looking *out* through the cabin's interior windows subtly warps the distant mist color and moon-glare through the hand-blown glass ripples, briefly revealing distant shapes in the trees that vanish when stepped outside.

### 4.5 Exterior Perceptual & Environmental Anomalies

1. **The Porch Rocking Chair (`chair()`).**
   - Extracted from static `solid` into dynamic `rockerStream` pivoted on its curved rockers (`[2.61, 0.79, 0.907]`).
   - When unobserved (e.g., while you are inside the cabin, or walking down the trail looking away), it rocks gently with a muffled wooden creak and subtly rotates `14°–22°` to face the doorway. The instant it enters your view frustum, motion damps smoothly to dead stillness over `0.15 s`—catching you just late enough to wonder if it moved.
2. **Perched Deadwood Birds.**
   - 5 minimal procedural dark bird silhouettes perched high in the bare hardwood branches (`deadwood()` near `(-4.69, 3.428)` and `(-1.934, 8.05)`), silhouetted cleanly against the bright moonlit mist.
   - Motionless and facing the trail on arrival. After your first interior visit, they turn silently to face the cabin doorway; on a later exit, all five are gone without a sound of wings—leaving only a single distant, slightly pitch-bent nocturnal bird call.
3. **The Treeline Mist-Presence.**
   - Far across the split-rail fence among the dark pines (`r ≈ 14–22 m`), a tall, narrow, soft-edged silhouette formed from thickened dark-mist geometry (`fogPresenceStream`) stands motionless between trunks after `exteriorReturns >= 1`.
   - Driven by a view-angle & zoom-aware dissolve shader: zooming in (`fov < 0.55`), staring directly for > 2.5 s, or walking toward it causes it to thin seamlessly into ordinary drifting fog—never allowing a clean look, never rushing the player.
4. **The Hairline Atmospheric Seam.**
   - Tucked at the dark border of the right-side clearing (`x ≈ 5.6, z ≈ -4.8`) and echoed subtly beneath the sealed rear cabin door: a narrow vertical shimmer (`0.18 m × 2.6 m`) where air refracts slightly (screen-space UV ripple over the background color), local mist pulls *inward* instead of drifting with the wind, rain streaks bend around it, and audio drops into a barometric low-pass vacuum.

---

## 5. Module-by-Module Technical Architecture

This section maps every design element onto concrete files, load order, shaders, buffers, and interfaces while keeping `src/` clean and readable.

### 5.1 Script Load Order (`src/template.html`)

Preserve the classic global-script chain in `src/template.html` with two focused new modules:

```html
<script src="geometry.js"></script>
<script src="cabin.js"></script>
<script src="interior.js"></script>    <!-- NEW: interior room, hearth, loft, props, dynamic actor streams -->
<script src="forest.js"></script>
<script src="details.js"></script>
<script src="maps.js"></script>
<script src="anomalies.js"></script>   <!-- NEW: zone/visibility state machine & dread director -->
<script src="lighting.js"></script>
<script src="rain.js"></script>
<script src="render.js"></script>
<script src="sound.js"></script>
<script src="main.js"></script>
```

### 5.2 Geometry & Materials (`src/geometry.js`)

- **New Material IDs** (extending lines 44–46; `CLOTH = 18` is already reserved and activated):
  - `CLOTH = 18`: Backlit woven curtain drapery (subtle wind sway near open windows, warm subsurface light transmission).
  - `EMBER = 19`: Pulsing hearth coals & ash glow (driven by `hearthFire` uniform, dark charred crust over deep orange-red veins).
  - `MIRROR_SURF = 20`: Tarnished interior mirror sampling the reused `mirrorMap` with dark silvering patina and edge oxidation.
  - `PAPER = 21`: Procedural table sketch & wall clock dial sampling a dedicated `propAtlas` texture (`512×512` Canvas 2D atlas).
  - `GLASS_PANE = 22`: Translucent dirty, rain-beaded window glass drawn in the alpha-blended `glass` pass (supports frost/soot/condensation halo).
  - `SHADOW_FIG = 23`: Rim-absorbing low-albedo Watcher & treeline mist-presence shader (soft Fresnel edge dissolve, distance/zoom fade).
  - `SEAM_RIFT = 24`: Subtle refractive atmospheric seam & cold light slit beneath the sealed door.
- **Streams & Dynamic Actors:**
  - Keep existing static streams: `terrain`, `solid`, `plants`, `woods`, `pond`.
  - Add static translucent stream: `glass` (window panes, frosted overlays, cold-seam glow).
  - Add `DynamicActor` helper wrapping a tiny `Stream` plus `{ model: Float32Array(16), alpha: 1, flags: 0, drawInMain: true, drawInMirror: true, castShadow: false }` so moving/toggled props (`door`, `rocker`, `watcher`, `clockHands`, `pendulum`, `stool`, `birds`, `fogPresence`, `reflectionSpire`, `mirrorDoorOverlay`) upload **once at startup** and transform on the GPU via `uniform mat4 uModel`.
- **New Geometry Helpers:**
  - `wallWithOpening(center, width, height, depth, openings[], col, mat)`: Generates segmented wall boxes cleanly around arbitrary rectangular cutouts without overlapping faces or Z-fighting.
  - `curtain(p, w, h, n, openAmt, col)`: Procedural pleated sinusoidal cloth mesh for window drapes (`CLOTH`).
  - `lathe(origin, profile[][2], segments, col, mat)`: Revolved geometry for the interior oil lamp chimney/reservoir, enamel mug, kettle, and handset bells.
  - `mat4Translate / mat4RotateY / mat4RotateX / mat4Pivot`: Compact 4×4 matrix builders for hinged door, rocker sway, clock hands, and Watcher anchors.

### 5.3 Procedural Textures (`src/maps.js`)

- **Prop & Detail Atlas (`propAtlas`, `512×512` RGBA8 via Canvas 2D):**
  - Quadrant `(0, 0)`: Hand-drawn charcoal/ink map sketch for the cabin table (creek line, cabin glyph, spire silhouette, hairline split).
  - Quadrant `(1, 0)`: Aged cream-and-soot clock face with Roman numerals and worn ticks.
  - Quadrant `(0, 1)`: Tarnished silver mirror oxidation mask (dark spotted edges, vertical moisture streaks, clearer center).
  - Quadrant `(1, 1)`: Window glass grime, subtle vertical rain-bead tracks, and localized breath-condensation ring for `Window 1`.
- **Keep Existing GPU Relief Array (`relief`, 4×1024²)** unchanged for wood, bark, stone, and soil—reuse wood/stone channels with darker interior tinting and wet/soot shading inside the cabin so startup VRAM and shader generation time barely change.

### 5.4 Cabin Shell Refactor & Interior Builder (`src/cabin.js`, `src/interior.js`)

- **`src/cabin.js` updates:**
  - Replace solid front/side walls with `wallWithOpening()` cutouts matching `Window 1` (`[-2.208, 2.073]`), `Window 2` (`[+2.206, 2.073]`), `Window 3` (`[0, 5.152]` in the front gable boards), `Window 4` (`z = -1.89`), `Window 5` (`z = -4.39`), and new moonward `Window 6` (`x = -3.54, z = -3.10`).
  - Finish exterior cladding on the rear wall (`z = -5.69`) and rubble foundation stones along the left (`x = -3.5`) and rear (`z = -5.68`) footings.
  - Refactor `sash()`: Keep exterior frame, muntins, sills, and salvage boards in `solid`; move actual glass panes into `glass` stream (`GLASS_PANE`, two-sided with per-window `id` encoded in `uv.x` just like today) and add interior wooden window trim.
  - Remove the old interior baffle box (`cabin.js:58`), old stub floor (`cabin.js:59`), and fake door-crack `GLOW` strips (`cabin.js:138-139`)—replaced by genuine interior light spilling naturally through the open doorway!
  - Extract the front door leaf (`door()`) into `actors.door` pivoted cleanly around hinge `[0.558, 0.8, -0.026]` (resting at the exact original `44.2°` angle at `t = 0`, swinging smoothly open to `~98°` as the player approaches or interacts).
  - Extract the porch rocking chair (`chair()`) into `actors.rocker` pivoted on its rocker contact line (`[2.61, 0.79, 0.907]`).
- **`src/interior.js` (new):**
  - Builds full plank floorboards (`y = 0.78`), interior timber wall sheathing & framing studs, ceiling joists, partial overhead sleeping loft (`y = 3.65`) with leaning ladder, exposed roof rafters & collar ties.
  - Builds stone fireplace & chimney breast aligned directly under `[2.595, y, -3.568]` with charred logs, glowing ember bed (`EMBER`), mantel shelf, and iron hook.
  - Builds the **sealed rear-left inner door** (heavy planks, iron hasp, timber crossbar, glowing cold threshold seam).
  - Builds domestic props: rough plank table, brass/glass oil lamp (emissive wick + glass chimney), chipped mug, procedural sketch sheet (`PAPER`), tarnished back-wall mirror (`MIRROR_SURF`), wall clock body + dynamic `actors.clockHands` & `actors.pendulum`, wall telephone body + visibly **severed coiled cord** hanging over the floorboards, window curtains (`CLOTH`), wooden stool (`actors.stool`), corner wood-box, and subtle floor stains/rugs.
  - Builds `actors.watcher` (minimal dark silhouette figure, `SHADOW_FIG`, height `1.74 m`, zero cartoonish detail) and `actors.mirrorDoorClosed` (a closed-door slab visible ONLY when `reflected === 1` inside the cabin mirror!).

### 5.5 Exterior World Expansion (`src/forest.js`, `src/details.js`)

- Extend `land()` Z range from `[-66, 25]` to `[-66, 46]` (coarser step beyond `z > 18` to keep vertex count modest).
- Extend `treeLine()` to surround `z ∈ [12, 42]` behind the trailhead, curving the trail slightly out of sight into mist so turning around feels enclosed and isolating.
- Add right-side clearing ground flattening (`x ∈ [3.6, 6.2]`, `z ∈ [-4.8, 3.4]`) around the firewood stack.
- Add three subtle stacked-stone / notched-stake trail markers along the fence (`details.js`).
- Build `actors.birds` (5 dark perched silhouettes in the deadwood branches), `actors.fogPresence` (soft mist-bound vertical silhouette at the dark pine border), `actors.reflectionSpire` (distant narrow arched spire silhouette at `(x = -4.2, z = -34)` drawn ONLY in `reflected === 1`), and the vertical hairline atmospheric seam quad at `(5.6, 1.35, -4.8)` (`SEAM_RIFT`).

### 5.6 Shaders & Lighting Pipeline (`src/lighting.js`, `src/rain.js`, `src/render.js`)

#### Lighting & Shadow Architecture
- **Three Shadow Maps (All Baked Once at Startup—Zero Extra Per-Frame Shadow Cost for Static World):**
  1. `lunar` (up to `4096×4096` ortho)—re-baked with the open window cutouts so moonlight genuinely streams through `Window 6`, `Window 3`, and the doorway onto interior floorboards!
  2. `porch` (`1536×1536` perspective from `lamp = [-0.93, 2.55, 0.91]`)—unchanged exterior coverage.
  3. `interiorShadow` (`1024×1024` shadow map from the interior oil lamp / hearth volume—using a downward-tilted wide-FOV perspective or dual-hemisphere depth map covering the cabin room) so the table, hearth, loft joists, and curtains cast crisp, moody interior shadows!
- **Interior Light Sources in `sceneFS`:**
  - `hearthPos = [2.72, 1.18, -3.56]` — deep ember-orange light driven by slow, organic `hearthFire` flicker.
  - `tableLampPos = [-0.62, 1.98, -2.95]` — warm kerosene amber driven by `interiorFire`, gently dimming by up to ~25% when `dread` peaks or anomalies transition.
  - `coldSeamPos = [-2.30, 0.85, -5.45]` — faint, tight-radius (`r < 1.8 m`) sickly pale-cyan floor spill seeping under the sealed inner door.
  - **Clean Enclosure Separation:** Update the interior bounding box from the old `z > -3.12` stub to the true cabin interior (`x ∈ [-3.28, 3.28]`, `z ∈ [-5.57, -0.05]`, `y ∈ [0.75, 6.95]`):
    - Suppress outdoor sky `ambient` to ~`0.045` inside (except near window openings), letting warm interior lights and lunar window shafts dominate.
    - Suppress heavy outdoor `mist()` inside while keeping a faint warm interior haze.
    - Attenuate outdoor `airLight()` god-rays when a ray segment is inside the roofed cabin unless illuminated by `lunarShadow` (allowing genuine diagonal moonlight beams through `Window 6`!).
- **Dual-Pass Scene + Translucent Glass + Interior Dust (`render.js`, `rain.js`):**
  1. **Mirror Pass (`mirror` FBO, 51.5% res):**
     - When `eye` is **outside** (`zone !== INTERIOR`), render the existing `Y`-mirrored puddle reflection (`flip` matrix), passing `reflected = 1`—including `reflectionAnomalyStream` (distant spire) and reflection-override `watcher`!
     - When `eye` is **inside** (`zone === INTERIOR`), repurpose the **exact same `mirror` FBO** to render the planar reflection of the cabin interior across the back-wall mirror plane (`z = -5.54`), passing `reflected = 2` (tarnished mirror mode, where `mirrorDoorClosed` or doorway shadow can appear!). Zero extra framebuffer memory!
  2. **Main Opaque Pass (`main` FBO):** Sky -> Static opaque streams (`solid`, `terrain`, `plants`, `woods`, `pond`) -> Dynamic opaque actors (`uModel` transform per actor, checking `drawInMain`).
  3. **Translucent Glass & Seam Pass (into `main` FBO, `DEPTH_TEST` ON, `depthMask(false)`, `SRC_ALPHA / ONE_MINUS_SRC_ALPHA`):**
     - Draws `glass` stream (dirty/rain-streaked window panes with animated running raindrop trickles on the outer face, warm soot scattering, and fading condensation halo on `Window 1`), plus `fogPresence` (soft Fresnel-dissolving dark mist silhouette) and `SEAM_RIFT` distortion.
     - Note: To keep `depthMap` accurate for SSAO (`ambientShadow`) and rain occlusion, glass writes color only, not depth.
  4. **Post-Processing (`finishFS`):** Existing SSAO, lunar shafts, chimney smoke, mip bloom, lantern flare, ACES filmic tone map, and TAA reprojection. Add two **ultra-restrained** dread uniforms (`uDread`, `uSeamProx`):
     - Subtle breathing peripheral vignette tightening (`+0.06` max at peak dread).
     - Barely perceptible horizontal air-shimmer localized strictly within screen projection of the atmospheric seam (never full-screen glitching).
  5. **Rain & Interior Dust Pass (`rain.js`):**
     - Expand the existing cabin rain-cull box (`rain.js:28`) to match the full finished roof and rear wall cleanly.
     - Add `uStormFlow` uniform (`1.0` normal, easing briefly to `0.06` during a 1.5s `stormBreath` hush) so rain visibly slows/hesitates along with the audio hush.
     - Add a second lightweight instanced pass (`650` quads) for **interior dust motes** inside `x ∈ [-3.1, 3.1], y ∈ [1.0, 4.2], z ∈ [-5.3, -0.5]`, lit by `tableLampPos`, `hearthPos`, and `lunarShadow`, slowing to an eerie freeze when `uDustFreeze` approaches `1.0`.

### 5.7 Spatial & Dread-Reactive Procedural Audio (`src/sound.js`)

Refactor `ambience()` to return a controller object `{ ctx, update(state, dt), trigger(event, pan), setAudible(on) }` rather than a static fire-and-forget `AudioContext`—still 100% Web Audio API synthesis, zero audio files:

- **Acoustic Zone Crossfade (`outdoor ↔ porch ↔ interior`):**
  - Route the existing 4 rain/wind noise washes through a dynamic master outdoor lowpass filter (`9000 Hz` outdoor -> `4200 Hz` under porch roof -> `620 Hz` inside cabin, plus soft rain-on-cedar-roof patter resonance inside).
  - Crossfade in interior acoustic layers smoothly across `z ∈ [-0.45, +0.25]`:
    - **Hearth crackle & ember warmth:** Low 85 Hz resonant murmur + stochastic high-passed short noise pops panned toward the hearth relative to player `yaw`.
    - **Cabin room-tone & wood settles:** Very quiet resonant cavity noise (`140 Hz`, `Q = 6`) with rare, faint stereo-panned timber creaks (every 18–35 s).
- **Surface-Matched Footsteps (Synced to `walk` Cycle):**
  - Triggered at zero-crossings of `sin(walk * 9.84)` (matching existing head-bob cadence):
    - Trail: damp mud/gravel filtered noise burst + muted low thump.
    - Porch steps / deck: hollow wet timber thud.
    - Interior floorboards: crisp wooden step + subtle creak harmonic; at `dread > 0.6`, 1-in-9 chance of a **barely audible delayed trailing creak** `0.35 s` after the player stops walking.
- **Diegetic Anomaly Sound Layers (Stereo-Panned to World Position):**
  - **Wall Clock:** Sharp short bandpass impulse (`~2400 Hz` tick / `~1900 Hz` tock) at slightly drifting intervals; silenced instantaneously whenever `state.watchingClock === true`.
  - **Severed Wall Handset:** Faint spatialized 60 Hz hum + whisper-quiet detuned open-line harmonic (`348 Hz + 437 Hz`) audible only within `2.2 m`, plus crisp mechanical relay clicks on interaction.
  - **Sealed Inner Door:** Barometric pressure-drop sub-tone (`36 Hz` + `36.4 Hz` beating sine) audible near the rear-left threshold, plus a muted hollow wood rattle if tried, and rare distant shift when back is turned.
  - **Porch Rocker:** Dry wooden groan triggered softly when unseen motion stops.
  - **Storm Breath Hush:** Smooth `0.25 s` gain dip of rain & drips during key Watcher return moments, followed by quiet recovery `1.5 s` later.
  - **Altered Distant Bird Call:** Rare FM-synthesized hollow nocturnal call (slightly too pure and steady in pitch) when perched birds disappear.

### 5.8 Navigation, Collision & Interaction (`src/main.js`)

- **Unlock Full 360° Yaw:** Remove `clamp(yaw, -1.42, 1.152)` so players can turn smoothly in any direction (`pitch` remains clamped to `[-1.25, +1.25]` so you can inspect the floorboards, hearth, rafters, and attic loft).
- **Multi-Zone 2D Walkable Area + Slide Collision (`step(side, forward)`):**
  - Define convex walkable zones (with smooth overlap at transitions):
    1. **Trail** (`z ∈ [3.35, 15.2]`, width following `trail(z) ± halfWidth`)
    2. **Right Side Clearing** (`x ∈ [3.55, 5.75]`, `z ∈ [-4.6, 3.55]`, connected via a short spur at `z ∈ [2.2, 3.6]`, avoiding the woodpile AABB `x ∈ [3.50, 4.50], z ∈ [-3.75, -1.50]`)
    3. **Porch Steps** (`x ∈ [-0.85, +0.85]`, `z ∈ [1.85, 3.40]`, smooth ramp height)
    4. **Porch Deck** (`x ∈ [-3.18, +3.18]`, `z ∈ [0.16, 1.72]`, circle collider around rocking chair `[2.61, 0.91, r = 0.56]`)
    5. **Doorway Passage** (`x ∈ [-0.38, +0.38]`, `z ∈ [-0.42, +0.25]`, smoothly triggering the ajar door to swing wider as player approaches `z < 0.75`)
    6. **Cabin Interior** (`x ∈ [-3.02, +3.02]`, `z ∈ [-5.28, -0.40]`, sliding AABB/circle colliders around: stone hearth `[2.20..3.28, -4.18..-2.95]`, plank table `[-1.08..+0.38, -3.65..-2.65]`, stool, loft ladder base `[-3.05..-2.35, -4.35..-3.65]`)
  - Implement wall-sliding resolution (test full `(nx, nz)`, then fallback to `(nx, z)` or `(x, nz)`) so brushing against porch railings, door jambs, or interior walls slides effortlessly without snagging. Keep player radius `>= 0.26 m` to prevent near-plane (`0.055 m`) wall clipping.
  - Smooth `eyeHeight` interpolation across zones: `ground(x, z) + 1.42` on trail/clearing, ramp on stairs, `0.78 + 1.42 = 2.20` on porch & inside cabin (comfortably clearing the `3.11 m` doorway header).
- **Subtle Diegetic Interactions (`E` or short click without drag):**
  - Raycast forward (`maxDist = 2.1 m`) against 4 quiet interactables—no floating HUD tooltips; subtle cursor hint (`pointer` on hover when within reach) + immediate physical/audio feedback:
    1. **Front Door:** Toggle wider open / half-ajar with creaking hinge audio.
    2. **Wall Handset:** Lift/listen pause (`~2 s` subtle zoom-in toward the receiver while dead-line hum and triple-click play).
    3. **Sealed Inner Door:** Latch rattles firmly against the iron bar without yielding; cold floor seam pulses faintly.
    4. **Table Sketch:** Gentle zoom/focus inspect onto the charcoal diagram on the table.
- **Preset Views & Controls:**
  - Keep `1`, `2`, `3` identical to the original exterior shots; add `4` (Interior Hearth & Window view, `eye: [1.65, 2.20, -4.10]`, looking across the plank table toward the ajar door and empty left window).
  - Update the `H` help overlay line cleanly (`1 – 4 Views · E Inspect · M Sound · P Pause · F Fullscreen · H Hide`).

---

## 6. Phased Implementation Roadmap

Each phase produces a fully working, buildable, independently verifiable `index.html` via `node src/assemble.mjs`.

### Phase 1 — Structural Shell, 360° Forest & Multi-Zone Navigation
- **Files:** `src/geometry.js`, `src/cabin.js`, `src/forest.js`, `src/main.js`, `src/lighting.js` (bounds), `src/rain.js` (cull box).
- **Deliverables:**
  - Add `wallWithOpening()` and `DynamicActor` transform support (`uModel` in `meshVS`).
  - Carve true framed window openings for Windows 1–5 plus moonward `Window 6`; finish left/back exterior cladding and rubble foundation.
  - Remove old interior baffle wall and stub floor; extract front door into hinged `actors.door` (resting at exact original `44.2°` at `t = 0`, opening smoothly to `~98°` on approach).
  - Extend `land()`, `treeLine()`, `splitRail()`, and `brush()` behind `z > 12` for full 360° lookaround plus the right-side clearing.
  - Unlock 360° `yaw` and implement the 6-zone slide-collision navigation system in `src/main.js`.
- **Verification:** Walk seamlessly from trail -> up steps -> across porch -> through opening door -> inside empty cabin shell -> turn 360° -> exit to side yard without clipping, snagging, or seeing unfinished geometry or forest voids. Confirm `?view=1&still` matches original exterior framing.

### Phase 2 — Full Cabin Interior, Real Glass & Interior Lighting
- **Files:** `src/interior.js` (new), `src/maps.js`, `src/lighting.js`, `src/render.js`, `src/rain.js`, `src/template.html`.
- **Deliverables:**
  - Build interior plank flooring, studded walls, ceiling joists, partial overhead loft + ladder, exposed roof rafters, and stone hearth aligned directly to the exterior chimney `(2.595, -3.568)`.
  - Build static interior props: plank table, oil lamp, enamel mug, procedural `propAtlas` charcoal map sketch, wall clock body, wall telephone with visibly severed cord, tarnished mirror frame, and barred rear-left sealed door.
  - Activate `CLOTH = 18` pleated window curtains, `EMBER = 19` hearth coals, `PAPER = 21`, and translucent `glass` stream (`GLASS_PANE = 22`) with animated raindrop streaks on exterior panes.
  - Add interior point lights (`hearthPos`, `tableLampPos`, `coldSeamPos`), bake the 3rd shadow map (`interiorShadow`), update interior ambient/mist/airLight bounds, and add instanced interior dust motes (`rain.js`).
  - Repurpose `mirror` FBO dynamically when inside to drive the tarnished back-wall mirror (`MIRROR_SURF = 20`).
- **Verification:** Inspect interior lighting balance in both HDR and forced-LDR (`RGBA8`) modes; verify 4096² moonlight beams slant cleanly through `Window 6` onto the floor; verify rain stays strictly outside; confirm frame times remain within budget.

### Phase 3 — The Window Watcher & Dread State Director
- **Files:** `src/anomalies.js` (new), `src/interior.js`, `src/lighting.js`, `src/render.js`, `src/template.html`.
- **Deliverables:**
  - Implement `src/anomalies.js` tracking zones, `interiorVisits`, `exteriorReturns`, `dread`, and frustum + wall-occlusion sightline checks (`isPointObserved`).
  - Build `actors.watcher` (`SHADOW_FIG = 23`) and glass condensation halo in `glassFS`.
  - Wire the complete **Window Watcher disappearance trick**: visible behind `Window 1` from trail/porch -> occluded automatically by the door jamb while entering -> absent inside (leaving only a brief fading condensation ring on the inner glass) -> reappears seamlessly in `Window 1` upon stepping back outside -> escalates on subsequent cycles (head tilt, attic `Window 3`, dark rear `Window 5`).
- **Verification:** Exhaustive sightline testing—walk in forward, walk in backward while looking left, strafe along porch glass, enter/exit 4 consecutive times, and verify zero visible pop-in or pop-out from any reachable point.

### Phase 4 — Reflection Lies, Off-Camera Shifts & Exterior Anomalies
- **Files:** `src/anomalies.js`, `src/interior.js`, `src/cabin.js`, `src/forest.js`, `src/details.js`, `src/lighting.js`, `src/render.js`.
- **Deliverables:**
  - Enable reflection-discrepancy flags: Watcher lingering in trail puddle (`reflected === 1`) when absent in `main`; distant narrow spire silhouette (`actors.reflectionSpire`) visible only in the puddle reflection and faintly through warped interior glass; closed-door / threshold-shadow discrepancy in the interior tarnished mirror (`reflected === 2`).
  - Extract porch rocking chair (`actors.rocker`), interior clock hands/pendulum (`actors.clockHands`, `actors.pendulum`), and interior stool (`actors.stool`) into off-camera shift behaviors (freezing under direct gaze, turning subtly when unseen).
  - Add perched deadwood birds (`actors.birds`), the zoom-dissolving treeline mist-presence (`actors.fogPresence`), the hairline atmospheric seam (`SEAM_RIFT`) in the side clearing, trail cairn markers, dust-mote freeze, and restrained dread vignette/shimmer.
- **Verification:** Verify every anomaly obeys strict off-screen/occlusion rules, never produces TAA ghosting artifacts, and keeps `?still` (`t = 0`) completely deterministic.

### Phase 5 — Spatial, Zone-Aware & Dread-Reactive Procedural Sound
- **Files:** `src/sound.js`, `src/main.js`, `src/anomalies.js`.
- **Deliverables:**
  - Upgrade `src/sound.js` into a zone-filtered, stereo-panned Web Audio engine (outdoor rain <-> muffled roof rain inside, hearth crackle, cavity room-tone, rare timber settles).
  - Sync surface-matched footsteps (wet trail, porch timber, interior floorboards + rare delayed phantom creak) to `walk`.
  - Add diegetic anomaly sounds: gaze-silenced clock ticks, spatialized severed-handset open-line hum & relay clicks, sealed-door latch rattle & barometric sub-bass, muffled rocker creak, distant pitch-bent bird call, and synchronized 1.5-second storm-breath hush.
- **Verification:** Test `M` mute/unmute, tab visibility suspend/resume, smooth zone crossfades without clicks/pops, and verify zero uncaught `AudioContext` errors on browsers blocking autoplay prior to keypress.

### Phase 6 — Diegetic Interactions, Polish, Performance Audit & Build Lock
- **Files:** `src/main.js`, `src/template.html`, `README.md`, `index.html`.
- **Deliverables:**
  - Wire subtle `E` / click-inspect interactions (front door push, severed handset listen, barred door rattle, table sketch focus) and preset view `4` (interior).
  - Tune lighting contrast, shadow bias, fog density, and dread escalation pacing so a 3–5 minute exploration builds gradually from curious calm to intense unease.
  - Rebuild `index.html` via `node src/assemble.mjs`, update `README.md` controls/description (keeping copy restrained and spoiler-free so players discover the anomalies organically!), and run full verification checklist.

---

## 7. Performance, Memory & Bundle Budgets

| Metric | Current Baseline | Target Ceiling After Overhaul | Guardrail |
| --- | --- | --- | --- |
| Built `index.html` size | ~73.5 KB | **<= 150 KB** | Keep procedural code compact; zero embedded base64 media |
| Startup generation time | ~1.0–1.5 s | **<= 2.5 s** | Reuse existing 4×1024² `relief` map; bake 3rd shadow map at 1024² once |
| Total scene draw calls / frame | ~14 | **<= 38** | Static world stays in 6 merged `Stream`s; dynamic actors <= 12 tiny streams |
| GPU render targets | 6 FBOs (2 shadow, 1 main, 1 mirror, 2 TAA) | **7 FBOs** (+1 static 1024² interior shadow; `mirror` reused indoors) | Zero new full-screen per-frame FBOs |
| Rain + Dust instanced quads | 18,200 | **<= 19,000** (18,200 rain + 650 interior dust) | 1 extra instanced draw call, active only when near/inside cabin |
| Frame pacing (desktop 1080p) | 60 fps (adaptive downscaler) | **60 fps** (graceful step-down via existing `scale`) | No per-frame shadow re-bakes or CPU buffer uploads |

---

## 8. Verification & QA Checklist

Before marking implementation complete:

1. **Standalone Build Gate:** `node src/assemble.mjs` succeeds cleanly with zero external URLs, `fetch(`, or asset references; opening `index.html` directly from disk via `file://` with network disabled renders and plays audio cleanly.
2. **Sightline Proof (Window Watcher):**
   - Approach on trail & porch -> Watcher clearly visible in `Window 1`.
   - Enter doorway -> Watcher disappears cleanly while occluded by the front wall; interior corner is empty with only faint fading glass condensation.
   - Exit back to porch -> Watcher is back in `Window 1` with zero pop-in.
   - Repeat entry/exit 3+ times -> escalations (head tilt, attic `Window 3`, puddle persistence) trigger cleanly without ever popping inside the view frustum.
3. **360° & Collision Integrity:** Walk the full trail, rear trailhead turnaround, right side clearing, porch perimeter, doorway, and interior room corners; verify zero geometry holes, zero wall-clipping, zero getting stuck behind the swinging door, and smooth sliding along colliders.
4. **Reflection Consistency & Intentional Discrepancies:** Confirm exterior puddle reflects the sky, trees, porch lantern, and reflection-only spire/Watcher cleanly without inverted-Y clipping glitches; confirm interior mirror switches cleanly without leaking outdoor puddle artifacts.
5. **Determinism & Still Mode:** Open `index.html?view=1&still&samples=16`, `?view=3&still`, and `?view=4&still`; verify sharp, noise-free, repeatable renders with no NaN pixels or temporal ghosting.
6. **Audio & Browser Resilience:** Verify `M` toggle, `P` pause (freezes time-driven anomalies cleanly), `F` fullscreen, `H` controls toggle, `prefers-reduced-motion` startup state, window resize, tab hide/show audio suspend, and graceful LDR fallback when float color buffers are unavailable.
