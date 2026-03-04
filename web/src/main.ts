import { Game } from "@game/game"
import type { GenerationDiff, EventOverlay } from "@game/types"
import { initCanvas, renderGrid } from "./grid"
import { createCaptureClient } from "./posthog"
import { initFeed } from "./feed"
import { initControls } from "./controls"
import { initDashboards } from "./dashboards"

const GRID_W = 80
const GRID_H = 80

const game = new Game(GRID_W, GRID_H)
const capture = createCaptureClient()
const feed = initFeed()
const dashboards = initDashboards()

const canvas = document.getElementById("grid-canvas") as HTMLCanvasElement
initCanvas(canvas, GRID_W, GRID_H)

// Current overlay for rendering
let currentOverlay: EventOverlay | undefined

// Compute overlay from diff (same logic as TUI index.ts)
function computeOverlay(
  diff: GenerationDiff,
  generation: number,
  gridWidth: number
): EventOverlay {
  const errorCells: string[] = []
  const surveyCells: string[] = []

  for (const cell of diff.survived) {
    const idx = cell.y * gridWidth + cell.x
    if ((idx * 17 + generation * 13) % 100 < 15) {
      errorCells.push(`${cell.x},${cell.y}`)
    }
  }

  for (const cell of diff.died) {
    const idx = cell.y * gridWidth + cell.x
    errorCells.push(`${cell.x},${cell.y}`)
    if ((idx * 23 + generation * 7) % 100 < 40) {
      surveyCells.push(`${cell.x},${cell.y}`)
    }
  }

  return { born: diff.born, died: diff.died, errorCells, surveyCells }
}

// Rendering loop (independent of game tick)
let needsRender = true
function renderLoop() {
  if (needsRender) {
    renderGrid(canvas, game.aliveCells, game.getLifespans(), currentOverlay)
    needsRender = false
  }
  requestAnimationFrame(renderLoop)
}
requestAnimationFrame(renderLoop)

// Wire game callbacks
game.onGenerationDiff = async (
  diff: GenerationDiff,
  lifespans: Map<string, number>,
  birthCounts: Map<string, number>
) => {
  currentOverlay = computeOverlay(diff, game.generation, GRID_W)
  needsRender = true

  const stats = await capture.captureGeneration(
    diff,
    game.generation,
    game.currentGridId,
    GRID_W,
    lifespans,
    birthCounts,
    game.seedPattern
  )

  feed.addEntry(game.generation, stats)
  updateBudget()
}

// Budget display
const budgetText = document.getElementById("budget-text")!
const captureRateText = document.getElementById("capture-rate-text")!

function updateBudget() {
  const used = capture.totalEventsCaptured
  const max = capture.maxEventsPerSession
  budgetText.textContent = `Budget: ${used.toLocaleString()} / ${max.toLocaleString()} events`
  if (capture.isBudgetExhausted()) {
    budgetText.style.color = "#ff4646"
  }
}

function updateCaptureRateDisplay() {
  captureRateText.textContent = `Capturing every ${capture.captureEveryNthGen} gen`
}

// Game loop
let tickInterval: ReturnType<typeof setInterval> | null = null
let tickSpeed = 150
let playing = false
let dashboardsStarted = false

async function startLoop() {
  stopLoop()
  playing = true
  controls.setPlaying(true)
  // Filter dashboards to this session's grid_id, then show
  await dashboards.filterToSession(game.currentGridId)
  if (!dashboardsStarted) {
    dashboards.selectTab(1)
    dashboardsStarted = true
  }
  dashboards.startAutoRefresh()
  tickInterval = setInterval(() => game.tick(), tickSpeed)
}

function stopLoop() {
  playing = false
  controls.setPlaying(false)
  dashboards.stopAutoRefresh()
  if (tickInterval) {
    clearInterval(tickInterval)
    tickInterval = null
  }
}

// Controls
const controls = initControls({
  onPatternChange(pattern) {
    stopLoop()
    feed.clear()
    dashboardsStarted = false
    game.initialize(pattern)
    needsRender = true
  },
  onSpeedChange(ms) {
    tickSpeed = ms
    if (playing) {
      clearInterval(tickInterval!)
      tickInterval = setInterval(() => game.tick(), tickSpeed)
    }
  },
  onPlayPause() {
    if (playing) {
      stopLoop()
    } else {
      startLoop()
    }
  },
  onStep() {
    if (playing) stopLoop()
    game.tick()
  },
  onReset() {
    stopLoop()
    feed.clear()
    dashboardsStarted = false
    game.initialize(controls.getPattern())
    needsRender = true
  },
  onCaptureRateChange(n) {
    capture.captureEveryNthGen = n
    updateCaptureRateDisplay()
  },
})

// Right panel tab switching
const rightTabs = document.querySelectorAll<HTMLButtonElement>(".right-tab")
const aboutPanel = document.getElementById("about-panel")!
const feedPanel = document.getElementById("feed-panel")!

rightTabs.forEach(btn => {
  btn.addEventListener("click", () => {
    rightTabs.forEach(b => b.classList.remove("active"))
    btn.classList.add("active")
    const tab = btn.dataset.tab
    aboutPanel.style.display = tab === "about" ? "" : "none"
    feedPanel.style.display = tab === "feed" ? "" : "none"
  })
})

// Initialize with default pattern
game.initialize("acorn")
updateBudget()
updateCaptureRateDisplay()
