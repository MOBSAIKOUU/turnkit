// Render the actual solved models sequentially at build time. No browser-side generation.
import { chromium } from "playwright"
import { mkdir, writeFile } from "node:fs/promises"
import { once } from "node:events"
import { events } from "../demo/events.js"

process.env.PORT = "0"
const { server } = await import("./server.js")
if (!server.listening) await once(server, "listening")
const folder = new URL("../demo/snapshots/", import.meta.url)
let browser
try {
  await mkdir(folder, { recursive: true })
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 420, height: 420 } })
  const url = "http://127.0.0.1:" + server.address().port + "/"
  await page.route(url, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<style>body{margin:0}turnkit-player{display:block;height:420px}</style><body></body>",
    }),
  )
  await page.goto(url)
  await page.evaluate(async () => {
    await import("/web/player.js")
  })
  for (const id of Object.keys(events)) {
    await page.evaluate(async (id) => {
      const player = document.createElement("turnkit-player")
      player.setAttribute("puzzle", id)
      player.setAttribute("no-controls", "")
      document.body.replaceChildren(player)
      await new Promise((done) =>
        requestAnimationFrame(() => requestAnimationFrame(done)),
      )
    }, id)
    const png = await page.screenshot({ omitBackground: true })
    const webp = await page.evaluate(async (src) => {
      const image = new Image()
      image.src = "data:image/png;base64," + src
      await image.decode()
      const canvas = document.createElement("canvas")
      canvas.width = canvas.height = 420
      canvas.getContext("2d").drawImage(image, 0, 0)
      return canvas.toDataURL("image/webp", 0.94).split(",")[1]
    }, png.toString("base64"))
    const bytes = Buffer.from(webp, "base64")
    await writeFile(new URL(id + ".webp", folder), bytes)
    console.log(id, bytes.length, "bytes")
  }
} finally {
  await browser?.close()
  server.close()
}
