import { faces, pieceName } from "../state.js"
import { camera } from "./camera.js"

export const standard = [
  "#fa2541",
  "#ff7414",
  "#fcfdff",
  "#fff324",
  "#0876f7",
  "#00d577",
]
const names = ["red", "orange", "white", "yellow", "blue", "green"]
export function palette({ up = "yellow", front = "blue" } = {}) {
  const u = names.indexOf(up),
    f = names.indexOf(front)
  if (u < 0 || f < 0 || u >> 1 === f >> 1)
    throw new RangeError("Expected adjacent up and front colors")
  const axis = 3 - (u >> 1) - (f >> 1)
  // The right vector is front cross up. Each odd palette index negates an axis.
  const reversed = ((f >> 1) + 1) % 3 !== u >> 1
  const right = 2 * axis + ((u & 1) ^ (f & 1) ^ Number(reversed))
  return [right, right ^ 1, u ^ 1, u, f, f ^ 1].map((i) => standard[i])
}
export function viewpoint(id, options = {}) {
  const { view = "isometric", yaw = -34, pitch = -28 } = options
  if (view === "custom") return camera(yaw, pitch)
  if (view === "front" || id === "clock") return camera(0, 0)
  if (view === "top" || view === "oll") return camera(0, -90)
  return camera(-34, -28)
}

// Masks are functions of physical piece identity and the current sticker slot.
// Their output is used only when painting textures.
export function stickerStyle(cube, model) {
  const { stickering = "FULL", highlight = null, palette: colors } = model
  if (stickering === "FULL" && !highlight) return (_, color) => colors[color]
  const byIndex = new Map(cube.getState().pieces.map((p) => [p.index, p]))
  const muted = "#727989"
  const selected = (ids, p) =>
    ids?.some((s) => s === p.id || pieceName(s) === p.name)
  return (index, color, face) => {
    const p = byIndex.get(index),
      home = faces[color],
      current = faces[face]
    const sticker = p.id + ":" + home
    const target =
      selected(highlight?.pieces, p) || highlight?.stickers?.includes(sticker)
    if (target)
      return highlight.hide ? null : (highlight.color ?? colors[color])
    if (highlight?.dimOthers) return muted
    const upper = p.slot.includes("U")
    let keep
    switch (stickering) {
      case "FULL":
      case "CUSTOM":
        keep = true
        break
      case "OLL":
        keep = home === "U"
        break
      case "PLL":
        keep = upper && current !== "U"
        break
      case "COLL":
        keep = upper && p.name.length === 3
        break
      case "CMLL":
        keep = upper
          ? p.name.length === 3
          : Math.abs(p.position[0]) === cube.size - 1
        break
      case "F2L":
        keep =
          selected(highlight?.pair ?? ["UFR", "FR", "DFR"], p) ||
          p.slot === "DFR" ||
          p.slot === "FR"
        break
      case "BLD":
        keep = selected(highlight?.targets ?? ["UF", "UB"], p)
        break
      case "PARITY":
        keep = upper && p.name.length === 2
        break
      default:
        throw new RangeError("Unknown stickering: " + stickering)
    }
    return keep ? colors[color] : muted
  }
}
