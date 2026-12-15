// Colors indexed by axis and sign (+X, -X, +Y, -Y, +Z, -Z).
const standard = [
  "#fa2541",
  "#ff7414",
  "#fcfdff",
  "#fff324",
  "#0876f7",
  "#00d577",
]
const whiteTop = [
  "#ff780d",
  "#fa3037",
  "#ffed05",
  "#fbfcff",
  "#215efb",
  "#00bb62",
]
const pocket = [
  "#f82b31",
  "#ff8900",
  "#00c662",
  "#0065dc",
  "#fcfcff",
  "#ffeb17",
]

// Outer-to-inner width ratios estimated from the face rows in the references.
// Keep the overall side length unchanged for the player's camera and rotation pivot.
export function layerLayout(size) {
  const ratio = { 4: 1.08, 5: 1.21, 6: 1.31, 7: 1.48 }[size] ?? 1
  const inner = size / (size - 2 + 2 * ratio)
  const outer = inner * ratio
  const extent = size % 2 ? (size - 1) / 2 : size - 1
  const scale = (coordinate) =>
    Math.abs(coordinate) === extent ? outer : inner
  const center = (coordinate) =>
    Math.abs(coordinate) === extent
      ? Math.sign(coordinate) * 50 * (size - outer)
      : coordinate * inner * (size % 2 ? 100 : 50)
  return { scale, center, extent }
}

function rounding(size, u, v) {
  if (size === 3 && u === 0 && v === 0) return [50]
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ].map(([a, b]) => {
    const rim = u * a === 1 || v * b === 1
    const corner = Math.abs(u) === 1 && Math.abs(v) === 1
    if (size === 3) return !rim && !corner ? 25 : 0
    if (size === 2) return rim ? 5 : 27
    if (rim) return 5
    if (corner) return 12
    if (Math.abs(u) === 1 || Math.abs(v) === 1) return size <= 5 ? 29 : 20
    return size <= 5 ? 22 : 17
  })
}

// The six textures use increasing world axes (Y/Z, Z/X, X/Y).
// A sticker's shape depends on its slot, even after a color change.
export function createCube(size) {
  const layout = layerLayout(size)
  const palette =
    size === 2 ? pocket : size === 4 || size === 5 ? whiteTop : standard
  const textures = Array.from({ length: 6 }, () =>
    document.createElement("canvas"),
  )
  const colors = new Uint8Array(6 * size * size)
  const edges = [0]
  for (let i = 0; i < size; i++) {
    const coord = ((2 * i) / (size - 1) - 1) * layout.extent
    edges.push(edges[i] + layout.scale(Math.round(coord)) / size)
  }
  edges[size] = 1
  return { size, layout, palette, textures, edges, colors }
}

function paintSlot(model, face, x, y, color) {
  const { textures, size, edges } = model
  const texture = textures[face]
  const ctx = texture.getContext("2d")
  const px = (i) => Math.round(edges[i] * texture.width)
  const w = px(x + 1) - px(x),
    h = px(y + 1) - px(y)
  const gap = size === 3 ? 2.7 : size === 2 ? 0.8 : 1.1
  const radii = rounding(
    size,
    (2 * x) / (size - 1) - 1,
    (2 * y) / (size - 1) - 1,
  )
  ctx.setTransform(w / 100, 0, 0, h / 100, px(x), px(y))
  ctx.fillStyle = size === 3 ? "#131316" : "#737a86"
  ctx.fillRect(0, 0, 100, 100)
  ctx.beginPath()
  ctx.roundRect(gap, gap, 100 - 2 * gap, 100 - 2 * gap, radii)
  ctx.fillStyle = color
  ctx.fill()
  const gloss = ctx.createLinearGradient(0, 0, 0, 100)
  gloss.addColorStop(0, "#ffffff89")
  gloss.addColorStop(0.055, "#ffffff19")
  gloss.addColorStop(0.5, "#ffffff04")
  gloss.addColorStop(0.94, "#1420390a")
  gloss.addColorStop(1, "#1420394a")
  ctx.fillStyle = gloss
  ctx.fill()
}

// Only called after logical moves, seeks, and resolution changes.
export function updateCube(model, cube, resolution) {
  const { size, layout, textures, colors, palette } = model
  const pixels = Math.min(768, Math.max(320, Math.round(resolution * 0.8)))
  if (textures[0].width !== pixels) {
    for (const tex of textures) tex.width = tex.height = pixels
    colors.fill(255)
  }
  const data = cube.pieces
  model.state = data
  const slot = (n) => Math.round(((n / layout.extent + 1) * (size - 1)) / 2)
  for (let i = 0; i < size ** 3; i++) {
    const base = i * 12
    for (let local = 0; local < 3; local++) {
      const k = Math.floor(i / size ** local) % size
      if (k !== 0 && k !== size - 1) continue
      const row = base + 3 + 3 * local
      const axis = data[row] ? 0 : data[row + 1] ? 1 : 2
      const face = axis * 2 + Number(data[base + axis] < 0)
      const x = slot(data[base + ((axis + 1) % 3)])
      const y = slot(data[base + ((axis + 2) % 3)])
      const index = (face * size + y) * size + x
      const color = 2 * local + Number(k === 0)
      if (colors[index] !== color) {
        paintSlot(model, face, x, y, palette[color])
        colors[index] = color
      }
    }
  }
}

function rotate(basis, axis, angle) {
  const a = (axis + 1) % 3,
    b = (axis + 2) % 3
  const result = basis.slice()
  const c = Math.cos(angle),
    s = Math.sin(angle)
  result[a] = basis[a].map((v, i) => v * c + basis[b][i] * s)
  result[b] = basis[b].map((v, i) => v * c - basis[a][i] * s)
  return result
}

// Any supported move partitions the cube into at most three rigid slabs.
function slabs(model, turn, axis) {
  if (!turn) return [[0, 1, false]]
  if (model.turn === turn) return model.slabs
  const { state, layout, size, edges } = model
  let lo = size,
    hi = -1
  turn.selection.forEach((selected, i) => {
    if (!selected) return
    const layer = Math.round(
      ((state[i * 12 + axis] / layout.extent + 1) * (size - 1)) / 2,
    )
    lo = Math.min(lo, layer)
    hi = Math.max(hi, layer)
  })
  const a = edges[lo],
    b = edges[hi + 1]
  model.turn = turn
  model.slabs = [
    [0, a, false],
    [a, b, true],
    [b, 1, false],
  ].filter(([l, h]) => h > l)
  return model.slabs
}

export function drawCube(canvas, model, view, turn, progress) {
  const ctx = canvas.getContext("2d")
  const mid = canvas.width / 2
  const unit = (canvas.width * 300) / 520
  ctx.resetTransform()
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const axis = turn ? "XYZ".indexOf(turn.axis) : 0
  const blocks = slabs(model, turn, axis)
  for (let i = 0; i < blocks.length; i++) {
    const [lo, hi, moving] =
      blocks[view[axis][2] < 0 ? blocks.length - 1 - i : i]
    const basis = moving
      ? rotate(view, axis, (progress * turn.count * Math.PI) / 2)
      : view
    for (let normal = 0; normal < 3; normal++) {
      const n = basis[normal]
      if (Math.abs(n[2]) < 0.0001) continue
      const positive = n[2] > 0
      const u = (normal + 1) % 3,
        v = (normal + 2) % 3
      const a = basis[u],
        b = basis[v]
      const depth = normal === axis ? (positive ? hi : lo) : positive ? 1 : 0
      ctx.setTransform(
        unit * a[0],
        unit * a[1],
        unit * b[0],
        unit * b[1],
        mid + unit * (n[0] * (depth - 0.5) - (a[0] + b[0]) / 2),
        mid + unit * (n[1] * (depth - 0.5) - (a[1] + b[1]) / 2),
      )
      if (depth > 0 && depth < 1) {
        ctx.fillStyle = model.size === 3 ? "#22242a" : "#ced2de"
        ctx.fillRect(0, 0, 1, 1)
        continue
      }
      const tex = model.textures[2 * normal + Number(!positive)]
      const x = u === axis ? lo : 0,
        y = v === axis ? lo : 0
      const w = u === axis ? hi - lo : 1,
        h = v === axis ? hi - lo : 1
      const p = tex.width
      ctx.drawImage(tex, x * p, y * p, w * p, h * p, x, y, w, h)
    }
  }
}
