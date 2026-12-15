import { Puzzle, invert, puzzleId } from "./core.js"
import { createCube, updateCube, drawCube } from "./render/cube.js"
import { drawSide } from "./render/side.js"
import { drawDiagram } from "./render/diagram.js"
import { sideNet } from "./render/net.js"
import { viewpoint } from "./render/style.js"

const cache = new Map(),
  engines = new Map()
let pixels = 0
export function clearPreviewCache() {
  cache.clear()
  engines.clear()
  pixels = 0
}

// Canvas snapshots are reused only as blit sources. A caller owns its output.
export function renderPreview(
  options = {},
  output = document.createElement("canvas"),
) {
  const {
    view = "isometric",
    size = 256,
    algorithm = "",
    highlight,
    orientation,
  } = options
  const id = puzzleId(options.puzzle)
  if (!Number.isInteger(size) || size < 16 || size > 2048)
    throw new RangeError("Invalid preview size")
  if (
    !["isometric", "3d", "top", "front", "net", "oll", "custom"].includes(view)
  )
    throw new RangeError("Unknown preview view")
  const key = JSON.stringify(options)
  let source = cache.get(key)
  if (!source) {
    if (!engines.has(id)) engines.set(id, new Puzzle(id))
    const puzzle = engines.get(id).reset()
    const derived = options.setup == null || options.setup === "inverse"
    const setup = derived ? invert(algorithm, id, options) : options.setup
    puzzle.apply(setup, { ...(derived ? {} : options), phase: "setup" })
    source = document.createElement("canvas")
    source.width = source.height = size
    const basis = viewpoint(id, options)
    if (puzzle.size) {
      const stickering = options.stickering ?? (view === "oll" ? "OLL" : "FULL")
      const model = createCube(puzzle.size, {
        highlight,
        orientation,
        stickering,
      })
      updateCube(model, puzzle, size)
      if (["net", "top", "oll", "front"].includes(view))
        drawDiagram(source, model, view)
      else drawCube(source, model, basis)
    } else if (view === "net") sideNet(source, puzzle, highlight)
    else {
      if (view === "oll") throw new RangeError("OLL is a cube view")
      drawSide(source, puzzle, basis, "", 0, highlight)
    }
    cache.set(key, source)
    pixels += size * size
    while (cache.size > 128 || pixels > 4194304) {
      const oldest = cache.keys().next().value
      pixels -= cache.get(oldest).width ** 2
      cache.delete(oldest)
    }
  } else {
    cache.delete(key)
    cache.set(key, source)
  }
  output.width = output.height = size
  output.getContext("2d").drawImage(source, 0, 0)
  return output
}

// A single observer and a bounded per-frame queue for an entire gallery.
const pending = new Set()
let frame = 0
function flush() {
  frame = 0
  const start = performance.now()
  for (const preview of pending) {
    pending.delete(preview)
    preview.render()
    if (performance.now() - start >= 6) break
  }
  if (pending.size && !frame) frame = requestAnimationFrame(flush)
}
function enqueue(preview) {
  pending.add(preview)
  if (!frame) frame = requestAnimationFrame(flush)
}
const observer = new IntersectionObserver((entries) => {
  for (const { target, isIntersecting } of entries) {
    if (isIntersecting && target.isConnected) enqueue(target)
    else {
      pending.delete(target)
      target.shadowRoot.querySelector("canvas")?.remove()
    }
  }
})
export class TurnkitPreview extends HTMLElement {
  static observedAttributes = [
    "puzzle",
    "alg",
    "setup",
    "view",
    "stickering",
    "size",
    "yaw",
    "pitch",
    "lowercase",
    "skewb",
  ]
  #options = {}
  constructor() {
    super()
    this.attachShadow({ mode: "open" }).innerHTML =
      "<style>:host{display:inline-block;width:100%;max-width:256px;aspect-ratio:1}canvas{display:block;width:100%;height:auto}</style>"
  }
  set options(value) {
    this.#options = value
    this.refresh()
  }
  get options() {
    return this.#options
  }
  connectedCallback() {
    this.refresh()
  }
  disconnectedCallback() {
    observer.unobserve(this)
    pending.delete(this)
    this.shadowRoot.querySelector("canvas")?.remove()
  }
  attributeChangedCallback() {
    this.refresh()
  }
  refresh() {
    if (!this.isConnected) return
    observer.unobserve(this)
    observer.observe(this)
  }
  render() {
    const attrs = {}
    for (const key of TurnkitPreview.observedAttributes) {
      if (!this.hasAttribute(key)) continue
      const value = this.getAttribute(key)
      attrs[key === "alg" ? "algorithm" : key] = [
        "yaw",
        "pitch",
        "size",
      ].includes(key)
        ? Number(value)
        : value
    }
    const opts = { ...attrs, ...this.#options }
    const previous = this.shadowRoot.querySelector("canvas")
    try {
      const canvas = renderPreview(opts, previous ?? undefined)
      canvas.setAttribute("role", "img")
      canvas.setAttribute(
        "aria-label",
        (opts.puzzle ?? "333") + " " + (opts.view ?? "isometric") + " preview",
      )
      if (!previous) this.shadowRoot.append(canvas)
      this.dispatchEvent(new Event("render"))
    } catch (error) {
      previous?.remove()
      this.dispatchEvent(new CustomEvent("algorithmerror", { detail: error }))
    }
  }
}
if (!customElements.get("turnkit-preview"))
  customElements.define("turnkit-preview", TurnkitPreview)
