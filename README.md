# The Cabin

A boarded-up cabin in a forest on a rainy night, rendered in real time with WebGL 2. You can walk up the trail, go inside and look around. The barred door at the back of the room opens, and behind it is somewhere else: the far side, a frozen, windless country a third of a kilometre deep, where the cabin is a burned ruin. Paths lead from the ruin to a broken spire in a ring of standing stones, a black lake with a boathouse, an empty village with every window lit, a birch wood above a ravine, and a railway halt where no train comes.

Everything in the scene is generated in code when the page loads: the geometry, textures, foliage, rain and the ambient sound. There are no 3D models, image textures, audio files or libraries. The whole thing ships as one self-contained `index.html`.

![The cabin at night: lantern-lit porch, rain falling through the mist, and the windows reflected in a puddle on the trail](cabin-4k.png)

## Running it

Open `index.html` in a browser that supports WebGL 2, such as current versions of Chrome, Edge, Firefox or Safari. It doesn't need a server, a network connection or an install step, so you can open the file directly from disk.

If WebGL 2 isn't available, the page says so instead of showing the scene.

### Controls

| Input | Action |
| --- | --- |
| Click the scene | Capture the mouse; then move it to look around |
| `Esc` | Let the mouse go |
| Drag (one finger, or the mouse if it can't be captured) | Look around |
| `W` `A` `S` `D` or arrow keys | Walk |
| `Shift` (while walking) | Walk faster |
| Mouse wheel or pinch | Zoom |
| `E`, a click while the mouse is captured, or a tap without dragging | Reach for what's in front of you (the middle of the screen) |
| `1` to `9` | Jump to a preset view (see below) |
| `M` | Sound on / off |
| `P` | Pause / resume |
| `F` | Fullscreen |
| `H` | Show / hide the controls overlay |

You can walk the trail, climb the porch, go in through the front door (it swings open as you come near), walk around the room, and follow the clearing down the right side of the cabin. You can turn all the way round. The woods past the fence stay out of reach.

The first click only captures the mouse, like a game; after that a click reaches for whatever is in the middle of the screen. Reach for the barred door and its bar lifts and the door swings open. Walk through it and down the steps onto the far side, and back again whenever you like: each side shows through the doorway from the other.

A few things answer when you reach for them from close by: the front door, the telephone, the barred door and the sketch on the table. There are no prompts, menus or crosshair. A closer look lets go when you walk, look away or zoom, or reach again.

Sound stays off until you press `M`, and it's worth turning on. If your system asks for reduced motion, the scene starts paused; press `P` to start it.

### Preset views

| Key | Where |
| --- | --- |
| `1`, `2`, `3` | Outside the cabin, on the trail and by the porch |
| `4` | Inside, by the hearth |
| `5` | The far side, at the foot of the ruin's back steps: the frost meadow and the path south with its lamps |
| `6` | Out in the meadow, looking back at the ruin and the lit doorway in its back wall |
| `7` | The end of the boathouse jetty on the Black Mere: the island's dead tree against the moon, both mirrored in the water |
| `8` | The Hollow Village, on the entry lane: the green, its well and market cross, and the chapel tower |
| `9` | The north bank of the ravine, at the foot of the footbridge, with its lantern lit over the far end |

From views `5` to `9` you can walk anywhere on the far side, and back through the ruin's doorway into the room.

### URL options

Add these to the end of the page address:

| Option | Effect |
| --- | --- |
| `?view=2` | Start at preset view 1 to 9. |
| `?still` | Render one high-quality still frame instead of animating. Several jittered samples are averaged, with a slight depth of field. |
| `?still&samples=24` | Sets the number of samples for a still (1–32, default 12). |

Options can be combined, for example `index.html?view=3&still&samples=32`. Still mode renders at the window's size in CSS pixels and ignores the display's pixel ratio.

## What's in the scene

- **The cabin:** rubble footing and piers, open-riser porch steps with handrails, timber cladding and split gable boards, boarded and curtained windows, a split-cedar shake roof with an exposed truss, a chimney, a rusted downspout and a porch lantern.
- **The room:** board-lined walls on studs, tie beams and rafters under the roof, a loft over the front with a ladder, and a stone hearth whose stack rises into the chimney. On the table are an oil lamp, an enamel mug and an ink sketch of the clearing. There's a wall clock, a wall telephone with its cord cut, a tarnished mirror, curtains that stir in the draught, a woodbox, and a barred door at the back with cold light under it, which opens onto the far side.
- **The forest:** pines, recursively branched bare hardwoods, a distant tree line, a split-rail fence, brush, creepers, grass, dead saplings and leaf litter, all on terrain shaped around a winding trail with puddles.
- **The far side:** a country of 352 × 384 walkable metres on a 1025 × 1025 heightfield, drawn as a quadtree of tiles with levels of detail and ringed by wooded hills. The cabin is a burned ruin there, its chimney still standing; stone steps lead down from the doorway to an ash yard and a frost meadow. Several thousand instanced dead trees in five kinds cover the country and its hills, with rocks, fallen logs, stumps, brush and frost grass. Worn paths with iron lamp posts lead from the ruin to every site. There is no wind or rain; a large pale moon hangs low in the south-east, with its own shadow map, stars and a haze that pools in the hollows and closes in toward the horizon.
  - **The Spire and the Stone Ring:** an octagonal stone tower on a stepped podium, its needle broken into two leaning prongs. A spiral stair climbs inside to a gallery with a parapet, a cold lamp and a cracked bell. Round it stands a ring of standing stones inside a low bank, two fallen and one snapped.
  - **The Black Mere:** a still black lake that mirrors the moon and the lamps, with ice along its edges you can walk out on, reeds and frozen sedge, a boardwalk on piles to a lit boathouse with a rowboat at its jetty, and an island with a dead tree reached by stepping stones.
  - **The Hollow Village:** seven houses round a green and a cobbled lane, every window lit and nobody home. Two stand open, furnished, with stairs to the floor above. A chapel with a bell tower and spire, pews and an altar, a walled churchyard with a lych-gate, a well and market cross on the green, and yards behind the houses with woodpiles, frozen washing, carts and a bread oven.
  - **The Pale Wood and the Ravine:** a dense wood of silver birch with frosted crowns, a frozen brook, a hunter's shelter and a high seat. The ravine cuts the whole country from west to east: banded rock walls with icicles, a frozen creek that sinks into a cave, a frozen waterfall, a lamp-lit footbridge, a fallen birch to cross for the bold and the wreck of an older bridge.
  - **The Rail Halt:** a line across the whole country, out of a tunnel in the western hills, along an embankment, over a timber trestle and into a rock cutting in the east. The halt has a stone platform, a lit waiting room with its stove burning, a ticket office and a lamp room, a water crane and a split water tower, a siding with a goods van, a handcar, a home signal with its lamp lit, and a telegraph line along the track.
- **The threshold:** the doorway is a portal in every pass. Each pixel shows the side its line of sight is on, so the far side shows through the open door from the room, and the lit room through the ruin's doorway from the far side.
- **Lighting:** moonlight with a shadow map of up to 4096 × 4096, plus a flickering porch lantern with its own shadow map. Inside, the table lamp casts shadows from a six-face depth atlas, the hearth's coals glow and light the room through the mouth of the firebox, and moonbeams slant in through the windows. Low sheets of mist drift between the trees.
- **Reflections:** the scene is rendered a second time, mirrored at full resolution, for the puddles, over only the part of the screen where they show. While you're inside, that pass mirrors the room instead, for the mirror on the back wall. On the far side the same pass mirrors the Black Mere while it's in view, drawing only what can show in the water.
- **Glass:** the window panes are see-through, with grime, rain beading and running down the outside, and the warm haze of the room scattered in the dirt.
- **Rain:** 18,200 instanced streaks in a single draw call, with 185 slower drips falling from the porch eave. The rain is depth-tested against the scene and lit by the lantern. Dust hangs in the air inside, caught by the lamp and the fire.
- **Wind:** pine needles, grass and low plants sway.
- **Image quality:** HDR render targets where the browser supports float colour buffers, and temporal accumulation with sub-pixel jitter for anti-aliasing. Resolution adapts automatically: it steps down if frames run slow and back up when there's headroom.
- **Performance:** every pass draws its opaque surfaces twice, first for depth alone and then shaded where the depth matches, so each pixel is shaded once however much lies behind it, and the sky fills in last where nothing was drawn. The clearing's still geometry is indexed and cut into small pieces at load, and each pass draws only the pieces in its view: from the far side only what shows through the doorway, and in the puddle and mirror pass only what can show in the glass or the water. The far side's thousands of instanced things are sorted along a Z-order curve and walked as a quadtree each pass, so each kind draws once for each level of detail it shows at, and its terrain tiles go in one instanced draw. The Black Mere's mirror pass draws only what can show in the water, each thing at the detail its reflected line of sight calls for. At 1920 × 1080 the nine preset views take 133 to 416 draw calls a frame.
- **Sound:** synthesised with the Web Audio API from filtered noise, low resonant tones and randomised, stereo-panned water drips. The rain dulls under the porch roof and inside the cabin, and footsteps change with the ground underfoot. The things in and around the cabin make their own small sounds, placed where they are. The far side is nearly silent instead: a low moan like wind over far hills, steps that crunch on frost, knock on boards and stone and ring on the Mere's ice, ice ticking round the lake, the village bell, the creek under the ravine's ice, wires singing beside the line, the lamps' hiss and a train whistle very far off. The room is heard faintly through the doorway behind you. There are no recordings.
- **Deterministic:** a seeded random-number generator builds the same forest on every load, and the preset views and still renders come out the same every time. What changes, changes as you explore.

## Project structure

| Path | Contents |
| --- | --- |
| `index.html` | The built, self-contained page. This is the file you open. |
| `cabin-4k.png` | A 3840 × 2160 still render of the scene. |
| `PLAN-FAR-SIDE.md` | The plan for the far side, in phases. |
| `src/template.html` | Page shell: canvas, loading and error overlay, controls overlay, and the script load order. |
| `src/geometry.js` | Seeded random numbers, vector and matrix helpers, material IDs and mesh builders (box, beam, tube and others). |
| `src/cabin.js` | The cabin shell, its porch, windows and the front door. |
| `src/interior.js` | The room inside: wall lining, rafters, loft, hearth, furniture and props, and the positions of the room's lights. |
| `src/forest.js` | Terrain, trail and puddles, trees, fence and brush. |
| `src/details.js` | Close-up dressing: leaves, creepers, grass, the downspout and dead saplings. |
| `src/maps.js` | Procedural textures: foliage masks, wood, stone and soil surface maps, and the room's prop atlas (the sketch, clock dial, mirror tarnish and pane grime). |
| `src/far.js` | The far side's engine: the heightfield and its ground cover, the registry later phases build with (`farArea`, `farKit`, `farPlace`, `farLight`, `farFloor`, colliders and rooms), tiled and instanced drawing with levels of detail, the far moon's shadow map, lamps, and walking. |
| `src/far-ruin.js` | The far side's country: the ruin, its steps and yard, the meadow, the dead woods, rocks, brush and grass, and the paths and lamps to every site. |
| `src/far-spire.js` | The Spire and the Stone Ring: the tower, its stair, gallery, lamp and bell, and the ring of stones round it. |
| `src/far-mere.js` | The Black Mere: the lake and its shore ice, reeds, the boardwalk, boathouse, jetty and rowboat, the island and its stepping stones, and the water level the renderer mirrors. |
| `src/far-village.js` | The Hollow Village: seven lit, empty houses (two you can go into and upstairs, furnished), the chapel with its pews, altar, bell tower and spire, the green and its well, the cobbled lanes, the churchyard and lych-gate, and the yards behind the houses. |
| `src/far-wood.js` | The Pale Wood and the Ravine: the birches, brook, shelter and high seat, and the ravine with its creek, cave, waterfall, footbridge, fallen birch and old bridge. |
| `src/far-rail.js` | The Rail Halt: the line from tunnel to tunnel, the embankment, trestle and cutting, the halt and its yard, the siding, the signal and the telegraph line. |
| `src/far-sound.js` | The far side's sound: its air, footsteps on each kind of ground, and the sounds of each site, placed where the areas built them, and the room heard through the doorway. |
| `src/far-director.js` | The far side's own quiet anomalies: small changes made only while nothing that could show them is in view. |
| `src/anomalies.js` | The dread director: which part of the clearing you're in, how often you've gone in and come back out, what the camera can see, and what waits in the windows. |
| `src/lighting.js` | GLSL shaders for surface shading, shadows, room lights, window glass, sky, mist and the final composite. |
| `src/rain.js` | Rain, porch-drip and room dust shaders. |
| `src/render.js` | The WebGL 2 renderer: render targets, shadow passes (including the table lamp's), the depth pass and shading pass, the puddle and mirror reflection pass, the glass pass, temporal accumulation and rain. |
| `src/sound.js` | The synthesised ambience: zone-filtered rain, interior room tone, footsteps, and the sounds that go with the dread director's changes. |
| `src/walk.js` | Where you can walk, what you bump into, the floor height and the front door, which swings open as you come near and when you push it. |
| `src/main.js` | The nine preset views, input, walking, reaching for things (`E`, click or tap) and the closer look that goes with some of them, pause, adaptive resolution and the frame loop. |
| `src/assemble.mjs` | The build script that produces `index.html`, with comments and indentation left out. |

## Editing and rebuilding

Edit the files in `src/`, then rebuild `index.html` from the repository root:

```sh
node src/assemble.mjs
```

This requires Node.js; it has been run with v22 and v24, on Windows as well. The script reads `src/template.html` and replaces each `<script src="…">` tag with the contents of that file, in the order they're listed. It refuses to build if a script contains a closing `</script>` tag, or if the page outside the inlined scripts would reference any external file or URL. This is what keeps `index.html` standalone. On the way in it drops comments and indentation from the scripts and from the shaders inside them; names and strings are left alone, and the script prints the built size. There is no longer a size cap (`PLAN-FAR-SIDE.md`, section 10), but everything stays procedural.

A few things to keep in mind:

- The scripts are classic scripts that share one global scope, not ES modules. Load order matters: `geometry.js` comes first because everything else uses its helpers.
- To add a new source file, add a `<script src="yourfile.js"></script>` line to `src/template.html` in the right place.
- Commit the rebuilt `index.html` along with your changes in `src/`, so that the page in the repository matches the source.
