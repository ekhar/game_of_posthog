export interface Cell {
  x: number
  y: number
}

export const GRID_WIDTH = 42
export const GRID_HEIGHT = 42

export type SeedPattern =
  | "glider"
  | "rpentomino"
  | "acorn"
  | "diehard"
  | "gospergun"
  | "lidka"
  | "random"
  | "clear"

export interface GameState {
  generation: number
  aliveCells: Cell[]
  isRunning: boolean
  autoPlayInterval: number
}

export interface GenerationResult {
  generation: number
  aliveCells: Cell[]
  queryTimeMs: number
  eventsCaptured: number
}

export interface CellPersona {
  distinctId: string
  name: string
  email: string
  browser: string
  os: string
  country: string
  countryCode: string
  plan: "free" | "starter" | "growth" | "enterprise"
  signupSource: string
  ip: string
  company: string
  companyId: string
}

export interface GenerationDiff {
  born: Cell[]
  survived: Cell[]
  died: Cell[]
}

export interface EventOverlay {
  born: Cell[]
  died: Cell[]
  errorCells: string[]
  surveyCells: string[]
}
