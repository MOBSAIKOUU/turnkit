export type CubeId = "222" | "333" | "444" | "555" | "666" | "777"
export type PuzzleId = CubeId | "pyram" | "skewb" | "minx" | "clock" | "sq1"
export type CubeEvent =
  CubeId | "333oh" | "333bf" | "333fm" | "333mbf" | "444bf" | "555bf"
export type EventId = PuzzleId | CubeEvent
export interface NotationOptions {
  lowercase?: "wide" | "inner"
  skewb?: "sarah" | "fcn" | "rubik"
  phase?: "setup" | "algorithm"
}
export interface Step {
  token: string
  position: number
  end: number
  move: string
}
export interface Diagnostic {
  type: string
  phase: string
  message?: string
  index?: number
  token?: string
  position?: number
  end?: number
  alignment?: { top: number[]; bottom: number[] }
}
export class AlgorithmError extends SyntaxError implements Diagnostic {
  type: string
  phase: string
  index: number
  token: string
  position: number
  end: number
  alignment?: { top: number[]; bottom: number[] }
  toJSON(): Diagnostic
}
export class Algorithm {
  constructor(text: string, id?: EventId, options?: NotationOptions)
  readonly text: string
  readonly id: PuzzleId
  readonly steps: Step[]
  readonly moves: string[]
  readonly length: number
  expand(): string
  inverse(): string
}
export function parseAlgorithm(
  text: string,
  id?: EventId,
  options?: NotationOptions,
): { valid: boolean; moves: string[]; steps: Step[]; errors: Diagnostic[] }
export interface Cubie {
  id: string
  name: string
  index: number
  slot: string
  position: number[]
  stickers: Record<string, string>
  solved: boolean
}
export type Piece =
  | Cubie
  | { id: string; color: number; geometry: number[] }
  | { id: string; value: number }
export interface PuzzleState {
  puzzle: PuzzleId
  solved: boolean
  pieces: Piece[]
}
export interface SavedState {
  version: 1
  puzzle: PuzzleId
  moves: string[]
}
export function puzzleId(id?: EventId): PuzzleId
export { validateCase, validateCatalog } from "./validation.js"
export const puzzles: readonly PuzzleId[]
export function parse(
  algorithm: string,
  id?: EventId,
  options?: NotationOptions,
): string[]
export function invert(
  algorithm: string,
  id?: EventId,
  options?: NotationOptions,
): string
export interface TurnInfo {
  axis: "X" | "Y" | "Z"
  count: number
  selection: Uint8Array
  mask: number | undefined
}
export class Puzzle {
  constructor(id?: EventId)
  readonly id: PuzzleId
  readonly size: number
  readonly solved: boolean
  readonly pieces: Int8Array | Float32Array
  apply(algorithm: string, options?: NotationOptions): this
  getState(): PuzzleState
  exportState(): SavedState
  importState(state: SavedState): this
  getPiece(name: string): Piece | undefined
  getCorners(): Cubie[]
  getEdges(): Cubie[]
  getCenters(): Cubie[]
  getAffectedPieces(before?: PuzzleState): string[]
  isCrossSolved(): boolean
  isOLLSolved(): boolean
  isF2LSolved(): boolean
  reset(): this
  preview(move?: string, progress?: number): Float32Array
  turnInfo(move: string): TurnInfo
}
export class Cube extends Puzzle {
  constructor(id?: CubeEvent)
  getPiece(name: string): Cubie | undefined
  readonly id: CubeId
  readonly pieces: Int8Array
}
