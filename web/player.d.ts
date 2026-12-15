export * from "./core.js"
export class TurnkitPlayer extends HTMLElement {
  readonly index: number
  readonly moves: string[]
  readonly playing: boolean
  readonly solved: boolean
  readonly steps: import("./core.js").Step[]
  orientation: import("./preview.js").Orientation
  setCamera(yaw: number, pitch: number): void
  highlight(options?: import("./preview.js").Highlight): void
  speed: number
  load(algorithm: string, setup?: string): void
  apply(algorithm: string): void
  play(): void
  pause(): void
  reset(): void
  resetView(): void
  seek(index: number): void
  step(direction?: number): void
}
declare global {
  interface HTMLElementTagNameMap {
    "turnkit-player": TurnkitPlayer
  }
}
