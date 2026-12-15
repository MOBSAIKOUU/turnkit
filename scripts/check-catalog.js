import { readdir, readFile, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { Puzzle, invert, validateCatalog } from "../web/core.js"

// Exercise recorded setups and all alternatives. This checks playback, not case identity.
const [folder, output, additional] = process.argv.slice(2)
const rows = []
const issues = []
let previews = 0,
  demos = 0
for (const dir of [folder, additional].filter(Boolean))
  for (const file of await readdir(dir)) {
    if (!file.endsWith(".json")) continue
    const { id, areas } = JSON.parse(await readFile(join(dir, file), "utf8"))
    const lowercase = Number(id[0]) >= 4 ? "inner" : "wide"
    for (const { cases } of areas)
      for (const row of cases) {
        rows.push({
          puzzle: id,
          id: row.id,
          setup: row.setup || undefined,
          lowercase,
          algorithms: row.algorithms.map((a) =>
            a.moves.replace(/^\[\]\s*/, ""),
          ),
        })
      }
    if (dir !== folder) continue
    const p = new Puzzle(id)
    const opts = { lowercase }
    for (const { cases } of areas)
      for (const row of cases) {
        const run = (algorithm, phase, index) => {
          const notation =
            id === "skewb" && /[rlb]/.test(algorithm)
              ? { skewb: "rubik" }
              : opts
          try {
            const setup = row.setup || invert(algorithm, id, notation)
            p.reset().apply(setup, { ...opts, phase: "setup" })
            if (phase === "demo")
              p.apply(algorithm.replace(/^\[\]\s*/, ""), notation)
          } catch (e) {
            issues.push({
              puzzle: id,
              id: row.id,
              index,
              phase,
              setup: row.setup,
              algorithm,
              error: e.toJSON?.() ?? e.message,
            })
          }
        }
        run(row.algorithms[0]?.moves ?? "", "preview", 0)
        previews++
        row.algorithms.forEach(({ moves }, i) => {
          run(moves, "demo", i)
          demos++
        })
      }
  }
console.log({ previews, demos })
for (const phase of ["preview", "demo"]) {
  const failures = issues.filter((i) => i.phase === phase)
  console.log(
    phase,
    failures.length,
    Object.fromEntries(
      Object.entries(Object.groupBy(failures, (i) => i.puzzle)).map(
        ([id, fail]) => [id, fail.length],
      ),
    ),
  )
}
// This second pass deliberately shares the first inverse across alternatives.
const { total, counts } = await validateCatalog(rows, { goal: () => true })
console.log("Shared setup execution", total, counts)
if (output)
  await writeFile(
    output,
    JSON.stringify(
      { previews, demos, issues, sharedSetup: { total, counts } },
      null,
      2,
    ),
  )
