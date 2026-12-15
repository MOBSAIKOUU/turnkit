import { camera, dragView } from "./render/camera.js"
import { Puzzle, parse, invert } from "./core.js"
import { createCube, drawCube, updateCube } from "./render/cube.js"
import { drawSide } from "./render/side.js"
export * from "./core.js"

export class TurnkitPlayer extends HTMLElement {
  static observedAttributes = ["alg", "setup", "puzzle", "autoplay"]
  #cube = new Puzzle()
  #model
  #viewFrame = 0
  #canvas = document.createElement("canvas")
  #turn
  #progress = 0
  #moves = []
  #setup = ""
  #index = 0
  #frame = 0
  #camera = camera(-34, -28)
  #drag = null
  #resize = new ResizeObserver(([{ contentRect: r }]) => {
    const side = (Math.min(r.width, r.height) * 520) / 610
    if (!side) return
    const pixels = Math.min(
      1050,
      Math.ceil(side * Math.min(2, devicePixelRatio) * 1.25),
    )
    this.#canvas.style.width = side + "px"
    this.#canvas.style.height = side + "px"
    if (this.#canvas.width !== pixels) {
      this.#canvas.width = this.#canvas.height = pixels
      if (this.#model) updateCube(this.#model, this.#cube, pixels)
    }
    this.#view()
  })
  speed = 1

  constructor() {
    super()
    const root = this.attachShadow({ mode: "open" })
    root.innerHTML = `<style>
      :host{display:block;height:360px;min-width:0}
      section{display:flex;flex-direction:column;height:100%}
      main{flex:1;position:relative;overflow:hidden;touch-action:none;cursor:grab;user-select:none}
      main:active{cursor:grabbing}
      canvas{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}
      footer{display:flex;align-items:center;justify-content:center;gap:10px;font:14px system-ui}
      button{cursor:pointer;font:inherit;padding:6px;border:1px solid #ddd;border-radius:6px;background:white;color:#202133}
      :host([no-controls]) footer{display:none}
    </style><section><main aria-label="3D puzzle"></main>
    <footer><button>Reset</button><button>Back</button><button>Play</button><button>Next</button><span></span></footer></section>`
    const area = root.querySelector("main")
    area.append(this.#canvas)
    this.#canvas.width = this.#canvas.height = 0
    area.onpointerdown = (e) => {
      if (this.#drag || !e.isPrimary || e.button !== 0) return
      area.setPointerCapture(e.pointerId)
      this.#drag = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        side: Math.min(area.clientWidth, area.clientHeight),
      }
    }
    area.onpointermove = (e) => {
      const drag = this.#drag
      if (!drag || e.pointerId !== drag.id || !area.hasPointerCapture(drag.id))
        return
      this.#camera = dragView(
        this.#camera,
        e.clientX - drag.x,
        e.clientY - drag.y,
        drag.side,
      )
      drag.x = e.clientX
      drag.y = e.clientY
      if (!this.#viewFrame && !this.#frame)
        this.#viewFrame = requestAnimationFrame(() => this.#view())
    }
    const finish = (e) => {
      if (e.pointerId === this.#drag?.id) this.#drag = null
    }
    area.onpointerup = area.onpointercancel = area.onlostpointercapture = finish
    this.buttons = [...root.querySelectorAll("button")]
    const actions = [
      () => this.reset(),
      () => this.step(-1),
      () => (this.playing ? this.pause() : this.play()),
      () => this.step(),
    ]
    this.buttons.forEach((b, i) => (b.onclick = actions[i]))
  }
  #view() {
    if (this.#viewFrame) cancelAnimationFrame(this.#viewFrame)
    this.#viewFrame = 0
    if (!this.#canvas.width) return
    if (this.#model) {
      if (this.#model.state)
        drawCube(
          this.#canvas,
          this.#model,
          this.#camera,
          this.#turn,
          this.#progress,
        )
    } else if (!this.#cube.size)
      drawSide(
        this.#canvas,
        this.#cube,
        this.#camera,
        this.#turn,
        this.#progress,
      )
  }
  resetView() {
    const [yaw, pitch] = {
      pyram: [-41, -23],
      clock: [16, -6],
      minx: [0, -23],
      skewb: [24, -16],
      222: [29, -28],
      444: [27, -37],
      555: [27, -37],
      666: [-30, -19],
      777: [-29, -18],
      sq1: [-110, -16],
    }[this.#cube.id] ?? [-34, -28]
    this.#drag = null
    this.#camera = camera(yaw, pitch)
    this.#view()
  }
  connectedCallback() {
    this.#resize.observe(this.shadowRoot.querySelector("main"))
    this.#load()
  }
  disconnectedCallback() {
    this.#drag = null
    this.#stop()
    this.#resize.disconnect()
    cancelAnimationFrame(this.#viewFrame)
    this.#viewFrame = 0
  }
  attributeChangedCallback() {
    if (this.isConnected) this.#load()
  }
  #load() {
    try {
      const id = this.getAttribute("puzzle") ?? "333"
      if (id !== this.#cube.id || (this.#cube.size && !this.#model)) {
        const puzzle = new Puzzle(id)
        this.#stop()
        this.#cube = puzzle
        this.#turn = undefined
        this.#moves = []
        this.#index = 0
        this.#setup = ""
        this.#model = puzzle.size ? createCube(puzzle.size) : null
        this.resetView()
      }
      this.load(
        this.getAttribute("alg") || "",
        this.getAttribute("setup") || "",
      )
      if (this.hasAttribute("autoplay")) this.play()
    } catch (error) {
      this.pause()
      this.shadowRoot.querySelector("span").textContent = error.message
      this.dispatchEvent(new CustomEvent("algorithmerror", { detail: error }))
    }
  }
  get index() {
    return this.#index
  }
  get moves() {
    return [...this.#moves]
  }
  get playing() {
    return Boolean(this.#frame)
  }
  get solved() {
    return this.#cube.solved
  }
  load(alg, setup = "") {
    const id = this.#cube.id
    const moves = parse(alg, id)
    const initial =
      setup === "inverse" ? invert(alg, id) : parse(setup, id).join(" ")
    if (id === "sq1") new Puzzle(id).apply(initial).apply(alg)
    this.#setup = initial
    this.#moves = moves
    this.reset()
  }
  #draw(turn, progress = 0) {
    this.#turn = turn
    this.#progress = progress
    if (!turn && this.#model && this.#canvas.width)
      updateCube(this.#model, this.#cube, this.#canvas.width)
    this.#view()
  }
  #update() {
    this.buttons[2].textContent = this.playing ? "Pause" : "Play"
    this.shadowRoot.querySelector("span").textContent =
      this.index + " / " + this.#moves.length
    this.dispatchEvent(new Event("change"))
  }
  #stop() {
    cancelAnimationFrame(this.#frame)
    this.#frame = 0
  }
  pause() {
    this.#stop()
    this.#draw()
    this.#update()
  }
  seek(n) {
    if (!Number.isInteger(n) || n < 0 || n > this.#moves.length)
      throw new RangeError("Invalid move index")
    this.#stop()
    this.#cube
      .reset()
      .apply(this.#setup)
      .apply(this.#moves.slice(0, n).join(" "))
    this.#index = n
    this.#draw()
    this.#update()
  }
  reset() {
    this.seek(0)
  }
  play() {
    if (!this.#moves.length || this.playing) return
    if (this.index === this.#moves.length) this.reset()
    this.#animate(1, true)
  }
  step(direction = 1) {
    this.#stop()
    this.#animate(direction < 0 ? -1 : 1, false)
  }
  apply(alg) {
    const extra = parse(alg, this.#cube.id)
    if (this.#cube.id === "sq1")
      new Puzzle("sq1")
        .apply(this.#setup)
        .apply(this.#moves.slice(0, this.index).join(" "))
        .apply(alg)
    if (!extra.length) return
    this.#moves = this.#moves.slice(0, this.index).concat(extra)
    this.#stop()
    this.play()
  }
  #animate(dir, continuous) {
    const token = this.#moves[this.index + (dir < 0 ? -1 : 0)]
    if (!token) {
      this.pause()
      return
    }
    if (dir < 0 && this.#cube.id === "clock") {
      this.seek(this.index - 1)
      return
    }
    const move = dir < 0 ? invert(token, this.#cube.id) : token
    const turn = this.#cube.size ? this.#cube.turnInfo(move) : move
    const duration =
      (matchMedia("(prefers-reduced-motion: reduce)").matches ? 100 : 500) /
      (Number(this.speed) > 0 ? Number(this.speed) : 1)
    const start = performance.now()
    const tick = (now) => {
      const t = Math.min(1, Math.max(0, (now - start) / duration))
      if (t < 1) {
        this.#draw(turn, t * t * (3 - 2 * t))
        this.#frame = requestAnimationFrame(tick)
        return
      }
      this.#cube.apply(move)
      this.#index += dir
      this.#frame = 0
      this.#draw()
      if (continuous && this.index < this.#moves.length) this.#animate(1, true)
      else this.#update()
    }
    this.#frame = requestAnimationFrame(tick)
    this.#update()
  }
}
if (!customElements.get("turnkit-player"))
  customElements.define("turnkit-player", TurnkitPlayer)
