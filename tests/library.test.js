import test from "node:test"
import assert from "node:assert/strict"
import {
  Algorithm,
  Puzzle,
  Cube,
  parse,
  invert,
  parseAlgorithm,
  puzzles,
} from "../web/core.js"
import { validateCase, validateCatalog } from "../web/validation.js"
import { palette } from "../web/render/style.js"

test("layer selections match equivalent sequences without intermediate steps", () => {
  for (let size = 2; size <= 7; size++) {
    const id = String(size).repeat(3)
    for (const [turn, expanded] of [
      ["2R", "Rw R'"],
      [size + "Rw", "x"],
      [size + "Dw", "y'"],
      ...(size >= 3
        ? [
            ["3R", "3Rw Rw'"],
            ["2-3Rw", "3Rw R'"],
          ]
        : []),
      ...(size >= 4 && size % 2 === 0 ? [["M", size - 1 + "Lw L'"]] : []),
    ]) {
      const p = new Cube(id)
      assert.equal(parse(turn, id).length, 1)
      assert.deepEqual(
        p.apply("U F").apply(turn).pieces,
        new Cube(id).apply("U F").apply(expanded).pieces,
      )
    }
  }
  assert.deepEqual(parse("r Rw", "444", { lowercase: "inner" }), ["2R", "Rw"])
  assert.throws(() => parse("3-2Rw", "444"))
  assert.throws(() => parse("4R", "333"))
})
test("source positions survive group expansion and inversion", () => {
  const a = new Algorithm("[R,U]2 [F: (R U)2]")
  assert.equal(a.expand(), "R U R' U' R U R' U' F R U R U F'")
  assert.equal(a.steps[6].position, 1)
  assert.equal(a.steps[7].token, "U")
  assert.ok(new Cube().apply(a.text).apply(a.inverse()).solved)
  const bad = parseAlgorithm("R (U F)2 Q")
  assert.equal(bad.errors[0].index, 5)
  assert.equal(bad.errors[0].position, 9)
  for (const input of ["()", "[R,]", "U)", "(U)0", "[R,U", "(U)10001", "R ?"])
    assert.equal(parseAlgorithm(input).valid, false)
})
test("side turns invert and notation conventions remain distinct", () => {
  for (const [id, alg] of Object.entries({
    skewb: "S x H y2 b r l F z",
    minx: "x y2 Br Bl BR' Dfr2 Dbr3' z",
    pyram: "Dw y R2",
  })) {
    const p = new Puzzle(id)
    const start = p.pieces
    p.apply(alg).apply(invert(alg, id))
    assert.ok(p.solved)
    assert.ok(start.every((v, i) => Math.abs(v - p.pieces[i]) < 0.0001))
  }
  assert.deepEqual(parse("S", "skewb"), ["F'", "L", "F", "L'"])
  assert.deepEqual(parse("R r", "skewb", { skewb: "rubik" }), ["URB", "r"])
  assert.ok(!new Puzzle("skewb").apply("R r'", { skewb: "rubik" }).solved)
})
test("blocked slices preserve state and identify phase and seams", () => {
  const p = new Puzzle("sq1")
  assert.throws(
    () => p.apply("(-1,0) /", { phase: "setup" }),
    (e) =>
      e.type === "BLOCKED_SLICE" &&
      e.index === 1 &&
      e.phase === "setup" &&
      e.position === 7 &&
      e.alignment.top.length === 8 &&
      e.alignment.bottom.length === 8,
  )
  assert.ok(p.solved)
  const failed = validateCase({
    puzzle: "sq1",
    setup: "(-1,0)",
    algorithm: "/",
  })
  assert.equal(failed.legal, false)
  assert.equal(failed.errors[0].phase, "algorithm")
})
test("case goals distinguish legal, solved, AUF, rotations and partial goals", () => {
  const run = (algorithm, goal, extra = {}) =>
    validateCase({ setup: "", algorithm, goal, ...extra })
  assert.equal(run("U", "solved").valid, false)
  assert.equal(run("U", "pll").requiredAUF, "U'")
  assert.equal(run("U2", "solved", { allowAUF: true }).requiredAUF, "U2")
  assert.equal(run("x", "solved").valid, false)
  assert.equal(run("x", "solved", { rotations: ["x'"] }).rotation, "x'")
  assert.equal(run("U", "oll").valid, true)
  assert.equal(run("D", "oll").valid, false)
  assert.equal(run("R U R' U R U2 R'", "f2l").valid, true)
  assert.equal(run("R U R' U R U2 R'", "oll").valid, false)
  assert.equal(run("R", (p) => !p.solved).valid, true)
  assert.equal(run("U", "cross").valid, true)
  assert.equal(run("U", "corners").valid, false)
  assert.equal(run("Q", "solved").notationValid, false)
  assert.equal(run("R", "solved").legal, true)
})
test("state inspection tracks physical pieces across turns", () => {
  const p = new Cube("333oh")
  assert.equal(p.getCorners().length, 8)
  assert.equal(p.getCenters().length, 6)
  assert.equal(p.getEdges().length, 12)
  assert.equal(p.getPiece("URF").slot, "UFR")
  p.apply("R")
  assert.equal(p.getPiece("UFR").slot, "UBR")
  assert.equal(p.getAffectedPieces().length, 8)
  assert.deepEqual(palette(), [
    "#fa2541",
    "#ff7414",
    "#fcfdff",
    "#fff324",
    "#0876f7",
    "#00d577",
  ])
  assert.throws(() => palette({ front: "white", up: "yellow" }))
})
test("JSON state is portable, detached and restored atomically across all models", () => {
  for (const id of puzzles) {
    const p = new Puzzle(id).apply(
      id === "sq1" ? "(1,0) /" : id === "clock" ? "UR3+ y2 DL" : "R U",
    )
    const saved = JSON.parse(JSON.stringify(p.exportState()))
    const copy = new Puzzle(id).importState(saved)
    assert.deepEqual(copy.pieces, p.pieces)
    saved.moves.push("?")
    assert.throws(() => copy.importState(saved))
    assert.deepEqual(copy.pieces, p.pieces)
    assert.throws(() => copy.importState({ ...saved, version: 2 }))
  }
})
test("catalog alternatives share a setup, derived setups stay unverified", async () => {
  const report = await validateCatalog([
    { id: "test", setup: "R", algorithms: ["R'", "L"] },
    { id: "inferred", algorithms: [{ moves: "R" }, { moves: "U" }] },
    { id: "bad", setup: "Q", algorithm: "R" },
  ])
  assert.equal(report.passed, 1)
  assert.equal(report.derived, 1)
  assert.equal(report.requiresReview, 4)
  assert.equal(report.results[3].valid, false)
  assert.equal(report.results[4].errors[0].phase, "setup")
})
