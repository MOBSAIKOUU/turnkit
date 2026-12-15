import { chromium } from "playwright"
import assert from "node:assert/strict"
import { once } from "node:events"
process.env.PORT = "0"
const { server } = await import("../scripts/server.js")
if (!server.listening) await once(server, "listening")
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({
    reducedMotion: "reduce",
    hasTouch: true,
  })
  const input = await page.context().newCDPSession(page)
  page.setDefaultTimeout(15000)
  const errors = []
  const requests = []
  page.on("request", (request) =>
    requests.push(new URL(request.url()).pathname),
  )
  page.on("pageerror", (e) => errors.push(e.message))
  await page.goto("http://127.0.0.1:" + server.address().port)
  const player = page.locator("#sim turnkit-player")
  const idle = () =>
    page.waitForFunction(
      () => !document.querySelector("#sim turnkit-player").playing,
    )
  await page.waitForSelector(".card")
  await page.waitForSelector("#sound svg")
  assert.equal(await page.getAttribute("#sound", "aria-pressed"), "true")
  assert.equal(await page.locator(".card svg[data-variant]").count(), 11)
  await page.click("#sound")
  assert.equal(await page.evaluate(() => localStorage.getItem("iconSounds")), "off")
  await page.click("#sound")
  assert.equal(await page.getAttribute("#sound", "aria-pressed"), "true")
  await page.evaluate(() => document.fonts.ready)
  assert.ok(await page.evaluate(() => document.fonts.check("15px Inter")))
  const ids = await page
    .locator(".card")
    .evaluateAll((nodes) => nodes.map((n) => n.dataset.puzzle))
  assert.equal(ids.length, 11)
  assert.equal(await page.locator("turnkit-player").count(), 0)
  assert.equal(await page.locator(".card img").count(), 11)
  await page.waitForFunction(
    () => document.querySelector(".card img").naturalWidth > 0,
  )
  assert.ok(
    requests.filter((path) => path.startsWith("/snapshots/")).length < 11,
  )
  await page.click(".install-link")
  await page.click('[aria-controls="html-steps"]')
  assert.ok(await page.isVisible("#html-code"))
  const archive=await page.request.get(new URL("/turnkit.zip",page.url()).href)
  assert.equal(archive.headers()["content-type"],"application/zip")
  assert.equal((await archive.body()).subarray(0,2).toString(),"PK")
  await page.click('[aria-controls="npm-steps"]')
  assert.equal(await page.textContent("#command"),"npm install @mobsaiko123/turnkit")
  await page.context().grantPermissions(["clipboard-read","clipboard-write"])
  await page.click('[data-copy="command"]')
  assert.equal(await page.evaluate(()=>navigator.clipboard.readText()),await page.textContent("#command"))
  await page.click('[data-filter="side"]')
  assert.equal(await page.locator(".card:visible").count(), 5)
  await page.click('[data-filter="cube"]')
  assert.equal(await page.locator(".card:visible").count(), 6)
  await page.click('[data-filter="all"]')
  await page.click("#theme")
  assert.equal(await page.getAttribute("html", "data-theme"), "dark")
  await page.click("#theme")
  await page.click("#docs")
  await page.keyboard.press("Escape")
  assert.ok(!requests.some((path) => path.startsWith("/web/")))
  for (const id of ids) {
    const thumbnail = page.locator(`.card[data-puzzle="${id}"] img`)
    await thumbnail.scrollIntoViewIfNeeded()
    await page.waitForFunction(
      (id) =>
        document.querySelector(`.card[data-puzzle="${id}"] img`)
          .naturalWidth === 420,
      id,
    )
    await page.click(`.card[data-puzzle="${id}"]`)
    await player.waitFor()
    assert.equal(await page.locator("turnkit-player").count(), 1)
    assert.equal(await page.textContent("#error"), "", id)
    assert.equal(await player.getAttribute("puzzle"), id)
    if (["333", "sq1", "clock", "minx"].includes(id)) {
      const pixels = () =>
        player.evaluate(async (p) => {
          await new Promise((r) =>
            requestAnimationFrame(() => requestAnimationFrame(r)),
          )
          return p.shadowRoot.querySelector("canvas").toDataURL()
        })
      const initial = await pixels()
      const box = await player.boundingBox()
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x, y + box.height * 0.63, { steps: 5 })
      await page.mouse.move(x + 75, y + box.height * 0.63, { steps: 4 })
      await page.mouse.up()
      const rotated = await pixels()
      assert.notEqual(rotated, initial, id)
      await page.mouse.move(x, y)
      assert.equal((await pixels()) === rotated, true, id)
      await page.click("#home")
      assert.equal((await pixels()) === initial, true, id)
      for (const [type, touchPoints] of [
        ["touchStart", [{ x, y }]],
        ["touchMove", [{ x: x - 55, y: y + 50 }]],
        ["touchEnd", []],
      ])
        await input.send("Input.dispatchTouchEvent", { type, touchPoints })
      assert.notEqual(await pixels(), initial, id)
      assert.equal(await player.evaluate((p) => p.index), 0)
      await page.click("#home")
    }
    if (process.env.SNAPSHOTS)
      await player.screenshot({ path: "target/" + id + ".png" })
    await player.evaluate((p) => (p.speed = 8))
    await page.click("#play")
    await idle()
    assert.ok(
      await player.evaluate((p) => p.index === p.moves.length && p.index > 0),
      id,
    )
    if (await page.isChecked("#setup"))
      assert.ok(await player.evaluate((p) => p.solved), id)
    await page.click("#prev")
    await idle()
    assert.ok(await player.evaluate((p) => p.index === p.moves.length - 1), id)
    await page.click("summary")
    await page.click("#clear")
    assert.ok(await player.evaluate((p) => p.solved), id)
    await page.locator("#keys button").first().click()
    await idle()
    assert.equal(await player.evaluate((p) => p.index), 1, id)
    await page.click("#dismiss")
    await player.waitFor({ state: "detached" })
  }
  assert.equal(requests.filter((path) => path.endsWith(".wasm")).length, 1)
  const card = page.locator('.card[data-puzzle="333"]')
  await card.focus()
  await page.keyboard.press("Enter")
  await player.waitFor()
  await page.click("summary")
  assert.equal(await player.evaluate((p) => p.solved), false)
  await player.evaluate((p) => (p.speed = 1))
  await page.click("#play")
  await idle()
  assert.deepEqual(await player.evaluate((p) => [p.index, p.solved]), [7, true])
  await page.click("#prev")
  await idle()
  assert.equal(await player.evaluate((p) => p.index), 6)
  await page.click("#first")
  await page.click("#play")
  await page.click("#play")
  assert.equal(await player.evaluate((p) => p.playing), false)
  await player.evaluate((p) => p.seek(3))
  await page.locator("#keys button").first().click()
  await idle()
  assert.equal(await player.evaluate((p) => p.index), 4)
  await page.click("#embed")
  const snippet = await page.textContent("#embed-code")
  assert.ok(snippet.includes('alg="R U R\' R"'))
  await page.click("#close")
  await page.fill("#alg", "B ?")
  assert.match(await page.textContent("#error"), /character 3/)
  await page.click("#clear")
  assert.equal(await player.evaluate((p) => p.solved), true)
  await page.setViewportSize({ width: 360, height: 780 })
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 360)
  await page.keyboard.press("Escape")
  assert.equal(
    await page.evaluate(() => document.activeElement.dataset.puzzle),
    "333",
  )
  assert.equal(await page.evaluate(() => document.body.scrollWidth), 360)
  await page.evaluate(
    (html) => {
      document.body.innerHTML = html
    },
    snippet.slice(snippet.indexOf("<turnkit-player")),
  )
  assert.equal(
    await page.locator("body > turnkit-player").evaluate((p) => p.moves.length),
    4,
  )
  const embedded = page.locator("body > turnkit-player")
  await embedded.getByText("Play").click()
  await page.waitForFunction(
    () => document.querySelector("turnkit-player").index === 4,
  )
  const mismatches = await page.evaluate(async () => {
    const { Cube } = await import("/web/core.js")
    const { camera } = await import("/web/render/camera.js")
    const { createCube, drawCube, updateCube } =
      await import("/web/render/cube.js")
    const canvas = document.createElement("canvas")
    canvas.width = canvas.height = 240
    const ctx = canvas.getContext("2d", { willReadFrequently: true })
    const failures = []
    for (let n = 2; n <= 7; n++) {
      const model = createCube(n)
      const cube = new Cube(String(n).repeat(3))
      updateCube(model, cube, 240)
      const moves = ["R", "U'", "F2", "D", "B'", "L", "x", "y", "z"]
      if (n >= 3) moves.push("Uw", "Bw'")
      if (n % 2) moves.push("M", "E'", "S")
      if (n >= 4) moves.push("3Rw")
      for (const [i, m] of moves.entries()) {
        const yaw = i % 2 ? -37 : 134,
          pitch = i % 3 ? -25 : 40
        const render = (turn) => {
          drawCube(canvas, model, camera(yaw, pitch), turn, 1)
          return ctx.getImageData(0, 0, 240, 240).data
        }
        const last = render(cube.turnInfo(m))
        cube.apply(m)
        updateCube(model, cube, 240)
        const committed = render()
        let error = 0
        for (let k = 0; k < last.length; k++)
          error += Math.abs(last[k] - committed[k])
        // Allow subpixel seams and a change in the direction of the gloss.
        if (error / last.length > 6 || !committed.some((x) => x))
          failures.push([n, m, error / last.length])
      }
    }
    return failures
  })
  assert.deepEqual(mismatches, [])
  assert.deepEqual(errors, [])
  console.log("Browser checks passed")
} finally {
  await browser?.close()
  server.close()
}
