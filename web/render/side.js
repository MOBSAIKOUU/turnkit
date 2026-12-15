import { drawClock } from "./clock.js"

const colors = [
  "#fc3445",
  "#ff8516",
  "#ffe923",
  "#fcfcff",
  "#1576ff",
  "#0ad47e",
  "#ed79ba",
  "#8154c9",
  "#80def7",
  "#9299a9",
  "#a4ec46",
  "#ffe9b9",
]
const palettes = {
  minx: [
    "#fc3445",
    "#fc8abb",
    "#7f52e5",
    "#ffe923",
    "#fcfcff",
    "#1576ff",
    "#ff8516",
    "#353537",
    "#04c8f5",
    "#9299a9",
    "#75ed04",
    "#00b576",
  ],
}

// Compact panel stream: palette index, vertex count, normal, xyz triples.
export function project(data, [a, b, c], original) {
  function view(i) {
    const x = data[i],
      y = data[i + 1],
      z = data[i + 2]
    return [
      x * a[0] + y * b[0] + z * c[0],
      x * a[1] + y * b[1] + z * c[1],
      x * a[2] + y * b[2] + z * c[2],
    ]
  }
  const panels = []
  let slot = -1
  for (let i = 0; i < data.length;) {
    slot++
    const index = data[i++],
      count = data[i++],
      normal = view(i)
    i += 3
    if (original || normal[2] > 0.0001) {
      const points = Array.from({ length: count }, (_, k) => view(i + 3 * k))
      const depth = points.reduce((sum, v) => sum + v[2], 0) / count
      const moving =
        original &&
        original
          .subarray(i, i + count * 3)
          .some((v, j) => Math.abs(data[i + j] - v) > 0.00001)
      panels.push({ points, depth, normal, index, moving, slot })
    }
    i += count * 3
  }
  return panels.sort((a, b) => a.depth - b.depth)
}
// Close the exposed cuts behind the colored panels of each turning section.
function interior(ctx, panels, convex) {
  const vertices = panels.flatMap((p) => p.points)
  if (!vertices.length) return
  ctx.fillStyle = convex ? "#262735" : "#41404a"
  if (convex) {
    // One silhouette per rigid section instead of overlapping triangles
    // for every edge on both the front and back of the puzzle.
    vertices.sort((a, b) => a[0] - b[0] || a[1] - b[1])
    const half = () => {
      const hull = []
      for (const point of vertices) {
        while (hull.length >= 2) {
          const a = hull[hull.length - 2],
            b = hull[hull.length - 1]
          if (
            (b[0] - a[0]) * (point[1] - a[1]) >
            (b[1] - a[1]) * (point[0] - a[0])
          )
            break
          hull.pop()
        }
        hull.push(point)
      }
      hull.pop()
      return hull
    }
    const lower = half()
    vertices.reverse()
    polygon(ctx, lower.concat(half()))
    ctx.fill()
    return
  }
  const center = [0, 1].map(
    (i) => vertices.reduce((s, v) => s + v[i], 0) / vertices.length,
  )
  // Square-1 can be concave. Keep the fan, but fill it as a single
  // consistently wound path so overlapping triangles cannot cancel.
  ctx.beginPath()
  for (const { points } of panels) {
    for (let i = 0; i < points.length; i++) {
      let a = points[i],
        b = points[(i + 1) % points.length]
      if (
        (a[0] - center[0]) * (b[1] - center[1]) <
        (a[1] - center[1]) * (b[0] - center[0])
      )
        [a, b] = [b, a]
      ctx.moveTo(...center)
      ctx.lineTo(a[0], a[1])
      ctx.lineTo(b[0], b[1])
      ctx.closePath()
    }
  }
  ctx.fill()
}
function polygon(ctx, points) {
  ctx.beginPath()
  for (const [x, y] of points) ctx.lineTo(x, y)
  ctx.closePath()
}
function between(a, b, t) {
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
}
// Quadratic corners use fractions of the projected edges, so they follow each face.
function cap(ctx, points, id, slot) {
  const n = points.length
  // Each Square-1 quadrant has a corner cap, two walls, an edge cap
  // and one wall. The final six panels form the two belt pieces.
  const wedge = id === "sq1" && slot < 40 && [0, 3].includes(slot % 5)
  const radius = (i) => {
    if (id === "sq1") {
      if (slot >= 40) return 0.035
      if (wedge) return i === 0 ? 0.17 : 0.055
      if (i < 2) return 0.045
      const outside = (slot % 5 === 1 && i === 2) || (slot % 5 === 2 && i === 3)
      return outside ? 0.045 : 0.26
    }
    if (id === "pyram") return slot % 3 !== 0 && i === 2 ? 0.215 : 0.075
    if (id === "skewb") return n === 4 ? 0.18 : i === 0 ? 0.07 : 0.24
    if (id === "minx") {
      if (n === 5) return 0.5
      if ((slot % 11) % 2 === 1) return i >= 2 ? 0.32 : 0.06
      return i === 2 ? 0.16 : 0.05
    }
    return 0.035
  }
  ctx.beginPath()
  points.forEach((p, i) => {
    const prev = points[(i + n - 1) % n],
      next = points[(i + 1) % n],
      r = radius(i)
    ctx.lineTo(...between(p, prev, r))
    if (wedge && i === 0) {
      ctx.lineTo(...between(p, next, r))
      return
    }
    ctx.quadraticCurveTo(p[0], p[1], ...between(p, next, r))
  })
  ctx.closePath()
}
export function panelColor(id, index, slot, highlight) {
  const selected = highlight?.pieces?.includes("panel" + slot)
  if (selected && highlight.hide) return null
  return selected && highlight.color
    ? highlight.color
    : !selected && highlight?.dimOthers
      ? "#727989"
      : (palettes[id] ?? colors)[index]
}
export function drawSide(
  canvas,
  puzzle,
  basis,
  move = "",
  progress = 0,
  highlight,
) {
  const ctx = canvas.getContext("2d")
  ctx.resetTransform()
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(canvas.width / 2, canvas.width / 2)
  if (puzzle.id === "clock") {
    drawClock(ctx, puzzle, move, progress, basis, highlight)
    return
  }
  const data = puzzle.preview(move, progress)
  const panels = project(data, basis, move ? puzzle.pieces : null)
  if (puzzle.id === "pyram") {
    // Keep the camera stable during a turn even if a tip swings out.
    const bounds = move ? project(puzzle.pieces, basis) : panels
    const ys = bounds.flatMap((p) => p.points.map((v) => v[1]))
    ctx.translate(
      0,
      Math.max(
        -0.16,
        Math.min(0.16, -(Math.min(...ys) + Math.max(...ys)) * 0.45),
      ),
    )
    ctx.scale(0.95, 0.95)
  }
  ctx.lineJoin = "round"
  const convex = puzzle.id !== "sq1"
  if (move) {
    interior(
      ctx,
      panels.filter((p) => p.moving),
      convex,
    )
    interior(
      ctx,
      panels.filter((p) => !p.moving),
      convex,
    )
  } else interior(ctx, panels, convex)
  for (const { points, index, normal, slot } of panels) {
    if (normal[2] <= 0.0001) continue
    cap(ctx, points, puzzle.id, slot)
    const color = panelColor(puzzle.id, index, slot, highlight)
    if (!color) continue
    ctx.fillStyle = color
    ctx.fill()
    const shade = Math.max(0, 0.08 + 0.09 * normal[1] + 0.06 * normal[0])
    ctx.fillStyle =
      "rgba(8,14,38," +
      (puzzle.id === "sq1" && index === 5 ? shade * 0.24 : shade) +
      ")"
    ctx.fill()
    ctx.strokeStyle = puzzle.id === "sq1" ? "#ffffff21" : "#ffffff30"
    ctx.lineWidth = 0.017
    ctx.stroke()
    ctx.strokeStyle = "#212336"
    ctx.lineWidth = 0.008
    ctx.stroke()
  }
}
