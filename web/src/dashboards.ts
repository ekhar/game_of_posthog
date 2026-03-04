interface DashboardTab {
  label: string
  insightId: number
  embedToken: string
  // Base query source (without grid_id filter) — we patch this per session
  baseSource: Record<string, any>
}

const TABS: DashboardTab[] = [
  {
    label: "Trends",
    insightId: 7169862,
    embedToken: "Ns3dBfR-FO_Ibg39XWnznyKHQRQHxw",
    baseSource: {
      kind: "TrendsQuery",
      series: [
        { kind: "EventsNode", event: "user_signed_up", custom_name: "Signups", math: "total" },
        { kind: "EventsNode", event: "feature_used", custom_name: "Feature Used", math: "total" },
        { kind: "EventsNode", event: "user_churned", custom_name: "Churned", math: "total" },
        { kind: "EventsNode", event: "$exception", custom_name: "Errors", math: "total" },
      ],
      dateRange: { date_from: "-7d" },
      interval: "day",
      trendsFilter: { display: "ActionsLineGraph", showLegend: true },
    },
  },
  {
    label: "Funnel",
    insightId: 7169864,
    embedToken: "taUBYoOCaPd0l8BISNiwPPs_5v4QLQ",
    baseSource: {
      kind: "FunnelsQuery",
      series: [
        { kind: "EventsNode", event: "user_signed_up", custom_name: "Signed Up" },
        { kind: "EventsNode", event: "feature_used", custom_name: "Used Feature" },
        { kind: "EventsNode", event: "user_churned", custom_name: "Churned" },
      ],
      dateRange: { date_from: "-7d" },
      funnelsFilter: { funnelVizType: "steps", funnelOrderType: "unordered", funnelWindowInterval: 1, funnelWindowIntervalUnit: "day" },
    },
  },
  {
    label: "Errors",
    insightId: 7169865,
    embedToken: "BlOFp6-xd7jvqjXVbikGbstlERzHBA",
    baseSource: {
      kind: "TrendsQuery",
      series: [{ kind: "EventsNode", event: "$exception", custom_name: "Exceptions", math: "total" }],
      dateRange: { date_from: "-7d" },
      interval: "day",
      breakdownFilter: { breakdown: "$exception_type", breakdown_type: "event" },
      trendsFilter: { display: "ActionsBarValue", showLegend: true },
    },
  },
  {
    label: "Surveys",
    insightId: 7169866,
    embedToken: "ZuqhXuSc0KrdJCBRU7CSm1cyuNaDkQ",
    baseSource: {
      kind: "TrendsQuery",
      series: [{ kind: "EventsNode", event: "survey sent", custom_name: "Survey Responses", math: "total" }],
      dateRange: { date_from: "-7d" },
      interval: "day",
      breakdownFilter: { breakdown: "$survey_response", breakdown_type: "event" },
      trendsFilter: { display: "ActionsBarValue", showLegend: true },
    },
  },
  {
    label: "Flags",
    insightId: 7169868,
    embedToken: "on6vro6xIalQk6NhAU0dnq_5eqm0dA",
    baseSource: {
      kind: "TrendsQuery",
      series: [{ kind: "EventsNode", event: "$feature_flag_called", custom_name: "Flag Called", math: "total" }],
      dateRange: { date_from: "-7d" },
      interval: "day",
      breakdownFilter: { breakdown: "$feature_flag", breakdown_type: "event" },
      trendsFilter: { display: "ActionsBarValue", showLegend: true },
    },
  },
  {
    label: "Lifecycle",
    insightId: 7169869,
    embedToken: "4p8WUc4hzIK-NeCKyc1-9LeQbLbNFg",
    baseSource: {
      kind: "TrendsQuery",
      series: [{ kind: "EventsNode", event: "feature_used", custom_name: "Active Users", math: "dau" }],
      dateRange: { date_from: "-7d" },
      interval: "day",
      trendsFilter: { display: "ActionsLineGraph", showLegend: true },
    },
  },
]

const REFRESH_INTERVAL = 5_000

function embedUrl(token: string): string {
  return `https://us.posthog.com/embedded/${token}?_t=${Date.now()}`
}

async function updateInsightFilter(tab: DashboardTab, gridId: string): Promise<void> {
  const source = {
    ...tab.baseSource,
    properties: [{ key: "grid_id", value: gridId, operator: "exact", type: "event" }],
  }
  try {
    await fetch(`/api/insights/${tab.insightId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ query: { kind: "InsightVizNode", source } }),
    })
  } catch (err) {
    console.warn(`Failed to update insight ${tab.label}:`, err)
  }
}

export function initDashboards() {
  const tabsEl = document.getElementById("dashboard-tabs")!
  const iframe = document.getElementById("dashboard-iframe") as HTMLIFrameElement
  const placeholder = document.getElementById("dashboard-placeholder")!
  let activeTab = -1
  let refreshTimer: ReturnType<typeof setInterval> | null = null
  let sessionReady = false

  for (let i = 0; i < TABS.length; i++) {
    const btn = document.createElement("button")
    btn.textContent = TABS[i].label
    btn.addEventListener("click", () => selectTab(i))
    tabsEl.appendChild(btn)
  }

  function selectTab(index: number) {
    activeTab = index
    const buttons = tabsEl.querySelectorAll("button")
    buttons.forEach((b, i) => b.classList.toggle("active", i === index))

    if (!sessionReady) {
      // Don't load iframe until filterToSession has completed
      iframe.style.display = "none"
      placeholder.style.display = "flex"
      placeholder.textContent = "Press Play to start the simulation and load dashboards."
      return
    }

    placeholder.style.display = "none"
    iframe.style.display = "block"
    iframe.src = embedUrl(TABS[index].embedToken)
  }

  async function filterToSession(gridId: string) {
    sessionReady = false
    await Promise.all(TABS.map(tab => updateInsightFilter(tab, gridId)))
    sessionReady = true
    // Reload active tab with fresh filter
    if (activeTab >= 0) {
      placeholder.style.display = "none"
      iframe.style.display = "block"
      iframe.src = embedUrl(TABS[activeTab].embedToken)
    }
  }

  function startAutoRefresh() {
    stopAutoRefresh()
    refreshTimer = setInterval(() => {
      if (activeTab >= 0 && sessionReady) {
        iframe.src = embedUrl(TABS[activeTab].embedToken)
      }
    }, REFRESH_INTERVAL)
  }

  function stopAutoRefresh() {
    if (refreshTimer) {
      clearInterval(refreshTimer)
      refreshTimer = null
    }
  }

  return { startAutoRefresh, stopAutoRefresh, selectTab, filterToSession }
}
