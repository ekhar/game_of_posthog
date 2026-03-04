# Game of PostHog

Conway's Game of Life where every cell is a simulated user sending real analytics events to [PostHog](https://posthog.com). Watch signups, feature usage, errors, churn, and surveys flow through embedded dashboards — all driven by cellular automata.

## How it works

Each cell on an 80x80 grid has a deterministic persona (name, email, browser, OS, country, company, plan). As the simulation runs, cell lifecycle maps to product analytics:

| Cell state | Events sent |
|---|---|
| **Born** | `user_signed_up`, `$pageview`, `$feature_flag_called` |
| **Alive** | `feature_used`, `$feature_flag_called`, ~5% `$exception` |
| **Died** | `user_churned`, ~25% `$exception`, ~5% `survey sent` |

Events are batched and sent to PostHog's `/batch/` API. Six embedded dashboards (Trends, Funnel, Errors, Surveys, Flags, Lifecycle) update live, filtered to each simulation session via a unique `grid_id`.

## Seed patterns

- **Acorn** — 7 cells that explode into thousands of generations
- **R-pentomino** — classic methuselah, 1103 generations
- **Gosper Gun** — infinite growth, streams gliders
- **Diehard** — dies after exactly 130 generations
- **Lidka** — longest-running known methuselah from 7 cells (~29k gens)
- **Random** — 30% fill

## Setup

```bash
npm install
```

Create a `.env` file:

```
POSTHOG_HOST=https://us.i.posthog.com
POSTHOG_API_HOST=https://us.posthog.com
POSTHOG_PROJECT_API_KEY=phc_your_project_key
POSTHOG_PERSONAL_API_KEY=phx_your_personal_key
POSTHOG_PROJECT_ID=12345
VITE_POSTHOG_KEY=phc_your_project_key
VITE_POSTHOG_HOST=https://us.i.posthog.com
```

- `VITE_POSTHOG_KEY` / `VITE_POSTHOG_HOST` — client-side event ingestion (safe to expose)
- `POSTHOG_PERSONAL_API_KEY` / `POSTHOG_PROJECT_ID` — server-side only, used by the API proxy to update insight filters

## Development

```bash
npm run dev
```

The Vite dev server includes a proxy plugin that handles `POST /api/insights/:id` requests, forwarding them to the PostHog API with the personal key server-side. The client never sees the personal API key.

## Deploy to Vercel

1. Push to GitHub
2. Connect the repo in the [Vercel dashboard](https://vercel.com)
3. Add `POSTHOG_PERSONAL_API_KEY` and `POSTHOG_PROJECT_ID` as environment variables in project settings

The `vercel.json` configures the build and routes. A serverless function at `api/insights/[id].ts` handles the API proxy in production.

## Controls

- **Pattern** — select a seed pattern from the dropdown
- **Speed** — slider controls tick interval (30ms–1000ms)
- **Play/Pause** — start/stop auto-play
- **Step** — advance one generation manually
- **Capture rate** — send events every Nth generation (1, 5, 10, or 25)
- **Reset** — re-seed the grid

## Architecture

```
src/
  game.ts        — Game of Life engine (tick, seed patterns, diff computation)
  personas.ts    — deterministic user persona generation per cell
  types.ts       — shared types (Cell, GameState, SeedPattern, etc.)

web/
  index.html     — single-page app shell
  src/
    main.ts      — wires game engine to UI, rendering, and analytics
    grid.ts      — canvas renderer with age-based color gradient
    posthog.ts   — event capture client (batched /batch/ API calls)
    dashboards.ts — embedded PostHog dashboard tabs with auto-refresh
    controls.ts  — UI controls (pattern, speed, play/pause, capture rate)
    feed.ts      — live event feed display

api/
  insights/
    [id].ts      — Vercel serverless function (API proxy for insight updates)
```
