import assert from "node:assert/strict"
import { chromium } from "playwright"
import { once } from "node:events"
process.env.PORT = "0"
const { server } = await import("../scripts/server.js")
if (!server.listening) await once(server, "listening")
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 800, height: 650 } })
  const url = "http://127.0.0.1:" + server.address().port + "/"
  const errors = []
  let wasm = 0
  page.on("pageerror", (e) => errors.push(e.message))
  page.on("request", (r) => {
    if (r.url().endsWith(".wasm")) wasm++
  })
  await page.route(url, (r) =>
    r.fulfill({
      contentType: "text/html",
      body: "<style>body{margin:0}canvas{width:130px}turnkit-preview{width:120px}turnkit-player{display:block;height:244px;width:244px}</style><body></body>",
    }),
  )
  await page.goto(url)
  const data = await page.evaluate(async () => {
    const { renderPreview } = await import("/web/preview.js")
    const { TurnkitPlayer, puzzles } = await import("/web/player.js")
    const tick = () =>
      new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      )
    const player = new TurnkitPlayer()
    player.setAttribute("no-controls", "")
    document.body.append(player)
    await tick()
    const mismatch = []
    for (const puzzle of puzzles) {
      player.setAttribute("puzzle", puzzle)
      const setup =
        puzzle === "sq1" ? "(1,0) /" : puzzle === "clock" ? "UR3+" : "R"
      player.load("", setup)
      const canvas = player.shadowRoot.querySelector("canvas")
      const snapshot = renderPreview({ puzzle, setup, size: canvas.width })
      if (canvas.toDataURL() !== snapshot.toDataURL()) mismatch.push(puzzle)
    }
    player.setAttribute("puzzle", "333")
    player.load("[R,U]")
    player.seek(2)
    player.setCamera(10, -40)
    player.resetView()
    const index = player.index
    player.reset()
    player.remove()
    const rows = [
      ...puzzles.map((puzzle) => ({ puzzle })),
      { view: "top" },
      { view: "oll" },
      { view: "net" },
      { view: "front" },
      { view: "custom", yaw: 25 },
      ...["skewb", "minx", "pyram", "sq1", "clock"].map((puzzle) => ({
        puzzle,
        view: "net",
      })),
      ...["PLL", "COLL", "CMLL", "F2L", "BLD", "PARITY"].map((stickering) => ({
        stickering,
      })),
      { highlight: { pieces: ["UFR"], color: "magenta", dimOthers: true } },
    ]
    const images = rows.map((opts) =>
      renderPreview({
        size: 200,
        setup: opts.puzzle ? "" : "R U R' U R U2 R'",
        ...opts,
      }),
    )
    document.body.append(...images)
    const top = renderPreview({ view: "top", size: 200 })
    const sample = (x, y) =>
      Array.from(top.getContext("2d").getImageData(x, y, 1, 1).data)
    return {
      mismatch,
      index,
      colors: [sample(100, 100), sample(100, 186), sample(186, 100)],
      empty: images.some(
        (c) =>
          !c
            .getContext("2d")
            .getImageData(0, 0, 200, 200)
            .data.some((v) => v),
      ),
    }
  })
  if (process.env.TURNKIT_SCREENSHOT)
    await page.screenshot({
      path: process.env.TURNKIT_SCREENSHOT,
      fullPage: true,
    })
  assert.deepEqual(data.mismatch, [])
  assert.equal(data.index, 2)
  assert.equal(data.empty, false)
  const [up, front, right] = data.colors
  assert.ok(
    up[0] > 200 && up[1] > 200 && front[2] > 200 && right[0] > 200,
    JSON.stringify(data.colors),
  )
  await page.evaluate(() => {
    document.body.replaceChildren()
    for (let i = 0; i < 1000; i++) {
      const el = document.createElement("turnkit-preview")
      el.setAttribute("alg", "R U")
      document.body.append(el)
    }
  })
  const images = page.locator("turnkit-preview canvas")
  await images.first().waitFor()
  assert.ok((await images.count()) < 100)
  await page.locator("turnkit-preview").last().scrollIntoViewIfNeeded()
  await page.locator("turnkit-preview").last().locator("canvas").waitFor()
  assert.equal(wasm, 1)
  const workerReport = await page.evaluate(async () => {
    const { validateCatalog } = await import("/web/validation.js")
    return validateCatalog([{ setup: "R", algorithms: ["R'", "L"] }], {
      worker: true,
    })
  })
  assert.equal(workerReport.passed, 1)
  assert.equal(workerReport.requiresReview, 1)
  assert.deepEqual(errors, [])
  console.log("Preview parity, orientation, gallery and view checks passed")
} finally {
  await browser?.close()
  server.close()
}
