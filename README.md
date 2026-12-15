# Turnkit 0.2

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
- For a static case preview, put the moves in `setup` and omit `alg`.
- Use modern browsers with WebAssembly, ES modules, top-level await, and CSS 3D transforms. For server-rendered apps import the player in client code only.

## Use the package in an app

For a published release, run `npm install @mobsaiko123/turnkit`.

Install the local archive with `npm install ./packages/mobsaiko123-turnkit-0.2.0.tgz`. Bundlers must preserve the WASM asset referenced by `new URL(..., import.meta.url)`. The static-file approach above works independently of the bundler.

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
| 222, 333, 444, 555, 666, 777 | Cubes | R U' F2 x y z. Rw or r for two layers, 3Rw for three. Width must be smaller than the puzzle. M E S on odd sizes. |
| pyram | Pyraminx | U L R B turn layers, u l r b turn tips |
| skewb | Skewb | R U L B and primes |
| minx | Megaminx | R++ D-- R-- D++ U' and single faces U R F L D B |
| clock | Clock | UR3+ DL2- U1+ y2 ALL4+ |
| sq1 | Square-1 | (1,0) / (3,0) / |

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
