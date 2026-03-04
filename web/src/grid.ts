import type { Cell, EventOverlay } from "@game/types"

const CELL_SIZE = 6

// Colors matching TUI renderer
const BORN_COLOR = "#00ff88"
const ERROR_COLOR = "#ff4646"
const CHURN_COLOR = "#c85028"
const SURVEY_COLOR = "#c850ff"
const DEAD_COLOR = "#1e1e28"

// Age gradient: newborn → old
const AGE_COLORS = [
  "#00e6a0", // 0: teal-green
  "#00c864", // 1: green
  "#b4dc00", // 2: yellow-green
  "#ffdc00", // 3: yellow
  "#ffb400", // 4: amber
]
const AGE_COLOR_OLD = "#ff7800" // 5+: orange

export function initCanvas(canvas: HTMLCanvasElement, width: number, height: number) {
  canvas.width = width * CELL_SIZE
  canvas.height = height * CELL_SIZE
  canvas.style.width = `${canvas.width}px`
  canvas.style.height = `${canvas.height}px`
}

export function renderGrid(
  canvas: HTMLCanvasElement,
  cells: Cell[],
  lifespans: Map<string, number>,
  overlay?: EventOverlay
) {
  const ctx = canvas.getContext("2d")!
  ctx.fillStyle = DEAD_COLOR
  ctx.fillRect(0, 0, canvas.width, canvas.height)

  const bornSet = overlay ? new Set(overlay.born.map(c => `${c.x},${c.y}`)) : null
  const errorSet = overlay ? new Set(overlay.errorCells) : null
  const surveySet = overlay ? new Set(overlay.surveyCells) : null

  // Draw alive cells
  for (const c of cells) {
    const key = `${c.x},${c.y}`
    let color: string
    if (errorSet?.has(key)) {
      color = ERROR_COLOR
    } else if (bornSet?.has(key)) {
      color = BORN_COLOR
    } else {
      const age = lifespans.get(key) ?? 0
      color = age < AGE_COLORS.length ? AGE_COLORS[age] : AGE_COLOR_OLD
    }
    ctx.fillStyle = color
    ctx.fillRect(c.x * CELL_SIZE, c.y * CELL_SIZE, CELL_SIZE, CELL_SIZE)
  }

  // Draw died cell ghosts
  if (overlay) {
    for (const c of overlay.died) {
      const key = `${c.x},${c.y}`
      ctx.fillStyle = surveySet!.has(key) ? SURVEY_COLOR : CHURN_COLOR
      ctx.globalAlpha = 0.6
      ctx.fillRect(c.x * CELL_SIZE, c.y * CELL_SIZE, CELL_SIZE, CELL_SIZE)
    }
    ctx.globalAlpha = 1
  }
}
