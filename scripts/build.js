import { copyFileSync } from "node:fs"
copyFileSync(
  "target/wasm32-unknown-unknown/release/turnkit.wasm",
  "web/turnkit.wasm",
)
