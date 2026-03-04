import type { CaptureStats } from "./posthog"

const MAX_ENTRIES = 200

function span(className: string, text: string): HTMLSpanElement {
  const el = document.createElement("span")
  el.className = className
  el.textContent = text
  return el
}

export function initFeed() {
  const feedEl = document.getElementById("feed")!

  function addEntry(generation: number, stats: CaptureStats | null) {
    const el = document.createElement("div")
    el.className = `feed-entry${stats ? "" : " dimmed"}`

    el.appendChild(span("gen", `Gen ${String(generation).padStart(4)}`))

    if (stats) {
      el.appendChild(span("signup", ` +${stats.born}`))
      el.appendChild(document.createTextNode(" "))
      el.appendChild(span("active", `${stats.survived} active`))
      el.appendChild(document.createTextNode(" "))
      el.appendChild(span("churned", `-${stats.died}`))
      el.appendChild(document.createTextNode(" "))
      el.appendChild(span("errors", `${stats.errors} err`))
      el.appendChild(document.createTextNode(" "))
      el.appendChild(span("surveys", `${stats.surveys} srv`))
      el.appendChild(document.createTextNode(" "))
      el.appendChild(span("count", `[${stats.totalEvents} events]`))
    } else {
      el.appendChild(document.createTextNode(" "))
      el.appendChild(span("count", "skipped (rate limited)"))
    }

    feedEl.prepend(el)

    // Trim old entries
    while (feedEl.children.length > MAX_ENTRIES) {
      feedEl.removeChild(feedEl.lastChild!)
    }
  }

  function clear() {
    while (feedEl.firstChild) {
      feedEl.removeChild(feedEl.firstChild)
    }
  }

  return { addEntry, clear }
}
