# The Cabin

A boarded-up cabin in a forest on a rainy night, rendered in real time with WebGL 2. You can walk up the trail, go inside and look around.

Everything in the scene is generated in code when the page loads: the geometry, textures, foliage, rain and the ambient sound. There are no 3D models, image textures, audio files or libraries. The whole thing ships as one self-contained `index.html`.

![The cabin at night: lantern-lit porch, rain falling through the mist, and the windows reflected in a puddle on the trail](cabin-4k.png)

## Running it

Open `index.html` in a browser that supports WebGL 2, such as current versions of Chrome, Edge, Firefox or Safari. It doesn't need a server, a network connection or an install step, so you can open the file directly from disk.

If WebGL 2 isn't available, the page says so instead of showing the scene.

### Controls

| Input | Action |
| --- | --- |
| Drag (mouse or one finger) | Look around |
| `W` `A` `S` `D` or arrow keys | Walk |
| `Shift` (while walking) | Walk faster |
| Mouse wheel or pinch | Zoom |
| `E`, or a click or tap without dragging | Reach for what's in front of you |
| `1` `2` `3` `4` | Jump to one of four preset views (`4` is inside, by the hearth) |
| `M` | Sound on / off |
| `P` | Pause / resume |
| `F` | Fullscreen |
| `H` | Show / hide the controls overlay |

You can walk the trail, climb the porch, go in through the front door (it swings open as you come near), walk around the room, and follow the clearing down the right side of the cabin. You can turn all the way round. The woods past the fence stay out of reach.

A few things answer when you reach for them from close by: the front door, the telephone, the barred door and the sketch on the table. There are no prompts; the cursor turns to a pointer when something is within reach. A closer look lets go when you walk, drag or zoom, or reach again.

Sound stays off until you press `M`, and it's worth turning on. If your system asks for reduced motion, the scene starts paused; press `P` to start it.

### URL options

Add these to the end of the page address:

| Option | Effect |
| --- | --- |
| `?view=2` | Start at preset view 1, 2, 3 or 4. |
| `?still` | Render one high-quality still frame instead of animating. Several jittered samples are averaged, with a slight depth of field. |
| `?still&samples=24` | Sets the number of samples for a still (1–32, default 12). |

Options can be combined, for example `index.html?view=3&still&samples=32`. Still mode renders at the window's size in CSS pixels and ignores the display's pixel ratio.

## What's in the scene

- **The cabin:** rubble footing and piers, open-riser porch steps with handrails, timber cladding and split gable boards, boarded and curtained windows, a split-cedar shake roof with an exposed truss, a chimney, a rusted downspout and a porch lantern.
- **The room:** board-lined walls on studs, tie beams and rafters under the roof, a loft over the front with a ladder, and a stone hearth whose stack rises into the chimney. On the table are an oil lamp, an enamel mug and an ink sketch of the clearing. There's a wall clock, a wall telephone with its cord cut, a tarnished mirror, curtains that stir in the draught, a woodbox, and a barred door at the back with cold light under it.
- **The forest:** pines, recursively branched bare hardwoods, a distant tree line, a split-rail fence, brush, creepers, grass, dead saplings and leaf litter, all on terrain shaped around a winding trail with puddles.
- **Lighting:** moonlight with a shadow map of up to 4096 × 4096, plus a flickering porch lantern with its own shadow map. Inside, the table lamp casts shadows from a six-face depth atlas, the hearth's coals glow and light the room through the mouth of the firebox, and moonbeams slant in through the windows. Low sheets of mist drift between the trees.
- **Reflections:** the scene is rendered a second time, mirrored at half resolution, for the puddles. While you're inside, that pass mirrors the room instead, for the mirror on the back wall.
- **Glass:** the window panes are see-through, with grime, rain beading and running down the outside, and the warm haze of the room scattered in the dirt.
- **Rain:** 18,200 instanced streaks in a single draw call, with 185 slower drips falling from the porch eave. The rain is depth-tested against the scene and lit by the lantern. Dust hangs in the air inside, caught by the lamp and the fire.
- **Wind:** pine needles, grass and low plants sway.
- **Image quality:** HDR render targets where the browser supports float colour buffers, and temporal accumulation with sub-pixel jitter for anti-aliasing. Resolution adapts automatically: it steps down if frames run slow and back up when there's headroom.
- **Sound:** synthesised with the Web Audio API from filtered noise, low resonant tones and randomised, stereo-panned water drips. The rain dulls under the porch roof and inside the cabin, and footsteps change with the ground underfoot. The things in and around the cabin make their own small sounds, placed where they are. There are no recordings.
- **Deterministic:** a seeded random-number generator builds the same forest on every load, and the preset views and still renders come out the same every time. What changes, changes as you explore.

## Project structure

| Path | Contents |
| --- | --- |
| `index.html` | The built, self-contained page. This is the file you open. |
| `cabin-4k.png` | A 3840 × 2160 still render of the scene. |
| `src/template.html` | Page shell: canvas, loading and error overlay, controls overlay, and the script load order. |
| `src/geometry.js` | Seeded random numbers, vector and matrix helpers, material IDs and mesh builders (box, beam, tube and others). |
| `src/cabin.js` | The cabin shell, its porch, windows and the front door. |
| `src/interior.js` | The room inside: wall lining, rafters, loft, hearth, furniture and props, and the positions of the room's lights. |
| `src/forest.js` | Terrain, trail and puddles, trees, fence and brush. |
| `src/details.js` | Close-up dressing: leaves, creepers, grass, the downspout and dead saplings. |
| `src/maps.js` | Procedural textures: foliage masks, wood, stone and soil surface maps, and the room's prop atlas (the sketch, clock dial, mirror tarnish and pane grime). |
| `src/anomalies.js` | The dread director: which part of the clearing you're in, how often you've gone in and come back out, what the camera can see, and what waits in the windows. |
| `src/lighting.js` | GLSL shaders for surface shading, shadows, room lights, window glass, sky, mist and the final composite. |
| `src/rain.js` | Rain, porch-drip and room dust shaders. |
| `src/render.js` | The WebGL 2 renderer: render targets, shadow passes (including the table lamp's), the puddle and mirror reflection pass, the glass pass, temporal accumulation and rain. |
| `src/sound.js` | The synthesised ambience: zone-filtered rain, interior room tone, footsteps, and the sounds that go with the dread director's changes. |
| `src/walk.js` | Where you can walk, what you bump into, the floor height and the front door, which swings open as you come near and when you push it. |
| `src/main.js` | Preset views, input, walking, reaching for things (`E`, click or tap) and the closer look that goes with some of them, pause, adaptive resolution and the frame loop. |
| `src/assemble.mjs` | The build script that produces `index.html`, with comments and indentation left out. |

## Editing and rebuilding

Edit the files in `src/`, then rebuild `index.html` from the repository root:

```sh
node src/assemble.mjs
```

This requires Node.js; it has been run with v22 and v24. The script reads `src/template.html` and replaces each `<script src="…">` tag with the contents of that file, in the order they're listed. It refuses to build if a script contains a closing `</script>` tag, or if the page outside the inlined scripts would reference any external file or URL. This is what keeps `index.html` standalone. On the way in it drops comments and indentation from the scripts and from the shaders inside them, so `index.html` stays under the plan's 150 KB budget; names and strings are left alone, and the script prints the built size.

A few things to keep in mind:

- The scripts are classic scripts that share one global scope, not ES modules. Load order matters: `geometry.js` comes first because everything else uses its helpers.
- To add a new source file, add a `<script src="yourfile.js"></script>` line to `src/template.html` in the right place.
- Commit the rebuilt `index.html` along with your changes in `src/`, so that the page in the repository matches the source.
