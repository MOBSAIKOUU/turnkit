import test from "node:test"
import { camera, dragView } from "../web/render/camera.js"
import { layerLayout } from "../web/render/cube.js"
import assert from "node:assert/strict"
import { Cube, Puzzle, parse, invert } from "../web/core.js"

test("WASM normalizes notation and rejects invalid input atomically", () => {
  assert.deepEqual(parse("rU′ F2'"), ["Rw", "U'", "F2'"])
  const c = new Cube()
  assert.throws(() => c.apply("R U ?"), /character 5/)
  assert.throws(() => c.turnInfo("R ?"), SyntaxError)
  assert.ok(c.solved)
  assert.throws(() => new Cube("888"), RangeError)
})

test("WASM exposes consistent turn geometry and inverse", () => {
  const c = new Cube(),
    other = new Cube()
  const alg = "R U R' U R U2 R' M E S f Lw2 x y z"
  c.apply(invert(alg))
  assert.ok(!c.solved && other.solved)
  c.apply(alg)
  assert.deepEqual(c.pieces, other.pieces)
  for (const [m, n, count] of [
    ["R", 9, 1],
    ["r", 18, 1],
    ["x", 27, 1],
    ["U2", 9, -2],
    ["F2", 9, 2],
    ["R'", 9, -1],
  ]) {
    const info = c.turnInfo(m)
    assert.equal(info.count, count)
    assert.equal(info.mask.toString(2).split("1").length - 1, n)
  }
  c.apply("R")
  assert.deepEqual([...c.pieces.slice(240, 243)], [1, -1, -1])
  assert.ok(c.reset().solved)
})
test("large turns animate every selected layer", () => {
  for (let n = 2; n <= 7; n++) {
    const c = new Cube(String(n).repeat(3))
    const m = n > 3 ? "Rw" : "R"
    assert.equal(
      c.turnInfo(m).selection.filter(Boolean).length,
      n * n * (n > 3 ? 2 : 1),
    )
    assert.equal(c.apply(m).solved, false)
    assert.ok(c.apply(m + "'").solved)
  }
  assert.equal(
    new Cube("777").turnInfo("3Rw").selection.filter(Boolean).length,
    147,
  )
})
test("side event inverses and blocked slices", () => {
  for (const [id, alg] of Object.entries({
    pyram: "R U l",
    minx: "R++ D-- U",
    skewb: "R B L",
    sq1: "(1,0) /",
    clock: "UR3+ y2 ALL2-",
  })) {
    const p = new Puzzle(id)
    assert.ok(!p.apply(alg).solved)
    assert.ok(p.apply(invert(alg, id)).solved)
  }
  assert.throws(() => new Puzzle("sq1").apply("(-1,0) /"), /Blocked/)
})
test("outer layers fit the same cube envelope and meet without gaps", () => {
  for (let n = 2; n <= 7; n++) {
    const { center, scale, extent } = layerLayout(n)
    const step = n % 2 ? 1 : 2
    let end = -50 * n
    for (let i = -extent; i <= extent; i += step) {
      assert.ok(Math.abs(center(i) - 50 * scale(i) - end) < 1e-6)
      assert.equal(scale(i), scale(-i))
      end = center(i) + 50 * scale(i)
    }
    assert.ok(Math.abs(end - 50 * n) < 1e-6)
    if (n >= 4) assert.ok(scale(extent) > scale(extent - step))
  }
})
test("screen-relative dragging stays consistent upside down and at the poles", () => {
  for (const pitch of [-180, -90, 0, 90, 180]) {
    const view = camera(-34, pitch)
    const right = dragView(view, 90, 0, 180)
    const down = dragView(view, 0, 90, 180)
    for (let i = 0; i < 3; i++) {
      assert.ok(Math.abs(right[i][0] - view[i][2]) < 1e-10)
      assert.ok(Math.abs(down[i][1] - view[i][2]) < 1e-10)
    }
  }
})
