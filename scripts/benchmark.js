import { chromium } from "playwright"
import { once } from "node:events"
process.env.PORT = "0"
const { server } = await import("./server.js")
if (!server.listening) await once(server, "listening")
let browser
try {
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } })
  const cdp = await page.context().newCDPSession(page)
  await cdp.send("Performance.enable")
  const metrics = async () =>
    Object.fromEntries(
      (await cdp.send("Performance.getMetrics")).metrics.map((m) => [
        m.name,
        m.value,
      ]),
    )
  await page.goto("http://127.0.0.1:" + server.address().port)
  await page.waitForSelector(".card img")
  console.log("Gallery players:", await page.locator("turnkit-player").count())
  for (const id of process.argv.length > 2
    ? process.argv.slice(2)
    : ["777", "333", "minx"]) {
    await page.click(`[data-puzzle="${id}"]`)
    const player = page.locator("#sim turnkit-player")
    await player.waitFor()
    const sequence =
      {
        minx: "R++ D-- U R--",
        sq1: "(1,0) / (3,0) /",
        clock: "UR3+ y2 L2- ALL1+",
      }[id] ?? "R U R' U'"
    await player.evaluate((p, alg) => p.load(alg), sequence)
    await page.waitForTimeout(250)
    const start = await metrics()
    const result = await player.evaluate(async (p) => {
      const times = []
      let previous = performance.now()
      p.play()
      while (p.playing) {
        await new Promise(requestAnimationFrame)
        const now = performance.now()
        times.push(now - previous)
        previous = now
      }
      times.sort((a, b) => a - b)
      return {
        nodes: p.shadowRoot.querySelectorAll("*").length,
        frames: times.length,
        p95ms: Math.round(times[Math.floor(0.95 * times.length)]),
        over33ms: times.filter((t) => t > 33.5).length,
      }
    })
    const end = await metrics()
    console.log(id, {
      ...result,
      mainThreadMs: Math.round((end.TaskDuration - start.TaskDuration) * 1000),
    })
    await page.click("#dismiss")
    await player.waitFor({ state: "detached" })
  }
} finally {
  await browser?.close()
  server.close()
}
