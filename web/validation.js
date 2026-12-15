import { Puzzle, AlgorithmError, invert } from "./core.js"
import { goalReached, affected } from "./state.js"

export function validateCase(options) {
  const {
    puzzle = "333",
    setup,
    algorithm,
    goal = "solved",
    allowAUF = goal === "pll",
    rotations = [],
    includeStates = true,
  } = options
  const derived = setup == null || setup === "inverse"
  const result = {
    valid: false,
    notationValid: true,
    legal: null,
    goalReached: false,
    derived,
    requiredAUF: null,
    rotation: null,
    errors: [],
    affectedPieces: [],
  }
  let phase = derived ? "algorithm" : "setup"
  try {
    const p = new Puzzle(puzzle)
    const initial = derived ? invert(algorithm, puzzle, options) : setup
    phase = "setup"
    p.apply(initial, {
      ...(derived ? {} : (options.setupNotation ?? options)),
      phase,
    })
    const start = p.getState()
    if (includeStates) result.start = start
    phase = "algorithm"
    p.apply(algorithm, { ...options, phase })
    result.legal = true
    const end = p.getState()
    result.solved = end.solved
    if (includeStates) result.final = end
    result.affectedPieces = affected(start.pieces, end.pieces)
    const turns = allowAUF && p.size ? ["", "U", "U2", "U'"] : [""]
    for (const rotation of ["", ...rotations]) {
      if (
        rotation &&
        (!p.size || !/^[xyz][2']?(?: [xyz][2']?)*$/.test(rotation))
      )
        throw new RangeError("Expected cube rotations")
      for (const auf of turns) {
        const candidate =
          rotation || auf
            ? new Puzzle(puzzle)
                .importState(p.exportState())
                .apply(rotation + " " + auf)
            : p
        const matched =
          candidate.size && (goal === "solved" || goal === "pll")
            ? candidate.solved &&
              candidate.getState().pieces.every((piece) => piece.solved)
            : goalReached(candidate, goal)
        if (matched)
          return {
            ...result,
            valid: true,
            goalReached: true,
            requiredAUF: auf || null,
            rotation: rotation || null,
          }
      }
    }
    result.errors.push({ type: "GOAL_MISMATCH", phase })
  } catch (error) {
    if (!(
      error instanceof SyntaxError ||
      error instanceof RangeError ||
      error instanceof TypeError
    ))
      throw error
    if (error instanceof AlgorithmError) {
      result.errors.push({ ...error.toJSON(), phase })
      if (error.type === "BLOCKED_SLICE") result.legal = false
      else if (error.type === "NO_INVERSE") result.legal = null
      else result.notationValid = false
    } else
      result.errors.push({
        type: error.message.startsWith("Unsupported puzzle:")
          ? "UNSUPPORTED_PUZZLE"
          : "INVALID_INPUT",
        message: error.message,
        phase,
      })
  }
  return result
}

// Keep catalog reports compact. Alternatives are always tested against one setup.
export async function validateCatalog(cases, defaults = {}) {
  if (defaults.worker) {
    const worker = new Worker(new URL("./catalog-worker.js", import.meta.url), {
      type: "module",
    })
    try {
      return await new Promise((resolve, reject) => {
        worker.onmessage = ({ data }) =>
          data.error ? reject(new Error(data.error)) : resolve(data.report)
        worker.onerror = (event) => reject(new Error(event.message))
        worker.postMessage({ cases, defaults: { ...defaults, worker: false } })
      })
    } finally {
      worker.terminate()
    }
  }
  const results = [],
    counts = {}
  let passed = 0,
    derived = 0
  for (const row of cases) {
    const algorithms = row.algorithms?.length ? row.algorithms : [row.algorithm]
    const opts = { ...defaults, ...row }
    const getText = (a) => (typeof a === "string" ? a : a?.moves)
    const generated = opts.setup == null || opts.setup === "inverse"
    let setup = opts.setup,
      failure
    if (generated) {
      try {
        setup = invert(getText(algorithms[0]), opts.puzzle, opts)
        opts.setupNotation = {}
      } catch {
        failure = validateCase({ ...opts, algorithm: getText(algorithms[0]) })
      }
    }
    for (const [alternative, a] of algorithms.entries()) {
      const result =
        failure ??
        validateCase({
          includeStates: false,
          ...opts,
          setup,
          algorithm: getText(a),
        })
      const reason =
        result.errors[0]?.type ?? (generated ? "DERIVED_SETUP" : "PASSED")
      counts[reason] = (counts[reason] ?? 0) + 1
      if (result.valid) generated ? derived++ : passed++
      results.push({ ...result, id: row.id, alternative, derived: generated })
      if (results.length % 100 === 0)
        await new Promise((resolve) => setTimeout(resolve, 0))
    }
  }
  return {
    total: results.length,
    passed,
    derived,
    requiresReview: results.length - passed,
    counts,
    results,
  }
}
