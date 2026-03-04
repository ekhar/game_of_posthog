import type { Cell, GameState, GenerationResult, GenerationDiff, SeedPattern } from "./types.js"
import { GRID_WIDTH, GRID_HEIGHT } from "./types.js"

function cellKey(x: number, y: number): string {
  return `${x},${y}`
}

export class Game {
  private gridId: string
  private state: GameState
  private autoPlayTimer: ReturnType<typeof setTimeout> | null = null
  private ticking = false
  private previousAliveSet = new Set<string>()
  private lifespans = new Map<string, number>()
  private birthCounts = new Map<string, number>()
  private currentPattern: SeedPattern = "acorn"
  readonly width: number
  readonly height: number

  onGenerationUpdate: ((result: GenerationResult) => void) | null = null
  onGenerationDiff: ((diff: GenerationDiff, lifespans: Map<string, number>, birthCounts: Map<string, number>) => void) | null = null
  onStatusChange: ((status: string) => void) | null = null

  constructor(width = GRID_WIDTH, height = GRID_HEIGHT) {
    this.width = width
    this.height = height
    this.gridId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    this.state = {
      generation: 0,
      aliveCells: [],
      isRunning: false,
      autoPlayInterval: 200,
    }
  }

  get generation() {
    return this.state.generation
  }
  get currentGridId() {
    return this.gridId
  }
  get aliveCells() {
    return this.state.aliveCells
  }
  get isRunning() {
    return this.state.isRunning
  }
  get autoPlayInterval() {
    return this.state.autoPlayInterval
  }
  get isTicking() {
    return this.ticking
  }
  get seedPattern(): SeedPattern {
    return this.currentPattern
  }

  getSeedCells(pattern: SeedPattern): Cell[] {
    const cx = Math.floor(this.width / 2)
    const cy = Math.floor(this.height / 2)

    // Helper to place a pattern centered at (cx, cy) from relative coords
    const place = (coords: [number, number][]) =>
      coords.map(([dx, dy]) => ({ x: cx + dx, y: cy + dy }))

    switch (pattern) {
      case "glider":
        return [
          { x: 1, y: 0 },
          { x: 2, y: 1 },
          { x: 0, y: 2 },
          { x: 1, y: 2 },
          { x: 2, y: 2 },
        ]

      // R-pentomino: 1103 generations, classic methuselah
      case "rpentomino":
        return place([
          [0, -1], [1, -1],
          [-1, 0], [0, 0],
          [0, 1],
        ])

      // Acorn: 5206 generations to stabilize, from 7 cells
      case "acorn":
        return place([
          [-2, -1],
          [0, 0],
          [-3, 1], [-2, 1], [1, 1], [2, 1], [3, 1],
        ])

      // Diehard: completely dies after exactly 130 generations
      case "diehard":
        return place([
          [3, -1],
          [-3, 0], [-2, 0],
          [-2, 1], [2, 1], [3, 1], [4, 1],
        ])

      // Gosper glider gun: infinite growth, streams gliders
      case "gospergun":
        return [
          // Left block
          { x: 1, y: 5 }, { x: 1, y: 6 }, { x: 2, y: 5 }, { x: 2, y: 6 },
          // Left section
          { x: 11, y: 5 }, { x: 11, y: 6 }, { x: 11, y: 7 },
          { x: 12, y: 4 }, { x: 12, y: 8 },
          { x: 13, y: 3 }, { x: 13, y: 9 },
          { x: 14, y: 3 }, { x: 14, y: 9 },
          { x: 15, y: 6 },
          { x: 16, y: 4 }, { x: 16, y: 8 },
          { x: 17, y: 5 }, { x: 17, y: 6 }, { x: 17, y: 7 },
          { x: 18, y: 6 },
          // Right section
          { x: 21, y: 3 }, { x: 21, y: 4 }, { x: 21, y: 5 },
          { x: 22, y: 3 }, { x: 22, y: 4 }, { x: 22, y: 5 },
          { x: 23, y: 2 }, { x: 23, y: 6 },
          { x: 25, y: 1 }, { x: 25, y: 2 }, { x: 25, y: 6 }, { x: 25, y: 7 },
          // Right block
          { x: 35, y: 3 }, { x: 35, y: 4 }, { x: 36, y: 3 }, { x: 36, y: 4 },
        ]

      // Lidka: longest-running known methuselah from <=7 cells (~29000 gens)
      case "lidka":
        return place([
          [0, -1], [1, -1],
          [-1, 0], [0, 0],
          [0, 1], [2, 1],
          [1, 2],
        ])

      case "random": {
        const cells: Cell[] = []
        for (let y = 0; y < this.height; y++) {
          for (let x = 0; x < this.width; x++) {
            if (Math.random() < 0.3) cells.push({ x, y })
          }
        }
        return cells
      }
      case "clear":
        return []
    }
  }

  getLifespans(): Map<string, number> {
    return this.lifespans
  }

  async initialize(pattern: SeedPattern): Promise<void> {
    this.stopAutoPlay()
    this.gridId = `run_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`
    this.state.generation = 0
    this.previousAliveSet.clear()
    this.lifespans.clear()
    this.birthCounts.clear()

    this.currentPattern = pattern
    const cells = this.getSeedCells(pattern)
    this.state.aliveCells = cells

    // Initialize tracking for seed cells
    const newAliveSet = new Set<string>()
    for (const c of cells) {
      const key = cellKey(c.x, c.y)
      newAliveSet.add(key)
      this.lifespans.set(key, 0)
      this.birthCounts.set(key, 1)
    }
    this.previousAliveSet = newAliveSet

    this.onStatusChange?.(`Seeding ${pattern} (${cells.length} cells)...`)

    // Emit initial diff (all cells are "born")
    this.onGenerationDiff?.({ born: cells, survived: [], died: [] }, this.lifespans, this.birthCounts)

    this.onGenerationUpdate?.({
      generation: 0,
      aliveCells: cells,
      queryTimeMs: 0,
      eventsCaptured: 0,
    })

    this.onStatusChange?.("Ready. Space=step, Enter=autoplay")
  }

  async tick(): Promise<void> {
    if (this.ticking) return
    this.ticking = true

    try {
      const start = performance.now()
      const cells = this.computeNextGeneration()
      const computeTimeMs = Math.round(performance.now() - start)

      this.state.generation++
      this.state.aliveCells = cells

      // Compute diff
      const newAliveSet = new Set<string>()
      const born: Cell[] = []
      const survived: Cell[] = []
      const died: Cell[] = []

      for (const c of cells) {
        const key = cellKey(c.x, c.y)
        newAliveSet.add(key)
        if (this.previousAliveSet.has(key)) {
          survived.push(c)
          this.lifespans.set(key, (this.lifespans.get(key) || 0) + 1)
        } else {
          born.push(c)
          this.lifespans.set(key, 0)
          this.birthCounts.set(key, (this.birthCounts.get(key) || 0) + 1)
        }
      }

      for (const key of this.previousAliveSet) {
        if (!newAliveSet.has(key)) {
          const [x, y] = key.split(",").map(Number)
          died.push({ x, y })
        }
      }

      this.previousAliveSet = newAliveSet

      // Emit diff for analytics
      this.onGenerationDiff?.({ born, survived, died }, this.lifespans, this.birthCounts)

      this.onGenerationUpdate?.({
        generation: this.state.generation,
        aliveCells: cells,
        queryTimeMs: computeTimeMs,
        eventsCaptured: 0,
      })

      this.onStatusChange?.(
        this.state.isRunning ? "Auto-playing..." : "Ready. Space=step, Enter=autoplay"
      )
    } finally {
      this.ticking = false
    }
  }

  startAutoPlay(): void {
    if (this.state.isRunning) return
    this.state.isRunning = true
    this.onStatusChange?.("Auto-playing...")
    this.scheduleNextTick()
  }

  stopAutoPlay(): void {
    this.state.isRunning = false
    if (this.autoPlayTimer) {
      clearTimeout(this.autoPlayTimer)
      this.autoPlayTimer = null
    }
    this.onStatusChange?.("Paused. Space=step, Enter=autoplay")
  }

  private scheduleNextTick(): void {
    if (!this.state.isRunning) return
    this.autoPlayTimer = setTimeout(async () => {
      if (!this.state.isRunning) return
      await this.tick()
      this.scheduleNextTick()
    }, this.state.autoPlayInterval)
  }

  adjustSpeed(deltaMs: number): void {
    this.state.autoPlayInterval = Math.max(
      200,
      Math.min(5000, this.state.autoPlayInterval + deltaMs)
    )
    this.onStatusChange?.(
      `Speed: ${this.state.autoPlayInterval}ms per tick`
    )
  }

  private computeNextGeneration(): Cell[] {
    const aliveSet = new Set(this.state.aliveCells.map(c => cellKey(c.x, c.y)))
    const neighborCounts = new Map<string, number>()

    for (const cell of this.state.aliveCells) {
      for (let dx = -1; dx <= 1; dx++) {
        for (let dy = -1; dy <= 1; dy++) {
          if (dx === 0 && dy === 0) continue
          const nx = cell.x + dx
          const ny = cell.y + dy
          if (nx < 0 || nx >= this.width || ny < 0 || ny >= this.height) continue
          const key = cellKey(nx, ny)
          neighborCounts.set(key, (neighborCounts.get(key) || 0) + 1)
        }
      }
    }

    const nextGen: Cell[] = []
    for (const [key, count] of neighborCounts) {
      if (count === 3 || (count === 2 && aliveSet.has(key))) {
        const [x, y] = key.split(",").map(Number)
        nextGen.push({ x, y })
      }
    }

    return nextGen
  }
}
