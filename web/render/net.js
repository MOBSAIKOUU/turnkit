import { camera } from "./camera.js"
import { project, panelColor, drawSide } from "./side.js"

const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0)
const unit = (v) => v.map((x) => x / Math.sqrt(dot(v, v)))
const cross = ([x, y, z], [a, b, c]) => [
  y * c - z * b,
  z * a - x * c,
  x * b - y * a,
]
const add = (a, b, k = 1) => a.map((v, i) => v + k * b[i])
const identity = camera(0, 0)

// Flatten a face and its neighbours around shared edges. A dodecahedron
// has two disjoint six-face rosettes centred on its opposite poles.
function flatten(id, normal) {
  if (id === "skewb") {
    const [x, y, z] = normal
    if (Math.abs(y) > 0.9) return ([x, _, z]) => [x, 1.2 * y - y * z]
    if (Math.abs(x) > 0.9) return ([_, y, z]) => [1.2 * x - x * z, y]
    return ([x, y]) => (z > 0 ? [x, y] : [2.4 - x, y])
  }
  const minx = id === "minx"
  const pole = minx
    ? [0, Math.sign(normal[1]), 0]
    : unit([0, -1 / 3, Math.sqrt(8) / 3])
  const down = minx ? [0, 0, -pole[1]] : cross(pole, [1, 0, 0])
  const u = [1, 0, 0]
  const offset = minx ? 1.85 * pole[1] : 0
  const cos = dot(normal, pole)
  if (cos > 0.999) return (p) => [offset + dot(p, u), dot(p, down)]
  const radial = unit(add(normal, pole, -cos))
  const tangent = unit(cross(pole, radial))
  const out = cross(tangent, normal)
  return (p) => {
    const edge = dot(p, normal) * Math.sqrt((1 - cos) / (1 + cos))
    const flat = add(
      radial.map((v) => v * (2 * edge + dot(p, out))),
      tangent,
      dot(p, tangent),
    )
    return [offset + dot(flat, u), dot(flat, down)]
  }
}

export function sideNet(canvas, puzzle, highlight) {
  const ctx = canvas.getContext("2d"),
    w = canvas.width
  ctx.resetTransform()
  ctx.clearRect(0, 0, w, w)
  if (puzzle.id === "clock" || puzzle.id === "sq1") {
    // Shape-shifted Square-1 has no fixed planar net. Show opposing views.
    const clock = puzzle.id === "clock"
    const tile = document.createElement("canvas")
    tile.width = tile.height = Math.ceil(w / 2)
    const views = clock
      ? [
          [0, 0],
          [180, 0],
        ]
      : [
          [0, -90],
          [0, 90],
          [-45, 0],
          [135, 0],
        ]
    views.forEach(([yaw, pitch], i) => {
      drawSide(tile, puzzle, camera(yaw, pitch), "", 0, highlight)
      ctx.drawImage(
        tile,
        ((i % 2) * w) / 2,
        clock ? w / 4 : (Math.floor(i / 2) * w) / 2,
        w / 2,
        w / 2,
      )
    })
    return
  }
  const frame = puzzle.pieces
  const panels = project(frame, identity, frame)
  const shapes = panels.map(({ points, normal, index, slot }) => ({
    points: points.map(flatten(puzzle.id, normal)),
    color: panelColor(puzzle.id, index, slot, highlight),
  }))
  const bounds = [0, 1].map((k) => {
    const values = shapes.flatMap((s) => s.points.map((p) => p[k]))
    return [Math.min(...values), Math.max(...values)]
  })
  const scale = (w * 0.96) / Math.max(...bounds.map(([a, b]) => b - a))
  ctx.translate(w / 2, w / 2)
  ctx.scale(scale, scale)
  ctx.translate(...bounds.map(([a, b]) => -(a + b) / 2))
  ctx.lineWidth = 1.5 / scale
  ctx.strokeStyle = "#171c28"
  for (const shape of shapes) {
    if (!shape.color) continue
    ctx.beginPath()
    for (const [x, y] of shape.points) ctx.lineTo(x, y)
    ctx.closePath()
    ctx.fillStyle = shape.color
    ctx.fill()
    ctx.stroke()
  }
}
