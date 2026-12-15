export const faces = "RLDUFB"
const order = "UDFBRL"
function label(x, y, z, limit) {
  return (
    (y === -limit ? "U" : y === limit ? "D" : "") +
    (z === limit ? "F" : z === -limit ? "B" : "") +
    (x === limit ? "R" : x === -limit ? "L" : "")
  )
}
export function pieceName(name) {
  return name
    .split("")
    .sort((a, b) => order.indexOf(a) - order.indexOf(b))
    .join("")
}

export function inspect(puzzle) {
  const data = puzzle.pieces,
    n = puzzle.size
  if (!n) {
    if (puzzle.id === "clock")
      return Array.from(data, (value, i) => ({
        id: i === 0 ? "back" : i === 1 ? "pins" : "dial" + (i - 2),
        value,
      }))
    const panels = []
    for (let i = 0; i < data.length;) {
      const end = i + 5 + 3 * data[i + 1]
      panels.push({
        id: "panel" + panels.length,
        color: data[i],
        geometry: Array.from(data.subarray(i + 2, end), (v) =>
          Math.round(v * 10000),
        ),
      })
      i = end
    }
    return panels
  }
  const pieces = [],
    limit = n - 1,
    step = n % 2 ? 2 : 1
  for (let i = 0; i < n ** 3; i++) {
    const home = [1, n, n * n].map((d) => 2 * (Math.floor(i / d) % n) - limit)
    const name = label(...home, limit)
    if (!name) continue
    const position = Array.from(
      data.subarray(i * 12, i * 12 + 3),
      (v) => v * step,
    )
    const stickers = {}
    home.forEach((v, axis) => {
      if (Math.abs(v) !== limit) return
      const k = i * 12 + 3 + axis * 3
      const current = data[k] ? 0 : data[k + 1] ? 1 : 2
      stickers[faces[axis * 2 + Number(v < 0)]] =
        faces[current * 2 + Number(position[current] < 0)]
    })
    pieces.push({
      id: n > 3 && name.length < 3 ? name + "@" + i : name,
      name,
      index: i,
      slot: label(...position, limit),
      position,
      stickers,
      solved: Object.entries(stickers).every(([a, b]) => a === b),
    })
  }
  return pieces
}

export function affected(before, after) {
  return after
    .filter((p, i) => JSON.stringify(p) !== JSON.stringify(before[i]))
    .map((p) => p.id)
}

export function goalReached(puzzle, goal) {
  if (
    goal &&
    typeof goal === "object" &&
    Array.isArray(goal.corners) &&
    goal.corners.length
  ) {
    return goal.corners.every((id) => {
      const p = puzzle.getPiece(id)
      return p?.name?.length === 3 && p.solved
    })
  }
  if (typeof goal === "function") return Boolean(goal(puzzle))
  if (goal === "solved" || goal === "pll") return puzzle.solved
  if (!puzzle.size) throw new RangeError("Expected a cube goal")
  const pieces = inspect(puzzle)
  const lower = (p) => p.position[1] !== 1 - puzzle.size
  switch (goal) {
    case "cross":
      return (
        puzzle.size >= 3 &&
        pieces.every(
          (p) => p.name.length !== 2 || !p.name.includes("D") || p.solved,
        )
      )
    case "f2l":
      return pieces.every((p) => !lower(p) || p.solved)
    case "oll":
      return pieces.every((p) => (lower(p) ? p.solved : p.stickers.U === "U"))
    case "corners":
      return pieces.every((p) => p.name.length !== 3 || p.solved)
    default:
      throw new RangeError("Unknown goal: " + goal)
  }
}
