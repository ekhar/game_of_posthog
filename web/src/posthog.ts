import type { GenerationDiff } from "@game/types"
import { getPersona } from "@game/personas"

const POSTHOG_KEY = import.meta.env.VITE_POSTHOG_KEY
const POSTHOG_HOST = import.meta.env.VITE_POSTHOG_HOST

// --- Data pools (same as src/posthog.ts) ---
const REFERRERS: Record<string, string> = {
  google: "https://www.google.com/",
  hackernews: "https://news.ycombinator.com/",
  twitter: "https://twitter.com/",
  referral: "https://friend.dev/invite",
  direct: "",
  producthunt: "https://www.producthunt.com/",
  blog: "https://blog.cellularlife.io/",
  conference: "https://conwayconf.dev/",
}

const FEATURES = [
  "create_dashboard", "run_query", "view_recording", "set_alert",
  "create_experiment", "export_csv", "invite_teammate", "create_notebook",
  "view_funnel", "edit_cohort",
]

const PAGES = [
  "/dashboard", "/insights", "/recordings", "/feature-flags",
  "/experiments", "/surveys", "/data-management", "/settings",
  "/billing", "/notebooks",
]

const CHURN_REASONS = [
  "loneliness", "overcrowding", "too_expensive",
  "missing_feature", "competitor", "no_longer_needed",
]

const RANDOM_ERRORS = [
  "TypeError: Cannot read property 'alive' of undefined",
  "404 Not Found: /dashboard/insights/{generation}",
  "RangeError: Maximum neighbor count exceeded at position ({x},{y})",
  "ENOLIFE: cell process terminated unexpectedly",
  "ConnectionError: Lost connection to neighboring cells",
  "TimeoutError: Generation computation exceeded 30s limit",
  "OutOfMemoryError: Too many neighbors to process",
]

const SURVEY_RESPONSES = [
  "Great product, terrible life expectancy",
  "I was alive for 1 generation. Would not recommend.",
  "My neighbors moved away and I got lonely",
  "Too crowded. Couldn't breathe. 1 star.",
  "Loved the neighborhood at first, then everyone died",
  "I'd rate my life a 3/10. Too short.",
  "The onboarding was great but then I immediately ceased to exist",
  "Wish there was a 'don't die' feature flag",
  "Born, saw dashboard, died. Classic.",
  "I blame the algorithm",
]

const FLAG_NAMES = [
  "premium-dashboards", "new-onboarding-flow", "dark-mode",
  "ai-insights-beta", "recording-auto-capture", "survey-targeting-v2",
  "experiment-holdout-group",
]

export interface CaptureStats {
  born: number
  survived: number
  died: number
  errors: number
  surveys: number
  totalEvents: number
}

export interface CaptureClient {
  captureEveryNthGen: number
  maxEventsPerSession: number
  totalEventsCaptured: number
  captureGeneration(
    diff: GenerationDiff,
    generation: number,
    gridId: string,
    gridWidth: number,
    lifespans: Map<string, number>,
    birthCounts: Map<string, number>,
    seedPattern: string
  ): Promise<CaptureStats | null>
  shouldCapture(generation: number): boolean
  isBudgetExhausted(): boolean
}

export function createCaptureClient(): CaptureClient {
  let totalEventsCaptured = 0

  const client: CaptureClient = {
    captureEveryNthGen: 10,
    maxEventsPerSession: 50_000,

    get totalEventsCaptured() {
      return totalEventsCaptured
    },

    shouldCapture(generation: number): boolean {
      if (totalEventsCaptured >= client.maxEventsPerSession) return false
      return generation % client.captureEveryNthGen === 0
    },

    isBudgetExhausted(): boolean {
      return totalEventsCaptured >= client.maxEventsPerSession
    },

    async captureGeneration(
      diff: GenerationDiff,
      generation: number,
      gridId: string,
      gridWidth: number,
      lifespans: Map<string, number>,
      birthCounts: Map<string, number>,
      seedPattern: string
    ): Promise<CaptureStats | null> {
      if (!client.shouldCapture(generation)) return null

      const batch: any[] = []
      let errors = 0
      let surveys = 0
      const identifiedCompanies = new Set<string>()

      // --- Born cells: $pageview + user_signed_up ---
      for (const cell of diff.born) {
        const p = getPersona(cell.x, cell.y)
        const isFirstBirth = (birthCounts.get(`${cell.x},${cell.y}`) || 1) === 1

        if (isFirstBirth && !identifiedCompanies.has(p.companyId)) {
          identifiedCompanies.add(p.companyId)
          batch.push({
            event: "$groupidentify",
            distinct_id: p.distinctId,
            properties: {
              $group_type: "company",
              $group_key: p.companyId,
              $group_set: { name: p.company, industry: "Technology", plan: "enterprise" },
            },
          })
        }

        batch.push({
          event: "$pageview",
          distinct_id: p.distinctId,
          properties: {
            $groups: { company: p.companyId },
            $current_url: "https://app.cellularlife.io/",
            $referrer: REFERRERS[p.signupSource] || "",
            $browser: p.browser,
            $os: p.os,
            $geoip_country_code: p.countryCode,
            $ip: p.ip,
            generation,
            grid_id: gridId,
            seed_pattern: seedPattern,
            $set: {
              plan: p.plan,
              browser: p.browser,
              os: p.os,
              last_seen_generation: generation,
              company: p.company,
            },
            ...(isFirstBirth
              ? {
                  $set_once: {
                    name: p.name,
                    email: p.email,
                    initial_plan: p.plan,
                    signup_source: p.signupSource,
                    created_at: new Date().toISOString(),
                  },
                }
              : {}),
          },
        })

        batch.push({
          event: "user_signed_up",
          distinct_id: p.distinctId,
          properties: {
            $groups: { company: p.companyId },
            plan_selected: p.plan,
            signup_source: p.signupSource,
            $current_url: "https://app.cellularlife.io/welcome",
            generation,
            grid_id: gridId,
            seed_pattern: seedPattern,
          },
        })

        // Born cells also get feature flags
        const idx = cell.y * gridWidth + cell.x
        batch.push({
          event: "$feature_flag_called",
          distinct_id: p.distinctId,
          properties: {
            $groups: { company: p.companyId },
            $feature_flag: FLAG_NAMES[(idx + generation) % FLAG_NAMES.length],
            $feature_flag_response: idx % 3 === 0,
            generation,
            grid_id: gridId,
            seed_pattern: seedPattern,
          },
        })
      }

      // --- Survived cells ---
      for (const cell of diff.survived) {
        const p = getPersona(cell.x, cell.y)
        const idx = cell.y * gridWidth + cell.x
        const lifespan = lifespans.get(`${cell.x},${cell.y}`) || 1

        batch.push({
          event: "feature_used",
          distinct_id: p.distinctId,
          properties: {
            $groups: { company: p.companyId },
            feature_name: FEATURES[(idx + generation) % FEATURES.length],
            $current_url: `https://app.cellularlife.io${PAGES[(idx + generation) % PAGES.length]}`,
            session_duration: lifespan * 30,
            generation,
            grid_id: gridId,
            seed_pattern: seedPattern,
            $set: { last_seen_generation: generation },
          },
        })

        // ~5% get a random error
        if ((idx * 17 + generation * 13) % 100 < 5) {
          const errMsg = RANDOM_ERRORS[(idx + generation) % RANDOM_ERRORS.length]
            .replace("{generation}", String(generation))
            .replace("{x}", String(cell.x))
            .replace("{y}", String(cell.y))
          batch.push({
            event: "$exception",
            distinct_id: p.distinctId,
            properties: {
              $groups: { company: p.companyId },
              $exception_message: errMsg,
              $exception_type: errMsg.split(":")[0],
              $exception_list: [{ type: errMsg.split(":")[0], value: errMsg, mechanism: { handled: false } }],
              $current_url: `https://app.cellularlife.io${PAGES[(idx + generation) % PAGES.length]}`,
              generation,
              grid_id: gridId,
              seed_pattern: seedPattern,
            },
          })
          errors++
        }

        // Feature flag
        batch.push({
          event: "$feature_flag_called",
          distinct_id: p.distinctId,
          properties: {
            $groups: { company: p.companyId },
            $feature_flag: FLAG_NAMES[(idx + generation) % FLAG_NAMES.length],
            $feature_flag_response: idx % 3 === 0,
            generation,
            grid_id: gridId,
            seed_pattern: seedPattern,
          },
        })
      }

      // --- Died cells ---
      for (const cell of diff.died) {
        const p = getPersona(cell.x, cell.y)
        const idx = cell.y * gridWidth + cell.x
        const lifespan = lifespans.get(`${cell.x},${cell.y}`) || 0

        batch.push({
          event: "user_churned",
          distinct_id: p.distinctId,
          properties: {
            $groups: { company: p.companyId },
            churn_reason: CHURN_REASONS[(idx + generation) % CHURN_REASONS.length],
            generations_alive: lifespan,
            plan_at_churn: p.plan,
            $current_url: "https://app.cellularlife.io/settings/billing",
            generation,
            grid_id: gridId,
            seed_pattern: seedPattern,
          },
        })

        // ~25% of died cells get an exception
        if ((idx * 17 + generation * 11) % 100 < 25) {
          const neighborCount = (idx + generation) % 4
          batch.push({
            event: "$exception",
            distinct_id: p.distinctId,
            properties: {
              $groups: { company: p.companyId },
              $exception_message: `Fatal: Process killed - insufficient neighbors (had ${neighborCount}, needed 2-3)`,
              $exception_type: "FatalError",
              $exception_list: [{
                type: "FatalError",
                value: `Fatal: Process killed - insufficient neighbors (had ${neighborCount}, needed 2-3)`,
                mechanism: { handled: false },
              }],
              $current_url: "https://app.cellularlife.io/settings/billing",
              generation,
              grid_id: gridId,
              seed_pattern: seedPattern,
            },
          })
          errors++
        }

        // ~5% get exit survey
        if ((idx * 23 + generation * 7) % 100 < 5) {
          batch.push({
            event: "survey sent",
            distinct_id: p.distinctId,
            properties: {
              $groups: { company: p.companyId },
              $survey_id: "exit-survey-001",
              $survey_name: "Why did you leave?",
              $survey_response: SURVEY_RESPONSES[(idx + generation) % SURVEY_RESPONSES.length],
              generation,
              grid_id: gridId,
              seed_pattern: seedPattern,
            },
          })
          surveys++
        }
      }

      totalEventsCaptured += batch.length

      // Add timestamps and API key to each event
      const now = new Date().toISOString()
      const events = batch.map(e => ({
        ...e,
        timestamp: now,
        properties: {
          ...e.properties,
          $lib: "game-of-posthog-web",
        },
      }))

      // Send batch
      try {
        await fetch(`${POSTHOG_HOST}/batch/`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            api_key: POSTHOG_KEY,
            batch: events,
          }),
        })
      } catch (err) {
        console.warn("PostHog batch send failed:", err)
      }

      return {
        born: diff.born.length,
        survived: diff.survived.length,
        died: diff.died.length,
        errors,
        surveys,
        totalEvents: batch.length,
      }
    },
  }

  return client
}
