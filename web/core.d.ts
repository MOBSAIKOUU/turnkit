export type CubeId = "222" | "333" | "444" | "555" | "666" | "777"
export type PuzzleId = CubeId | "pyram" | "skewb" | "minx" | "clock" | "sq1"
export const puzzles: readonly PuzzleId[]
export function parse(algorithm: string, id?: PuzzleId): string[]
export function invert(algorithm: string, id?: PuzzleId): string
export interface TurnInfo {
  axis: "X" | "Y" | "Z"
  count: number
  selection: Uint8Array
  mask: number | undefined
}
export class Puzzle {
  constructor(id?: PuzzleId)
  readonly id: PuzzleId
  readonly size: number
  readonly solved: boolean
  readonly pieces: Int8Array | Float32Array
  apply(algorithm: string): this
  reset(): this
  preview(move?: string, progress?: number): Float32Array
  turnInfo(move: string): TurnInfo
}
export class Cube extends Puzzle {
  constructor(id?: CubeId)
  readonly id: CubeId
  readonly pieces: Int8Array
}
