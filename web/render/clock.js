const hour = Math.PI / 6
function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
}
function dial(ctx, x, y, value, dark, color) {
  ctx.save()
  ctx.translate(x, y)
  const ink = dark ? "#39393b" : "#efeff2"
  const face = color ?? (dark ? "#fdfdfd" : "#303036")
  circle(ctx, 0, 0, 0.217, ink)
  circle(ctx, 0, 0, 0.155, face)
  ctx.fillStyle = face
  for (let i = 0; i < 12; i++) {
    if (i === 0) {
      ctx.fillStyle = "#e51b22"
      ctx.fillRect(-0.018, -0.207, 0.013, 0.037)
      ctx.fillRect(0.005, -0.207, 0.013, 0.037)
    } else if (i % 3 === 0) {
      ctx.fillStyle = face
      ctx.fillRect(-0.009, -0.203, 0.018, 0.031)
    } else circle(ctx, 0, -0.184, 0.009, face)
    ctx.rotate(hour)
  }
  ctx.rotate(value * hour)
  ctx.fillStyle = ink
  ctx.beginPath()
  ctx.moveTo(0, -0.144)
  ctx.lineTo(0.023, -0.065)
  ctx.lineTo(0, 0.012)
  ctx.lineTo(-0.023, -0.065)
  ctx.fill()
  circle(ctx, 0, 0, 0.028, ink)
  circle(ctx, 0, 0, 0.016, "#909096")
  circle(ctx, 0, 0, 0.01, "#272729")
  ctx.restore()
}

export function drawClock(ctx, puzzle, move, t, [x, y, z], highlight) {
  const before = puzzle.pieces
  const after = move ? puzzle.preview(move) : before
  const angle = Math.PI * (before[0] + (move === "y2" ? t : 0))
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const right = x.map((a, i) => a * c - z[i] * s)
  const normal = z.map((a, i) => a * c + x[i] * s)
  const back = normal[2] < 0
  const facing = back ? -1 : 1
  const dark = !back
  const offset = back ? 11 : 2
  const sign = move.endsWith("-") ? -1 : 1
  const amount = Number(move.at(-2)) || 0
  // Extrude the rim along its projected normal. Mirror the back's local
  // horizontal axis so its dials read correctly from the other side.
  function plane(depth) {
    ctx.transform(
      right[0] * facing,
      right[1] * facing,
      y[0],
      y[1],
      depth * normal[0] * facing,
      depth * normal[1] * facing,
    )
  }
  for (let layer = 10; layer >= 0; layer--) {
    ctx.save()
    plane(0.1 - layer * 0.02)
    circle(
      ctx,
      0,
      0,
      0.86,
      layer === 0 ? "#27272b" : layer % 5 === 0 ? "#77777a" : "#d8d9de",
    )
    ctx.restore()
  }
  plane(0.1)
  circle(ctx, 0, 0, 0.848, "#c3c5cc")
  const shell = ctx.createLinearGradient(-0.5, -0.8, 0.4, 0.8)
  shell.addColorStop(0, dark ? "#707073" : "#fafafb")
  shell.addColorStop(1, dark ? "#353537" : "#c8c9ce")
  circle(ctx, 0, 0, 0.835, shell)
  for (let k = 0; k < 4; k++) {
    circle(ctx, 0, -0.772, 0.041, "#222")
    circle(ctx, 0, -0.772, 0.027, "#dedee0")
    ctx.fillStyle = "#434347"
    ctx.fillRect(-0.016, -0.778, 0.032, 0.012)
    ctx.fillRect(-0.006, -0.788, 0.012, 0.032)
    ctx.rotate(Math.PI / 2)
  }
  for (let i = 0; i < 9; i++) {
    const a = before[offset + i],
      b = after[offset + i]
    const delta =
      a === b ? 0 : sign * amount * (back === Boolean(before[0]) ? 1 : -1)
    const selected = highlight?.pieces?.includes("dial" + (offset - 2 + i))
    if (selected && highlight.hide) continue
    if (!selected && highlight?.dimOthers) ctx.globalAlpha = 0.25
    dial(
      ctx,
      ((i % 3) - 1) * 0.445,
      (Math.floor(i / 3) - 1) * 0.445,
      a + t * delta,
      dark,
      selected ? highlight.color : undefined,
    )
    ctx.globalAlpha = 1
  }
  const pins = move.match(/^(UL|UR|DL|DR|ALL|U|D|L|R)/)?.[1]
  const mask =
    { UL: 1, UR: 2, DL: 4, DR: 8, ALL: 15, U: 3, D: 12, L: 5, R: 10 }[pins] ??
    before[1]
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 ? 1 : -1) * 0.2225,
      y = (i < 2 ? -1 : 1) * 0.2225
    const other = back !== Boolean(before[0])
    const up = Boolean(mask & (1 << (other ? i ^ 1 : i))) !== other
    circle(ctx, x, y, 0.069, "#222225")
    circle(ctx, x, y, 0.059, up ? "#ffffff" : "#acacb0")
    circle(
      ctx,
      x - 0.006,
      y - 0.006,
      up ? 0.054 : 0.042,
      up ? "#f9f9fa" : "#eeeeef",
    )
  }
}
