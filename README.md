# The Walls Grew Eyes

*A Voelori horror experience*

**[Play The Walls Grew Eyes in your browser](https://dionnedeh.github.io/H3_C/)**

Follow the bats up the rain-soaked trail. Someone is watching from the left window. Once you step inside, the front door slams shut. Watch the boards above the mirror.

One eye opens. Then another. When the room goes quiet, follow the cold light to the barred door. Beyond it, the rain has stopped and the cabin has burned to the ground. Paths lead to a broken spire in a ring of standing stones, a black lake with a boathouse, an empty village with every window lit, a birch wood above a ravine, and a railway halt where no train comes.

**Flashing imagery warning** — The opening screen waits for you to choose **Enter without flashes** or **Enter with flashes**. Two brief red and monochrome flashes occur with flashes on. Lanterns and firelight flicker in both modes. The system reduced-motion preference and the [no-flash link](https://dionnedeh.github.io/H3_C/?noflash) keep both red flashes off. The sound cues and door timing stay the same.

Everything in the scene is generated in code when the page loads: the geometry, textures, foliage, rain and the ambient sound. There are no 3D models, image textures, audio files or libraries. The whole thing ships as one self-contained `index.html`.

![Bats circle the cabin’s crescent weather vane as a figure watches from the left window. Lantern light reflects in puddles on the trail.](the-walls-grew-eyes.png)

## Running it

Open `index.html` in a browser that supports WebGL 2, such as current versions of Chrome, Edge, Firefox or Safari. It doesn't need a server, a network connection or an install step, so you can open the file directly from disk. See [Privacy](#privacy) and [Licensing and reuse](#licensing-and-reuse).

If WebGL 2 isn't available, the page says so instead of showing the scene.

### GitHub Pages

Pull requests into `main` and pushes to `main` run the gameplay and geometry checks and verify that the standalone page matches its sources. Merging leaves the public site unchanged.

To publish a release, open **Actions → Check and publish The Walls Grew Eyes → Run workflow**, select `main`, and check **Publish this build of main to the public GitHub Pages site**. With the box unchecked, the workflow only runs checks. A release publishes just `index.html` after all checks pass.

### Controls

On a touchscreen, drag the circle to walk, swipe to look and pinch to zoom. Tap an object or its **Tap** prompt to interact. The **Pause** button above the sound switch opens the gesture guide. Tap **Resume** to return to the game.

The pause menu also offers **Fullscreen** when supported. **Hide controls** resumes play with the interface hidden. Tap the scene once to bring the controls back.

| Input | Action |
| --- | --- |
| Click the scene | Capture the mouse; then move it to look around |
| `Esc` | Let the mouse go |
| Drag (one finger, or the mouse if it can't be captured) | Look around |
| Drag the circle on a touchscreen | Walk, using a second finger to look around |
| `W` `A` `S` `D` or arrow keys | Walk |
| `Shift` (while walking) | Walk faster |
| Mouse wheel or pinch | Zoom |
| `E`, a click while the mouse is captured, or a tap without dragging | Reach for what's in front of you (the middle of the screen) |
| `1` to `9` or the view picker in the touch pause menu | Jump to a preset view after crossing to the far side |
| `M` or the touchscreen sound button | Sound on / off |
| `P` or the **Pause** and **Resume** buttons | Pause / resume |
| `F` or **Fullscreen** in the touch pause menu | Toggle fullscreen where supported |
| `H` | Show / hide the controls overlay |
| `I` | Hide / restore the interface during play |

The first mouse click captures the pointer. After that, aim at an object and press **E** or click when its prompt appears. On a touchscreen, tap the object. Try the front door, the severed telephone, the sketch and the leather journal on the table. Move, look away, zoom or reach again to end a closer look. Turning the mouse takes over from the direction you are looking.

The front door opens as you approach. Once inside, you can move freely while the eyes spread. After about 13 seconds, a small diamond points toward the back door. An arrow at the edge of the screen means you need to turn. Walk around the **right** side of the table, turn left and look at the bar. When **Lift the bar** appears, tap the prompt or press **E** and give the door room to swing toward you. Walk down the steps to the far side.

Once you cross, you can return through the ruin and leave by the front door. The clearing continues down the right side of the cabin. The woods past the fence stay out of reach.

Sound starts off. Press **M** to hear the rain, wingbeats and the pulse inside the walls. On a touchscreen, drag the circle at the lower left farther from its centre to walk faster. Lift your finger to stop.

For a clean recording, press **I** after entering. This hides the opening tips, interaction prompts, direction marker, touch controls and messages. Press **I** again to restore guidance, or **H** to bring up the controls. The warning always appears before interactive play.

### Preset views

Walk through the back doorway to unlock the nine views. On touchscreens, tap **Pause**, choose a destination from the view picker and tap **Resume**. On a keyboard, press **H** to see the shortcuts. Views stay available when you return to the cabin or replay the sequence. Reloading starts a fresh visit on the trail. Old `?view=` links also start on the trail.

| Key | Where |
| --- | --- |
| `1`, `2`, `3` | Outside the cabin, on the trail and by the porch |
| `4` | Inside, by the hearth |
| `5` | The broken crown of the Spire above the stone ring, seen from the ruin's back steps |
| `6` | Out in the meadow, looking back at the ruin and the lit doorway in its back wall |
| `7` | The end of the boathouse jetty on the Black Mere: the island's dead tree against the moon, both mirrored in the water |
| `8` | The Hollow Village, on the entry lane: the green, its well and market cross, and the chapel tower |
| `9` | The north bank of the ravine, at the foot of the footbridge, with its lantern lit over the far end |

Views `1` to `4` reset the cabin sequence. View `4` starts inside, facing the front window. Turn around to see the mirror. Views `5` to `9` are shortcuts for exploring the far side with the door already open.

### URL options

Add these to the end of the page address:

| Option | Effect |
| --- | --- |
| `?noflash` | Skip both red flashes and keep the door timing and cues. |
| `?still` | Render a still of the opening view with no interface or flashing effects. Several jittered samples are averaged, with a slight depth of field. |
| `?still&samples=24` | Sets the number of samples for a still (1–32, default 12). |

Options can be combined, for example `index.html?still&samples=4`. Still mode renders the opening view at the window's size in CSS pixels and ignores the display's pixel ratio.

## Privacy

The game processes keyboard, mouse and touch input in your browser. It checks your reduced-motion preference for the flash setting and generates sound locally without using your microphone. Progress and unlocked views stay in memory until you reload or close the page.

The game requires no account, sets no cookies and uses no analytics or persistent browser storage. It sends no gameplay data and fetches no external assets. For offline play, open a saved copy of `index.html` directly from disk.

When you visit a hosted copy on [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages#data-collection), GitHub logs and stores your IP address for security, even if you're signed out. See the [GitHub General Privacy Statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement).

## Licensing and reuse

This repository has **no open-source license**. You can view and fork it on GitHub under [GitHub's Terms of Service](https://docs.github.com/en/site-policy/github-terms/github-terms-of-service#5-license-grant-to-other-users). [Default copyright rules apply](https://docs.github.com/en/repositories/managing-your-repositorys-settings-and-features/customizing-your-repository/licensing-a-repository). For uses such as republishing the game, distributing a modified build or reusing the code, screenshots or Voelori artwork, seek permission from the relevant rights holders unless your use is otherwise permitted.

The game draws the [title emblem](src/template.html), [wall eyes](src/voelori.js) and [enamel inlays](src/victorian.js) in code. The two PNGs in this repository are previews. The playable page uses browser APIs and system fonts, with no bundled third-party engine, font files or asset packs.

**Review scope.** A static review through [`2d58912`](https://github.com/DionNedeh/H3_C/commit/2d5891272558bcdfa9b1dd3e5f3b226395223b09) covered the standalone page, source files, public Git history and PNG metadata. It found no apparent embedded credentials. This review cannot establish ownership or clear rights for reuse.

## What's in the scene

- Voelori’s liquid eye inspired the fluted irises, drops and brass charms. The wall eyes grow in waves, blink, follow the player and appear in the mirror. The same shape is drawn in ink on the sketch and worked into the door bar, lamps and standing stones.
- A flock circles the roof. Some bats sleep through your approach. Others drop from beams and lamp arms and take flight. Watch the moon and its reflection after you pass the first standing stones.
- Iron scrollwork, thorny roses and a spired roof frame the porch. Inside, wine sits in a gilt chalice beside a leather journal. Three small enamel marks share the same dripping spiral. One is in the cabin and two are beyond the door.
- Look for a note in the fold of the surveyor's sketch, clocks stopped at the same minute, and a crack through the bell high in the Spire. The ice along the Mere and ravine holds branching fractures and small pockets of air.
- Turn around on the trail to see the carriage gate. Behind the split rails, one orchard lamp still burns. Follow the side of the house to the old cold frame where thorny canes grow through the missing panes.
- Look back at the cabin after crossing. Part of the loft still hangs above the door. Four shrines along the paths carry a sail, a belfry, a bare branch and a wheel. Each emblem hints at what lies ahead.
- From the end of the jetty, look for a rose window rising above the water. The red needle on the boathouse workbench points to the island tree. Across the valley, the bridge leads past the last lamps to the station.
- Look for the snowshoes leaning against the hunter’s shelter, the brocade runner between the chapel pews and the brass fittings on the Spire stair. From the gallery, zoom in on the moon to see the rays around a crater near its southern rim.
- A few small spiders make short runs across the porch, posts, beam and writing table. When you reach the tarnished mirror, compare the loft in the glass with the one behind you.
- The old funeral road runs beneath a stone arch. On the way to the Pale Wood, the wind harp has three broken strings. Closer to the village, someone has left a sealed letter on a bench within arm’s reach of the postbox.
- A towpath links the ferry bell and the fishing racks to the boardwalk. On the road to the halt, follow the old tramway under the broken arch and look for the luggage still waiting to be claimed.
- Three little burial grounds face the paths to the wood, the shore and the railway. Walk past with the lamps in view. Once per trip to the far side, their lights may follow the path ahead of you.

- **The cabin:** rubble footing and piers, open-riser porch steps with handrails, lapped timber cladding with louvred shutters down the side, split gable boards, boarded and curtained windows, a split-cedar shake roof with an exposed truss, a chimney, a patinated copper downspout, a porch lantern and a small iron lantern on each stair post.
- **The room:** board-lined walls on studs, tie beams and rafters under the roof, a loft over the front with a ladder, and a stone hearth with a log fire burning in it, whose stack rises into the chimney. On the table are an oil lamp with a clear glass chimney, an enamel mug and an ink sketch of the clearing. There's a wall clock, a wall telephone with its cord cut, a tarnished mirror, curtains that stir in the draught, a woodbox, and a barred door at the back with cold light under it, which opens onto the far side.
- **The forest:** pines with drooping boughs of separate needle sprays, recursively branched bare hardwoods, a distant tree line, a split-rail fence, brush, creepers, ferns, grass, dead saplings, mossy boulders, bracket fungus and leaf litter, all on terrain shaped around a winding trail with puddles and roots across it.
- **The far side:** a country of 352 × 384 walkable metres on a 1025 × 1025 heightfield, drawn as a quadtree of tiles with levels of detail and ringed by wooded hills. The cabin is a burned ruin there, its chimney still standing; stone steps lead down from the doorway to an ash yard and a frost meadow. Several thousand instanced dead trees in five kinds cover the country and its hills, with rocks, fallen logs, stumps, brush and frost grass. Snow lies on roofs, ledges, logs and stones and in drifts, and thins out grain by grain into whatever is under it. Worn paths with iron lamp posts lead from the ruin to every site. There is no wind or rain; a large pale moon hangs low in the south-east, with its own shadow map, stars and a haze that pools in the hollows and closes in toward the horizon.
  - **The Spire and the Stone Ring:** an octagonal stone tower on a stepped podium, its needle broken into two leaning prongs. A spiral stair climbs inside to a gallery with a parapet, a cold lamp and a cracked bell. Round it stands a ring of standing stones inside a low bank, two fallen and one snapped.
  - **The Black Mere:** a still black lake that mirrors the moon and the lamps, with broken plates of ice along its edges you can walk out on, reeds, reedmace and frozen sedge, a boardwalk on piles to a lit boathouse with a rowboat at its jetty, and an island with a dead tree reached by stepping stones.
  - **The Hollow Village:** seven houses round a green and a cobbled lane, every window lit and nobody home. Two stand open, furnished, with stairs to the floor above, and a fire still burns in the hall of one. A chapel with a bell tower and spire, pews and an altar, a walled churchyard with a lych-gate, a well and market cross on the green, and yards behind the houses with woodpiles, frozen washing, carts and a bread oven.
  - **The Pale Wood and the Ravine:** a dense wood of silver birch with frosted crowns, a frozen brook, a hunter's shelter and a high seat. The ravine cuts the whole country from west to east: jointed beds of rock with icicles and frozen seeps, a frozen creek that sinks into a cave, a frozen waterfall, a lamp-lit footbridge, a fallen birch to cross for the bold and the wreck of an older bridge.
  - **The Rail Halt:** a line across the whole country, out of a tunnel in the western hills, along an embankment, over a timber trestle and into a rock cutting in the east. The halt has a stone platform, a lit waiting room with its stove burning, a ticket office and a lamp room, a water crane and a split water tower, a siding with a goods van, a handcar, a home signal with its lamp lit, and a telegraph line along the track.
- **The threshold:** the doorway is a portal in every pass. Each pixel shows the side its line of sight is on, so the far side shows through the open door from the room, and the lit room through the ruin's doorway from the far side.
- **Lighting:** moonlight with a shadow map of up to 4096 × 4096, plus a flickering porch lantern with its own shadow map, both filtered with rotated blue-noise PCF and a depth-occluded lantern mist glow. Inside, the table lamp casts soft shadows from a six-face depth atlas, the hearth's coals and moving flames light the room through the mouth of the firebox, and moonbeams slant in through the windows. Low sheets of mist drift between the trees, while surface relief maps bake Sobel normal derivatives for smooth per-pixel wood, bark, stone and soil lighting.
- **Reflections:** the scene is rendered a second time, mirrored at full resolution, for the puddles, over only the part of the screen where they show. While you're inside, that pass mirrors the room instead, for the mirror on the back wall. On the far side the same pass mirrors the Black Mere while it's in view, scissored and narrowed to the visible lake surface with capillary ripples and moonlight shimmer.
- **Glass:** the window panes are see-through, with grime, rain beading and running down the outside, and the warm haze of the room scattered in the dirt.
- **Rain** — A single draw call sends 18,200 streaks around the cabin, including 185 slower drips from the porch eave. A second set of 18,200 follows you beyond that area. The renderer skips the second set when none can show. The rain is depth-tested against the scene and lit by the lantern. Dust hangs in the air inside, caught by the lamp and the fire.
- **Wind:** pine needles, grass and low plants sway.
- **Image quality:** HDR render targets where the browser supports float colour buffers, temporal accumulation with sub-pixel jitter for anti-aliasing, bilateral-denoised half-resolution ambient occlusion and volumetric moonbeams, soft-knee bloom, and smooth circumferential normals on turned brass and porcelain props. Resolution adapts automatically: it steps down if frames run slow and back up when there's headroom.
- **Performance** — Dedicated pure-depth prepasses (without fragment discard) and coarse front-to-back chunk bucketing keep hardware Early-Z and Hi-Z active, backed by specialized front, far-mesh, and far-terrain shaders with pre-baked mipmapped FBM and normal maps. Reflections scissor and clip only the few chunks straddling the mirror plane, the Black Mere reflection skips entirely when out of view, and ambient occlusion and volumetric shafts run in separate half-resolution bilateral passes. On the far side, a 16 m quadtree groups instances by distance and level of detail, closed geometry and terrain use back-face culling, and lights and rooms are frustum-culled per frame. Shader programs compile in the background while the scenery is built, so the opening view waits only for the ones it draws with. The culling and draw planning of each frame work in flat arrays and reuse their working memory, which leaves the garbage collector little to do between frames.
- **Sound:** synthesised with the Web Audio API from filtered noise, low resonant tones and randomised, stereo-panned water drips. The rain dulls under the porch roof and inside the cabin, and footsteps change with the ground underfoot. The things in and around the cabin make their own small sounds, placed where they are. The far side is nearly silent instead: a low moan like wind over far hills, steps that crunch on frost, knock on boards and stone and ring on the Mere's ice, ice ticking round the lake, the village bell, the creek under the ravine's ice, wires singing beside the line, the lamps' hiss and a train whistle very far off. The room is heard faintly through the doorway behind you. There are no recordings.
- **Deterministic:** a seeded random-number generator builds the same forest on every load, and the preset views and still renders come out the same every time. What changes, changes as you explore.

## Project structure

| Path | Contents |
| --- | --- |
| `index.html` | The built, self-contained page. This is the file you open. |
| `cabin-4k.png` | A 3840 × 2160 still of the original clearing before the Voelori changes. |
| `the-walls-grew-eyes.png` | A 1920 × 1080 capture of the opening view using `?still&samples=24`. |
| `src/ritual.js` | Cabin timing, door permissions, the two exposures and interaction guidance. |
| `src/voelori.js` | Procedural eye shaders, placement, votives, wax and brasswork. |
| `src/victorian.js` | Iron tracery, roses, chalices, journal, clock dial, damask and enamel inlays. |
| `src/bats.js` | Instanced bat mesh, flight paths and roosts. |
| `src/haunts.js` | The figure seen only in the cabin mirror, corner webs and instanced spiders with articulated legs. |
| `src/procession.js` | The wind harp, letters and bench, roadside graves and wandering lights. |
| `tests/ritual.mjs` | Headless logic checks for the door sequence, movement, inputs and flash settings. |
| `tests/geometry.mjs` | Standalone page consistency, script order, shared geometry, mirror clipping, actor visibility, index buffers and animation bounds. |
| `tests/world.mjs` | Full world geometry, paths, sightlines to the door ornament and reflected loft, and the roadside encounter. |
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
| `src/far-director.js` | The far side’s quiet changes out of sight and the timing of the wandering lights. |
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
node tests/ritual.mjs
node tests/geometry.mjs
node tests/world.mjs
```

This requires Node.js; it has been run with v22 and v24, on Windows as well. The script reads `src/template.html` and replaces each `<script src="…">` tag with the contents of that file, in the order they're listed. It refuses to build if a script contains a closing `</script>` tag, or if the page outside the inlined scripts would reference any external file or URL. This is what keeps `index.html` standalone. On the way in it drops comments and indentation from the scripts and from the shaders inside them; names and strings are left alone, and the script prints the built size. There is no longer a size cap (`PLAN-FAR-SIDE.md`, section 10), but everything stays procedural.

The gameplay test runs the scripts in Node with rendering stubbed out. It checks the warning, simulated touch and mouse movement, interface visibility, close-up release, preset restrictions, pause, interaction rays, crossing in both directions and flash timing. It checks all 160 eyes for timing and spacing, including the ones that grow between the window battens.

The geometry test checks the built page against its sources and exercises the shared mesh and visibility code on small samples. It compares the shortcuts that keep loading fast (ground noise worked out a row at a time, copies placed without general matrix products, and triangles sorted into tiles) with plain versions of the same sums. Over thousands of random views, the test compares culling and projected bounds, including puddle reflections, with simpler reference calculations. Separate checks cover the stable ranking of lights and rooms and the background linking of shader programs in a stand-in graphics context. Visual and performance checks need a WebGL 2 browser.

The world test builds the terrain and scenery once in Node without a graphics context. It checks for invalid vertices, missing normals, collapsed triangles and snow with an impossible depth. It swings the front door through its frame, checks the cabin clock and traces sightlines to the door ornament, reflected loft, Spire clock and armillary. Three short rays per wall eye check whether nearby trim obscures its centre or sides.

Other checks cover the porch supports, stair headroom, handrails, spring ice, moored boat and railway trestle. Short rays through the meshes check the broken fountain rim, Spire stair joints, both slopes of the shelter roof, the chapel runner and the station cladding. The test checks the compass bearing and makes sure snow stops at the broken planks on the suspension bridge. It also checks the stones lining the Spire’s doorways, where flush surfaces used to flicker.

Route checks cover the walk to the mirror, approaches to roadside landmarks, main trails, village lanes, both houses’ staircases, the Spire’s 117 steps, boardwalk, stepping stones and suspension bridge. Visual inspection is still useful for spotting props that float or clip through their neighbors.

The wall eyes use one indexed draw per visible room pass, including the mirror. The bats share a mesh and one instanced draw in the main view when in range. The two exposures use the existing display shader after temporal accumulation, so they need no extra render target.

The loft figure uses the existing room reflection and casts no shadow. The spiders share one mesh and at most one draw per visible pass. The three wandering lights share one draw during their short appearance. Meshes grow in pages and reuse their vertex storage during compression. Streams with up to 65,535 distinct vertices use 16-bit indices. The renderer culls moving objects per view and reuses the same visible ranges for depth and colour.

The renderer splits dense scenery into runs of at most 256 triangles and tests groups of 16 runs together. Within each group it only needs to check the view planes that intersect the group. With `WEBGL_multi_draw`, it can skip shorter gaps between visible runs without making another WebGL call. On the far side, it checks instances at the edge of the view against the mesh for their selected level of detail. It rejects a copy only when one plane excludes the whole mesh. Each pass can reuse four recent selections of instance transforms until the streaming buffer wraps.

The Black Mere reflection uses the convex hull of the water surface to exclude dry banks. When the whole hull is in front of the camera, its projected bounds limit the reflection pass, with room for ripples, blur and texture filtering. The main view and reflection still use the same conservative set of lights and rooms.

On the far side, the game bakes soft contact shadows from ground-level obstacles into a single-channel texture when it builds the terrain. This uses about 1 MiB of texture storage and adds no shadow pass.

The renderer asks for all its shader programs as it starts and lets them compile and link in the background, several at once where the browser supports `KHR_parallel_shader_compile` (Chrome, Edge and Safari). It waits for a program only when something is first drawn with it. The far side's programs are the largest, and nothing draws with them until the barred door opens, so they finish a few seconds after the opening view appears. Firefox cannot report whether a program has finished without waiting for it. There, the renderer waits for every program before the first frame, as it always did, so that play never stalls at a first use.

A frame drawn while the graphics driver is still compiling can differ from a later frame of the same view by one colour level in a few pixels. Stills must come out the same every time, so `?still` waits for every program before it draws.

A few things to keep in mind:

- The scripts are classic scripts that share one global scope, not ES modules. Load order matters: `geometry.js` comes first because everything else uses its helpers.
- To add a new source file, add a `<script src="yourfile.js"></script>` line to `src/template.html` in the right place.
- Commit the rebuilt `index.html` along with your changes in `src/`, so that the page in the repository matches the source.
