const maxMoves = 10000
export class AlgorithmError extends SyntaxError {
  constructor(type, source, index, phase = "algorithm", details = {}) {
    const reason =
      type === "BLOCKED_SLICE"
        ? "Blocked slice"
        : type === "EXPANSION_LIMIT"
          ? "Algorithm too large"
          : type === "NO_INVERSE"
            ? "Move has no inverse"
            : "Invalid move"
    super(reason + " at character " + (source.position + 1))
    Object.assign(this, source, { type, index, phase }, details)
  }
  toJSON() {
    return { ...this, message: this.message }
  }
}

// Offsets are UTF-16 indices into the unmodified input, including repetitions.
export function compile(text, id, options, format) {
  if (typeof text !== "string") throw new TypeError("Expected algorithm text")
  if (options.skewb && !["sarah", "fcn", "rubik"].includes(options.skewb))
    throw new RangeError("Unknown Skewb convention")
  if (options.lowercase && !["wide", "inner"].includes(options.lowercase))
    throw new RangeError("Unknown lowercase convention")
  const input = text.replace(/[‘’′ʼ\`]/g, "'")
  const cube = /^\d/.test(id)
  const token = cube
    ? /(?:[1-7]-)?[1-7]?[RLUDFB]w?[23]?'?|[rludfbMESmesxyz][23]?'?/y
    : id === "sq1"
      ? /\(\s*[+-]?\d+\s*,\s*[+-]?\d+\s*\)|\//y
      : /[^\s()[\],:]+/y
  let pos = 0,
    work = 0,
    index = 0
  const at = (p) => ({ token: text[p] || "", position: p, end: p + 1 })
  function fail(src = at(pos), type = "INVALID_MOVE") {
    throw new AlgorithmError(type, src, index, options.phase)
  }
  const inverse = (seq) =>
    seq
      .slice()
      .reverse()
      .map((s) => {
        try {
          return { ...s, move: format(1, s.move, id) }
        } catch {
          fail(s, "NO_INVERSE")
        }
      })
  function sequence(depth) {
    if (depth > 32) fail(at(pos), "EXPANSION_LIMIT")
    const out = []
    while (pos < input.length) {
      if (/\s/.test(input[pos])) {
        pos++
        continue
      }
      if (")],:".includes(input[pos])) break
      const start = pos,
        prior = index
      let part
      token.lastIndex = pos
      const m = token.exec(input)
      if (m) {
        pos = token.lastIndex
        const source = {
          token: text.slice(start, pos),
          position: start,
          end: pos,
        }
        let raw = m[0]
        if (cube) {
          if (options.lowercase === "inner" && /^[rludfb]/.test(raw))
            raw = "2" + raw.toUpperCase()
          raw = raw
            .replace(/^[mes]/, (c) => c.toUpperCase())
            .replace(/3('?)$/, (_, p) => (p ? "" : "'"))
        }
        if (id === "skewb" && options.skewb === "rubik") {
          // In mixed-case grip notation uppercase corners belong to the upper layer.
          raw = raw.replace(
            /^([FRLB])(?=[23]?'?$)/,
            (c) => ({ F: "UFR", R: "URB", L: "ULF", B: "U" })[c],
          )
        }
        if (id === "skewb" && /^[SH]'?$/.test(raw)) {
          const right = options.skewb === "fcn" ? "R" : "F"
          // Use explicit lower corners so expanded triggers can be replayed.
          const sledge = (raw[0] === "S") !== raw.endsWith("'")
          raw = sledge
            ? right + "' L " + right + " L'"
            : "L " + right + "' L' " + right
          if (options.skewb === "rubik") raw = raw.toLowerCase()
        }
        try {
          part = format(0, raw, id)
            .split(" ")
            .map((move) => ({ ...source, move }))
        } catch {
          fail(source)
        }
      } else if ("([".includes(input[pos])) {
        const bracket = input[pos++] === "["
        part = sequence(depth + 1)
        if (!part.length) fail(at(start))
        if (bracket) {
          const sep = input[pos++]
          if (sep !== "," && sep !== ":") fail(at(start))
          const right = sequence(depth + 1)
          if (!right.length) fail(at(start))
          part = part.concat(
            right,
            inverse(part),
            sep === "," ? inverse(right) : [],
          )
        }
        if (input[pos++] !== (bracket ? "]" : ")")) fail(at(start))
        const count = input.slice(pos).match(/^\d+/)?.[0] ?? ""
        pos += count.length
        const times = count ? Number(count) : 1
        if (!times || times * part.length > maxMoves)
          fail(at(start), "EXPANSION_LIMIT")
        if (input[pos] === "'") {
          pos++
          part = inverse(part)
        }
        if (times > 1) part = Array(times).fill(part).flat()
      } else fail()
      work += part.length
      if (out.length + part.length > maxMoves || work > maxMoves * 32)
        fail(at(start), "EXPANSION_LIMIT")
      out.push(...part)
      index = prior + part.length
    }
    return out
  }
  const steps = sequence(0)
  if (pos !== input.length) fail()
  return steps
}
