import type { SeedPattern } from "@game/types"

const PATTERNS: { value: SeedPattern; label: string }[] = [
  { value: "acorn", label: "Acorn" },
  { value: "rpentomino", label: "R-pentomino" },
  { value: "glider", label: "Glider" },
  { value: "diehard", label: "Diehard" },
  { value: "gospergun", label: "Gosper Gun" },
  { value: "lidka", label: "Lidka" },
  { value: "random", label: "Random (30%)" },
  { value: "clear", label: "Clear" },
]

const CAPTURE_RATES = [1, 5, 10, 25]

export interface ControlCallbacks {
  onPatternChange: (pattern: SeedPattern) => void
  onSpeedChange: (ms: number) => void
  onPlayPause: () => void
  onStep: () => void
  onReset: () => void
  onCaptureRateChange: (n: number) => void
}

export function initControls(callbacks: ControlCallbacks) {
  const container = document.getElementById("controls")!

  // Pattern picker
  const patternSelect = document.createElement("select")
  patternSelect.id = "pattern-select"
  for (const p of PATTERNS) {
    const opt = document.createElement("option")
    opt.value = p.value
    opt.textContent = p.label
    patternSelect.appendChild(opt)
  }
  patternSelect.addEventListener("change", () => {
    callbacks.onPatternChange(patternSelect.value as SeedPattern)
  })

  // Speed slider
  const speedLabel = document.createElement("label")
  speedLabel.textContent = "Speed"
  const speedSlider = document.createElement("input")
  speedSlider.type = "range"
  speedSlider.min = "30"
  speedSlider.max = "1000"
  speedSlider.value = "150"
  speedSlider.addEventListener("input", () => {
    callbacks.onSpeedChange(Number(speedSlider.value))
  })

  // Play/Pause
  const playBtn = document.createElement("button")
  playBtn.id = "play-btn"
  playBtn.textContent = "Play"
  playBtn.addEventListener("click", callbacks.onPlayPause)

  // Step
  const stepBtn = document.createElement("button")
  stepBtn.textContent = "Step"
  stepBtn.addEventListener("click", callbacks.onStep)

  // Capture rate
  const captureSelect = document.createElement("select")
  captureSelect.id = "capture-select"
  for (const n of CAPTURE_RATES) {
    const opt = document.createElement("option")
    opt.value = String(n)
    opt.textContent = `Every ${n} gen`
    if (n === 10) opt.selected = true
    captureSelect.appendChild(opt)
  }
  captureSelect.addEventListener("change", () => {
    callbacks.onCaptureRateChange(Number(captureSelect.value))
  })

  // Reset
  const resetBtn = document.createElement("button")
  resetBtn.textContent = "Reset"
  resetBtn.addEventListener("click", callbacks.onReset)

  container.append(
    patternSelect, speedLabel, speedSlider, playBtn, stepBtn, captureSelect, resetBtn
  )

  return {
    setPlaying(playing: boolean) {
      playBtn.textContent = playing ? "Pause" : "Play"
      playBtn.classList.toggle("active", playing)
    },
    getPattern(): SeedPattern {
      return patternSelect.value as SeedPattern
    },
    getSpeed(): number {
      return Number(speedSlider.value)
    },
  }
}
