// Columns of the puzzle-to-screen rotation. Positive Z faces the viewer.
export function camera(yaw, pitch) {
  const y = (yaw * Math.PI) / 180,
    x = (pitch * Math.PI) / 180
  const cy = Math.cos(y),
    sy = Math.sin(y),
    cx = Math.cos(x),
    sx = Math.sin(x)
  return [
    [cy, sx * sy, -cx * sy],
    [0, cx, sx],
    [sy, -sx * cy, cx * cy],
  ]
}

// Rotate in screen space. The point facing the viewer follows the pointer
// even when the puzzle is upside down or a pole is facing the camera.
export function dragView(view, dx, dy, side) {
  const length = Math.hypot(dx, dy)
  if (!length || !side) return view
  const u = dx / length,
    v = dy / length
  const angle = (Math.PI * length) / side
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return view.map(([x, y, z]) => {
    const along = u * x + v * y
    const shift = along * (c - 1) + z * s
    return [x + u * shift, y + v * shift, z * c - along * s]
  })
}
