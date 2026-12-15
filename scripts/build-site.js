import { cp, readFile } from "node:fs/promises"

// Deploy the same precompiled player shipped in the npm package.
const wasm = await readFile("web/turnkit.wasm")
if (!WebAssembly.validate(wasm)) {
  throw new Error("Invalid web/turnkit.wasm. Rebuild it with npm run build:wasm.")
}
await cp("demo", "dist", { recursive: true })
await cp("web", "dist/web", { recursive: true })
