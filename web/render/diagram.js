// Texture coordinates increase along Y/Z, Z/X and X/Y respectively.
// The matrices orient each texture in a front-facing unfolded cross.
const matrices = [
  [0, 1, -1, 0, 1, 0],
  [0, 1, 1, 0, 0, 0],
  [0, -1, 1, 0, 0, 1],
  [0, 1, 1, 0, 0, 0],
  [1, 0, 0, 1, 0, 0],
  [-1, 0, 0, 1, 1, 0],
]
export function drawDiagram(canvas, model, view) {
  const ctx = canvas.getContext("2d")
  ctx.resetTransform()
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  const net = view === "net",
    front = view === "front"
  const width = net ? 4 : front ? 1 : 1.32
  const scale = canvas.width / (width + 0.04)
  ctx.translate(canvas.width / 2, canvas.height / 2)
  ctx.scale(scale, scale)
  function face(i, x, y, angle = 0, strip = false) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    if (strip) {
      ctx.scale(1, 0.16 / model.edges[1])
      ctx.beginPath()
      ctx.rect(0, 0, 1, model.edges[1])
      ctx.clip()
    }
    ctx.transform(...matrices[i])
    ctx.drawImage(model.textures[i], 0, 0, 1, 1)
    ctx.restore()
  }
  if (net) {
    face(3, -1, -1.5)
    face(1, -2, -0.5)
    face(4, -1, -0.5)
    face(0, 0, -0.5)
    face(5, 1, -0.5)
    face(2, -1, 0.5)
  } else if (front) face(4, -0.5, -0.5)
  else {
    face(3, -0.5, -0.5)
    face(4, -0.5, 0.5, 0, true)
    face(0, 0.5, 0.5, -Math.PI / 2, true)
    face(5, 0.5, -0.5, Math.PI, true)
    face(1, -0.5, -0.5, Math.PI / 2, true)
  }
}
