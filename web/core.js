import { compile, AlgorithmError } from "./notation.js"
import { inspect, affected, goalReached, pieceName } from "./state.js"
export { AlgorithmError }
export { validateCase, validateCatalog } from "./validation.js"
const url = new URL("./turnkit.wasm", import.meta.url)
const bytes =
  url.protocol === "file:"
    ? await (await import(/* @vite-ignore */ "node:fs/promises")).readFile(url)
    : await (await fetch(url)).arrayBuffer()
const module = await WebAssembly.compile(bytes)
const decoder = new TextDecoder()

// WASM IDs 2–7 are cube dimensions. Side events use 8–12 in src/web.rs.
export const puzzles = Object.freeze([
  "222",
  "333",
  "444",
  "555",
  "666",
  "777",
  "pyram",
  "skewb",
  "minx",
  "sq1",
  "clock",
])
export function puzzleId(id = "333") {
  const alias = {
    "333oh": "333",
    "333fm": "333",
    "333bf": "333",
    "333mbf": "333",
    "444bf": "444",
    "555bf": "555",
  }
  return Object.hasOwn(alias, id) ? alias[id] : id
}
function engine(id) {
  const code = puzzles.indexOf(id) + 2
  if (code < 2) throw new RangeError("Unsupported puzzle: " + id)
  const w = new WebAssembly.Instance(module).exports
  w.init(code)
  return w
}
function run(wasm, op, input = "", progress = 1) {
  for (const c of input) wasm.push(c.codePointAt(0))
  const result = wasm.run(op, progress)
  if (result < 0) {
    throw Object.assign(
      new SyntaxError("Invalid move at character " + -result),
      { index: -result - 1 },
    )
  }
  return result
}
const parsers = new Map()
function format(op, input, id = "333") {
  if (!parsers.has(id)) parsers.set(id, engine(id))
  const w = parsers.get(id)
  const length = run(w, op, input)
  return decoder.decode(new Uint8Array(w.memory.buffer, w.output(), length))
}
export class Algorithm {
  constructor(text, id = "333", options = {}) {
    this.text = text
    this.id = puzzleId(id)
    if (!puzzles.includes(this.id))
      throw new RangeError("Unsupported puzzle: " + id)
    this.steps = compile(text, this.id, options, format)
  }
  get moves() {
    return this.steps.map((s) => s.move)
  }
  get length() {
    return this.steps.length
  }
  expand() {
    return this.moves.join(" ")
  }
  inverse() {
    try {
      return format(1, this.expand(), this.id)
    } catch (error) {
      const index = this.steps.findIndex((s) =>
        /^(UL|UR|DL|DR|ALL|U|R|D|L)$/.test(s.move),
      )
      if (index < 0) throw error
      throw new AlgorithmError("NO_INVERSE", this.steps[index], index)
    }
  }
}
export function parseAlgorithm(text, id, options) {
  try {
    const a = new Algorithm(text, id, options)
    return { valid: true, moves: a.moves, steps: a.steps, errors: [] }
  } catch (error) {
    if (!(error instanceof AlgorithmError)) throw error
    return { valid: false, moves: [], steps: [], errors: [error.toJSON()] }
  }
}
export const parse = (alg, id, options) => new Algorithm(alg, id, options).moves
export const invert = (alg, id, options) =>
  new Algorithm(alg, id, options).inverse()

export class Puzzle {
  #engine
  #history = []
  constructor(id = "333") {
    id = puzzleId(id)
    this.#engine = engine(id)
    Object.defineProperty(this, "id", { value: id })
    Object.defineProperty(this, "size", { value: Number(id[0]) || 0 })
  }
  apply(alg, options = {}) {
    const parsed = new Algorithm(alg, this.id, options)
    try {
      run(this.#engine, 2, parsed.expand())
    } catch (e) {
      if (this.id !== "sq1" || !(e instanceof SyntaxError)) throw e
      const valid = parsed.moves.slice(0, e.index)
      const frame = new Puzzle(this.id)
        .importState(this.exportState())
        .apply(valid.join(" ")).pieces
      // Each cap edge gives a legal seam measured in 30-degree units from the cut.
      const seams = { top: new Set(), bottom: new Set() }
      for (let i = 0; i < frame.length; i += 5 + 3 * frame[i + 1]) {
        if (frame[i] !== 2 && frame[i] !== 3) continue
        const side = frame[i + 6] < 0 ? seams.top : seams.bottom
        for (const j of [i + 8, i + 2 + 3 * frame[i + 1]]) {
          const a = Math.atan2(frame[j], -frame[j + 2])
          side.add((Math.round((a * 6) / Math.PI - 0.5) + 12) % 12)
        }
      }
      const alignment = Object.fromEntries(
        Object.entries(seams).map(([k, v]) => [
          k,
          [...v].sort((a, b) => a - b),
        ]),
      )
      throw new AlgorithmError(
        "BLOCKED_SLICE",
        parsed.steps[e.index],
        e.index,
        options.phase,
        { alignment },
      )
    }
    this.#history.push(...parsed.moves)
    return this
  }
  reset() {
    run(this.#engine, 3)
    this.#history = []
    return this
  }
  exportState() {
    return { version: 1, puzzle: this.id, moves: this.#history.slice() }
  }
  importState(state) {
    if (
      state?.version !== 1 ||
      state.puzzle !== this.id ||
      !Array.isArray(state.moves) ||
      !state.moves.every(
        (m) => typeof m === "string" && m.length <= 32 && !/\s/.test(m),
      )
    )
      throw new TypeError("Invalid Turnkit state")
    const next = new Puzzle(this.id)
    for (let i = 0; i < state.moves.length; i += 1000) {
      const batch = state.moves.slice(i, i + 1000)
      const text = batch.join(" ")
      if (format(0, text, this.id) !== text || batch.includes(""))
        throw new TypeError("Invalid state moves")
      run(next.#engine, 2, text)
    }
    this.#engine = next.#engine
    this.#history = state.moves.slice()
    return this
  }
  getState() {
    return { puzzle: this.id, solved: this.solved, pieces: inspect(this) }
  }
  getPiece(name) {
    return inspect(this).find((p) => p.id === name || p.id === pieceName(name))
  }
  getCorners() {
    return inspect(this).filter((p) => p.name?.length === 3)
  }
  getEdges() {
    return inspect(this).filter((p) => p.name?.length === 2)
  }
  getCenters() {
    return inspect(this).filter((p) => p.name?.length === 1)
  }
  getAffectedPieces(before = new Puzzle(this.id).getState()) {
    if (before.puzzle !== this.id) throw new TypeError("Puzzle mismatch")
    return affected(before.pieces, inspect(this))
  }
  isCrossSolved() {
    return goalReached(this, "cross")
  }
  isF2LSolved() {
    return goalReached(this, "f2l")
  }
  isOLLSolved() {
    return goalReached(this, "oll")
  }
  get solved() {
    return Boolean(this.#engine.solved())
  }
  get pieces() {
    const w = this.#engine
    if (!this.size) return this.preview()
    return new Int8Array(
      w.memory.buffer,
      w.pieces(),
      this.size ** 3 * 12,
    ).slice()
  }
  preview(move = "", progress = 1) {
    if (this.size) throw new RangeError("Use turnInfo for cube moves")
    const w = this.#engine
    const n = run(w, 5, move, progress)
    return new Float32Array(w.memory.buffer, w.frame(), n).slice()
  }
  turnInfo(move) {
    if (!this.size) throw new RangeError("Use preview for side events")
    const w = this.#engine
    const code = run(w, 4, move)
    const selection = new Uint8Array(
      w.memory.buffer,
      w.selection(),
      this.size ** 3,
    ).slice()
    const mask =
      this.size <= 3
        ? selection.reduce((bits, value, i) => bits | (value << i), 0)
        : undefined
    return {
      axis: "XYZ"[Math.floor(code / 5)],
      count: (code % 5) - 2,
      selection,
      mask,
    }
  }
}
export class Cube extends Puzzle {
  constructor(id = "333") {
    super(id)
    if (!this.size) throw new RangeError("Expected a cube event")
  }
}
