import { createServer } from "node:http"
import { readFile } from "node:fs/promises"
import { events } from "../demo/events.js"
const files = new Set([
  ...Object.keys(events).map((id) => "snapshots/" + id + ".webp"),
  "index.html",
  "turnkit.zip",
  "turnkit.svg",
  "demo.js",
  "icons.js",
  "style.css",
  "events.js",
  "fonts/InterVariable.woff2",
  "fonts/inter-license.txt",
  "web/player.js",
  "web/notation.js",
  "web/preview.js",
  "web/state.js",
  "web/validation.js",
  "web/catalog-worker.js",
  "web/render/diagram.js",
  "web/render/net.js",
  "web/render/style.js",
  "web/core.js",
  "web/turnkit.wasm",
  "web/render/side.js",
  "web/render/clock.js",
  "web/render/cube.js",
  "web/render/camera.js",
])
const types = {
  svg: "image/svg+xml",
  zip: "application/zip",
  webp: "image/webp",
  woff2: "font/woff2",
  txt: "text/plain",
  html: "text/html; charset=utf-8",
  css: "text/css",
  js: "text/javascript",
  wasm: "application/wasm",
}
export const server = createServer(async (req, res) => {
  const file = req.url.slice(1).split("?")[0] || "index.html"
  if (!files.has(file)) return res.writeHead(404).end()
  try {
    const path = file.startsWith("web/") ? file : "demo/" + file
    const content = await readFile(new URL("../" + path, import.meta.url))
    res.writeHead(200, {
      "Content-Type": types[file.split(".").pop()],
      "Cache-Control": "no-cache",
    })
    res.end(content)
  } catch {
    res.writeHead(500).end("Could not load " + file)
  }
}).listen(Number(process.env.PORT ?? 4173), "127.0.0.1", () =>
  console.log("http://127.0.0.1:" + server.address().port),
)
