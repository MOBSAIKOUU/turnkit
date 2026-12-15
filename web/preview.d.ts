import type { EventId, NotationOptions } from "./core.js"
export type Color = "yellow" | "white" | "red" | "orange" | "green" | "blue"
export interface Orientation {
  up: Color
  front: Color
}
export interface Highlight {
  pieces?: string[]
  stickers?: string[]
  targets?: string[]
  pair?: string[]
  color?: string
  dimOthers?: boolean
  hide?: boolean
}
export interface PreviewOptions extends NotationOptions {
  puzzle?: EventId
  view?: "3d" | "isometric" | "top" | "front" | "net" | "oll" | "custom"
  stickering?:
    | "FULL"
    | "OLL"
    | "PLL"
    | "F2L"
    | "COLL"
    | "CMLL"
    | "BLD"
    | "PARITY"
    | "CUSTOM"
  orientation?: Orientation
  highlight?: Highlight
  yaw?: number
  pitch?: number
  size?: number
  setup?: string
  algorithm?: string
}
export function renderPreview(
  options?: PreviewOptions,
  canvas?: HTMLCanvasElement,
): HTMLCanvasElement
export function clearPreviewCache(): void
export class TurnkitPreview extends HTMLElement {
  options: PreviewOptions
  refresh(): void
  render(): void
}
declare global {
  interface HTMLElementTagNameMap {
    "turnkit-preview": TurnkitPreview
  }
}
