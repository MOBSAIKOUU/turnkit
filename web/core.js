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
    throw new SyntaxError("Invalid move at character " + -result)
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
export const parse = (alg, id) => format(0, alg, id).split(" ").filter(Boolean)
export const invert = (alg, id) => format(1, alg, id)
export class Puzzle {
  #engine
  constructor(id = "333") {
    this.#engine = engine(id)
    Object.defineProperty(this, "id", { value: id })
    Object.defineProperty(this, "size", { value: Number(id[0]) || 0 })
  }
  apply(alg) {
    try {
      run(this.#engine, 2, alg)
    } catch (e) {
      if (this.id === "sq1") {
        parse(alg, this.id)
        throw new SyntaxError("Blocked slice. Align both layers before /")
      }
      throw e
    }
    return this
  }
  reset() {
    run(this.#engine, 3)
    return this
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
