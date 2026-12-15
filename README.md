# Turnkit

An independent twisty puzzle simulator for Rust and a browser player built on the same engine. The web package includes the compiled WebAssembly module. It runs without a Rust installation, build step, framework, or external service.

## Preview

Run `npm start` in the source directory and open http://127.0.0.1:4173. Choose a puzzle card and play the preset or type a sequence. Drag to inspect the puzzle. The view never changes the move axes. Expand **Options and manual turns** for speed, inverse setup and individual moves. Use **Embed** to copy the current sequence and setup.

## Embed on a website

Copy everything inside `web/`, including `render/` and `turnkit.wasm`, into a public `turnkit/` directory. Serve them over HTTP or HTTPS. Use JavaScript module MIME types and `application/wasm` for the binary.

```html
<script type="module" src="./turnkit/player.js"></script>
<turnkit-player
  puzzle="333"
  setup="inverse"
  alg="R U R' U R U2 R'"
  style="height: 420px"
></turnkit-player>
```

- Omit `setup` to start solved. Give it a move sequence for a specific starting state, or use `inverse` to finish solved.
- Add `autoplay` to start immediately or `no-controls` to hide the buttons.
- Use `turnkit-preview` for galleries. Import `preview.js` alongside `player.js` to register both elements.
- Use modern browsers with WebAssembly, ES modules, top-level await, and CSS 3D transforms. For server-rendered apps import the player in client code only.

## Use the package in an app

For a published release, run `npm install @mobsaiko123/turnkit`.

Install the local archive with `npm install ./packages/mobsaiko123-turnkit-0.5.0.tgz`. Bundlers must preserve the WASM asset referenced by `new URL(..., import.meta.url)`. The static-file approach above works independently of the bundler.

```js
import { TurnkitPlayer } from "@mobsaiko123/turnkit"

const player = new TurnkitPlayer()
document.body.append(player)
player.load("R U R' U R U2 R'", "inverse")
player.speed = 1.5
player.addEventListener("change", () => console.log(player.index, player.solved))
player.play()
```

| Method | Behavior |
| --- | --- |
| `load(alg, setup = "")` | Validate and replace the sequence and starting state |
| `play()`, `pause()` | Play from the current index or pause at the last completed move |
| `step(1)`, `step(-1)` | Animate one move forward or backward |
| `seek(n)`, `reset()` | Jump to n completed moves or back to the starting state |
| `apply(alg)` | Replace unplayed moves and animate the new sequence |
| `resetView()` | Restore the camera angle |

Read `moves`, `index`, `playing`, and `solved` on the player. Invalid attributes dispatch `algorithmerror` with the error in `event.detail`. Invalid algorithm strings passed to methods throw a SyntaxError.

### Headless JavaScript

```js
import { Cube, invert, parse } from "@mobsaiko123/turnkit/core"
const alg = "R U R' U'"
const cube = new Cube("333")
cube.apply(invert(alg))
for (const move of parse(alg)) cube.apply(move)
console.log(cube.solved) // true
```

Use `new Cube("777")` or `new Puzzle("pyram")` from `@mobsaiko123/turnkit/core`. Pass the ID as the second argument to `parse` and `invert` outside 3×3. Each instance owns independent state.

- Cubes expose size³ records of 12 signed bytes via `pieces`. Each record stores position followed by three local basis vectors. Coordinates point right, down and front. Odd sizes use unit spacing, even sizes use spacing 2 to avoid fractions. Records stay in solved order with x varying fastest. `turnInfo(move)` returns axis, signed quarter turns and a `selection` byte per piece. The numeric mask remains available on 2×2 and 3×3.
- Other puzzles expose `pieces` as a Float32Array. `preview(move, progress)` returns a temporary frame without changing the puzzle. Each panel contains a palette index, vertex count, three normal components and xyz vertex triples. Clock frames contain side, pin mask and nine hands per side. The Clock renderer interpolates between completed states.

## Case previews

Import the browser module once, then add as many cases as needed.

```html
<script type="module" src="./turnkit/preview.js"></script>
<turnkit-preview puzzle="333" view="top" stickering="OLL"
  setup="R U2 R' U' R U' R'"></turnkit-preview>
```

```js
import { renderPreview } from "@mobsaiko123/turnkit/preview"

const thumbnail = renderPreview({
  puzzle: "333", algorithm: "R U R' U R U2 R'", view: "oll", size: 256
})
document.body.append(thumbnail)
```

The component uses `alg` for the algorithm attribute. The function uses `algorithm`. Omitting the setup derives it from the inverse of the algorithm. Supply an empty setup to start solved. Invalid setups dispatch `algorithmerror` on the component and throw in the function. A connected preview can be reconfigured through its `options` property. Properties override attributes.

The static renderer shares one resettable engine per model. Connected cards render as they enter the viewport and release their canvas on exit. The shared cache holds at most 128 images and 4,194,304 pixels. Call `clearPreviewCache()` to release cached images and preview engines. The player owns independent state.

| View | Result |
| --- | --- |
| `isometric`, `3d` | Static frame of the default player camera. Use the player for dragging. |
| `top` | Cube upper face with four adjacent strips, or an overhead projection of a side puzzle |
| `oll` | Cube top view with upper-color stickers emphasized |
| `net` | Cube cross, triangular or pentagonal faces, both Clock dials, or four opposing Square-1 projections |
| `front` | Straight-on view |
| `custom` | Explicit `yaw` and `pitch` in degrees |

The solved cube, Skewb, Square-1 and Megaminx show yellow above blue with red on the right. Pyraminx has a top tip, blue front, red right and yellow base. Clock starts upright. Event aliases `333oh`, `333fm`, `333bf`, `333mbf`, `444bf` and `555bf` use the corresponding cube. Dragging never changes the moves. `resetView()` restores the reference camera, while `reset()` also restores the case.

```js
player.orientation = { up: "yellow", front: "blue" }
player.setCamera(-25, -35)
player.setAttribute("stickering", "F2L")
player.highlight({ pieces: ["UFR", "FR"], color: "#2563eb", dimOthers: true })
player.highlight() // Clear the override
```

The cube orientation specifies adjacent colors in the solved reference frame. The cube masks are `FULL`, `OLL`, `PLL`, `F2L`, `COLL`, `CMLL`, `BLD`, `PARITY` and `CUSTOM`. Use `highlight.pair` for F2L and `highlight.targets` for BLD. PARITY emphasizes upper edges. To isolate a particular parity case select the affected pieces explicitly. Use `stickers: ["UFR:U"]` for an individual home sticker or `hide: true` to hide selected markings. Side models accept panel IDs or Clock dial IDs. The same options work in previews. Display changes leave the engine state intact.

## Notation and source positions

```js
import { Algorithm, parseAlgorithm } from "@mobsaiko123/turnkit/core"

const alg = new Algorithm("[R,U]2 [F: (R U)2]")
console.log(alg.expand(), alg.inverse(), alg.steps)
const check = parseAlgorithm("2R 2-3Rw r", "444", { lowercase: "inner" })
```

`steps` on an algorithm or player associates every expanded move with its original token and zero-based UTF-16 offsets `position` and `end` (exclusive). The parser accepts nested groups, repetitions, inverses, commutators and conjugates. Expansion is limited to 10,000 moves and 32 nested groups. Use `parseAlgorithm` for a result with `valid` and `errors`, or `parse` for an array that throws on bad input. Square-1 legality requires applying the moves to an actual state. A blocked slash reports the move index, phase and top and bottom seam positions in 30-degree units relative to the cut.

## Inspect, save and validate

```js
import { Puzzle } from "@mobsaiko123/turnkit/core"
import { validateCase, validateCatalog } from "@mobsaiko123/turnkit/validation"

const puzzle = new Puzzle("333").apply("R U")
const before = puzzle.getState()
puzzle.apply("F")
console.log(puzzle.getPiece("UFR"), puzzle.getAffectedPieces(before))
const json = JSON.stringify(puzzle.exportState())
const restored = new Puzzle("333").importState(JSON.parse(json))

const result = validateCase({
  puzzle: "333", setup: "R", algorithm: "R' U", goal: "pll", allowAUF: true
})
console.log(result.requiredAUF) // U'
const report = await validateCatalog([
  { id: "example", puzzle: "333", setup: "R", algorithms: ["R'", "L"] }
])
```

`getState()` is a detached inspection snapshot. Cubies have a home ID, current slot, doubled coordinates, and a map from home stickers to current faces. On larger cubes use the returned IDs with an @ suffix to distinguish wings and centers. Use `getCorners()`, `getEdges()`, `getCenters()`, `isCrossSolved()`, `isF2LSolved()` and `isOLLSolved()` for cube-specific queries. Side events expose panel geometry or Clock readings. `exportState()` stores version 1, the puzzle ID, and a replayable move history. Storage and restoration time grow with move count. A failed import leaves the previous state unchanged.

Goals include `solved`, `cross`, `f2l`, `oll`, `pll`, `corners`, a subset such as `{ corners: ["UFR"] }`, or a synchronous predicate receiving the puzzle. Cube validation checks the reference frame. Pass `rotations: ["x'", "y2"]` to permit explicit realignments before AUF. PLL permits AUF by default. OLL also requires preserved F2L. The low-level `solved` property continues to ignore whole-puzzle orientation.

Results separate syntax, mechanical legality, goal completion and the required adjustment. Missing setups use an inverse and are marked `derived`. An empty string is an explicit solved setup. Batch validation uses the first alternative to derive a missing setup once and keeps derived successes out of `passed`. Each alternative may be a string or an object containing `moves`. Supply `setupNotation` when recorded setups use different conventions. Reports omit detailed states unless `includeStates: true` is requested. Pass `{ worker: true }` as the second argument in browsers for background validation with serializable goals.

Run `node scripts/check-catalog.js <wca-directory> <report.json> [non-wca-directory]` on Cubing Library data. The first pass tests each WCA preview and demo for executability. The second tests shared setups and counts unsupported models. Neither pass establishes that every algorithm solves its named case. Supply independent setups and method-specific goals for that check.

## Use from Rust

Add a path dependency pointing to this directory in the consuming Cargo.toml.

```toml
[dependencies]
turnkit = { path = "../turnkit" }
```

```rust
use turnkit::{Algorithm, Cube};

fn main() -> Result<(), Box<dyn std::error::Error>> {
    let alg: Algorithm = "R U R' U R U2 R'".parse()?;
    let mut cube = Cube::default();
    cube.apply(&alg.inverse());
    for &m in &alg.0 {
        cube.turn(m);
        let _frame = cube.pieces();
    }
    assert!(cube.is_solved());
    Ok(())
}
```

Use `cube.execute("R U")?` for a single string. Parse errors leave state unchanged. Solved detection ignores center twists and whole-cube orientation.

## Notation and scope

Set the player's `puzzle` attribute to a listed ID. In Rust use `Cube::new(6).unwrap()` or `Puzzle::new(Event::Pyraminx)`. Both support `execute` for validated moves. Validate size-dependent moves with `cube.validate(&alg)?` before calling the lower-level `apply` or `turn` methods.

| ID | Puzzle | Examples |
| --- | --- | --- |
| 222, 333, 444, 555, 666, 777 | Cubes | R U' F2 x y z, Rw, 3Rw, 2R, 2-3Rw and full widths. M E S select the middle on odd cubes and all inner layers on even cubes larger than 2. |
| pyram | Pyraminx | U L R B turn layers, u l r b turn tips, Dw excludes the top tip, y rotates the puzzle |
| skewb | Skewb | R U L B, F, r l b f, x y z, S and H |
| minx | Megaminx | R++ D-- R-- D++ U', U R F L D B, Br Bl BR BL Dfr Dbr Dfl Dbl, doubles, triples and rotations |
| clock | Clock | UR3+ DL2- U1+ y2 ALL4+ |
| sq1 | Square-1 | (1,0) / (3,0) / |

Lowercase cube moves default to two layers. Use `lowercase: "inner"` for the second layer or set the player attribute `lowercase="inner"`. The default Skewb R, U, L, B and F pivots are DBR, UBL, DFL, DBL and DFR. Lowercase r, l, b, f are the corresponding bottom corners. In mixed-case `skewb: "rubik"` notation, uppercase R, L, B, F use URB, ULF, UBL, UFR. The default [Sarah triggers](https://sarah.cubing.net/skewb/my-method) use S = F' L F L' and its inverse H. Select `skewb: "fcn"` for the catalog shortcut R' L R L'. Confirm the convention with each source. On Megaminx y is a 72-degree up rotation, x flips around the horizontal axis, and z is a half-turn through the U/F edge midpoint. These rotation conventions are model-specific.

Separate side-event moves with spaces. Square-1 rejects blocked slices. An inverse setup must itself be executable from solved. Clock wheel moves reset pins. Standalone pin settings have no automatic inverse. Stepping back on Clock restores the previous state immediately. The renderer shows a two-sided dial board. Other side events use colored exterior panels and simplified cut surfaces. This release covers a subset of [WCA notation](https://www.worldcubeassociation.org/regulations/#article-12-notation). It does not generate official scrambles or solve puzzles.

## Source layout

The demo uses static WebP previews in `demo/snapshots/`. It requests images as cards enter the viewport and imports the player and WebAssembly only when you open a card. After changing the visual models, run `npm run snapshots` with Playwright Chromium installed to refresh the previews. Rebuild WebAssembly first if Rust geometry changed.

| Folder | Contents |
| --- | --- |
| src/ | Rust cube engine, event rules, geometry, Clock and WASM bridge |
| web/ | Public JS modules, types, renderers and compiled WASM |
| demo/ | Playground, presets, controls and styles |
| tests/ | Native Rust, Node and Chromium checks |
| scripts/ | Local server, WASM build copy and PowerShell environment |
| packages/ | Local npm archives |
| examples/ | Native Rust examples |

## Deploy the preview

Run `npm run build` with Node.js and serve `dist/` at the site root. Vercel reads the build command and output directory from `vercel.json`. The preview uses the compiled `web/turnkit.wasm` in Git, so the host needs no Rust toolchain.

After changing the Rust engine, run `npm run build:wasm` and commit the updated `web/turnkit.wasm` alongside the source changes.

## Development

Run `npm run benchmark` to measure four turns each on 7×7, 3×3 and Megaminx in headless Chromium. Use `npm run benchmark -- 777 sq1 clock` to select puzzles. Compare frame intervals and main-thread time on the same machine. These measurements include browser scheduling overhead.

The cube renderer caches six face textures. It updates changed stickers after a move and projects the visible portions of up to three rotating sections onto a single canvas. Side events use the same canvas with their own geometry. Idle players redraw on resize, camera changes or state changes.

With Rust, Cargo, Node.js and npm installed, run the following in the source checkout.

```sh
rustup target add wasm32-unknown-unknown
cargo test
cargo run --example case
npm run build:wasm
npm run build
npm test
npm ci
npx playwright install chromium
npm run test:browser
npm run archive
```

On this Windows checkout, run `. ./scripts/local-rust.ps1` in PowerShell to select the workspace-local Rust installation for the current shell. Use `cargo +stable-gnu test` and `cargo +stable-gnu run --example case` for native checks. Use the default toolchain for `npm run build:wasm`.

## Credits

Astra 6.3 built the Rust library for 3D WCA puzzle previews from scratch.
