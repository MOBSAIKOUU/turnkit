import type {
  Puzzle,
  EventId,
  PuzzleState,
  NotationOptions,
  Diagnostic,
} from "./core.js"
export type Goal =
  | "solved"
  | "cross"
  | "f2l"
  | "oll"
  | "pll"
  | "corners"
  | { corners: string[] }
  | ((puzzle: Puzzle) => boolean)
export interface ValidationOptions extends NotationOptions {
  puzzle?: EventId
  goal?: Goal
  setup?: string
  setupNotation?: NotationOptions
  allowAUF?: boolean
  rotations?: string[]
  includeStates?: boolean
}
export interface CaseResult {
  valid: boolean
  notationValid: boolean
  legal: boolean | null
  goalReached: boolean
  solved?: boolean
  derived: boolean
  requiredAUF: string | null
  rotation: string | null
  start?: PuzzleState
  final?: PuzzleState
  affectedPieces: string[]
  errors: Diagnostic[]
}
export interface CatalogItem extends ValidationOptions {
  id?: string
  algorithm?: string
  algorithms?: (string | { moves: string })[]
}
export function validateCase(
  options: ValidationOptions & { algorithm: string },
): CaseResult
export function validateCatalog(
  cases: CatalogItem[],
  options?: ValidationOptions & { worker?: boolean },
): Promise<{
  total: number
  passed: number
  derived: number
  requiresReview: number
  counts: Record<string, number>
  results: (CaseResult & { id?: string; alternative: number })[]
}>
