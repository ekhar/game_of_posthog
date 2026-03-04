import type { CellPersona } from "./types.js"
import { GRID_WIDTH, GRID_HEIGHT } from "./types.js"

const NAMES = [
  "Ada Lovelace", "Grace Hopper", "Alan Turing", "John Conway",
  "Margaret Hamilton", "Linus Torvalds", "Tim Berners-Lee", "Barbara Liskov",
  "Donald Knuth", "Hedy Lamarr", "Claude Shannon", "Katherine Johnson",
  "Dennis Ritchie", "Radia Perlman", "Vint Cerf", "Frances Allen",
  "Edsger Dijkstra", "Lynn Conway", "Ken Thompson", "Fei-Fei Li",
  "John von Neumann", "Maryam Mirzakhani", "Niklaus Wirth", "Shafi Goldwasser",
]

const BROWSERS = ["Chrome", "Chrome", "Chrome", "Chrome", "Chrome",
  "Chrome", "Chrome", "Chrome", "Chrome", "Chrome",  // 50%
  "Firefox", "Firefox", "Firefox", "Firefox",          // 20%
  "Safari", "Safari", "Safari", "Safari",              // 20%
  "Arc",                                               // 5%
  "Edge",                                              // 5%
]

const OPERATING_SYSTEMS = [
  "macOS", "macOS", "macOS", "macOS", "macOS", "macOS", "macOS", "macOS",  // 40%
  "Windows", "Windows", "Windows", "Windows", "Windows", "Windows",        // 30%
  "Linux", "Linux", "Linux",                                               // 15%
  "iOS", "iOS",                                                            // 10%
  "Android",                                                               // 5%
]

const COUNTRIES: [string, string][] = [
  ["United States", "US"], ["United States", "US"], ["United States", "US"], ["United States", "US"],
  ["United Kingdom", "GB"], ["United Kingdom", "GB"],
  ["Germany", "DE"], ["Germany", "DE"],
  ["France", "FR"],
  ["Canada", "CA"],
  ["Australia", "AU"],
  ["Netherlands", "NL"],
  ["Sweden", "SE"],
  ["Japan", "JP"],
  ["Brazil", "BR"],
  ["India", "IN"],
]

const PLANS: CellPersona["plan"][] = [
  "free", "free", "free", "free", "free", "free",         // 60%
  "free", "free", "free", "free", "free", "free",
  "starter", "starter", "starter", "starter",              // 20%
  "growth", "growth", "growth",                            // 15%
  "enterprise",                                            // 5%
]

const SIGNUP_SOURCES = [
  "google", "google", "google",
  "hackernews", "hackernews",
  "twitter", "twitter",
  "referral", "referral",
  "direct", "direct",
  "producthunt",
  "blog",
  "conference",
]

const COMPANIES: [string, string][] = [
  ["NorthWest Labs", "northwest"],
  ["NorthEast Systems", "northeast"],
  ["SouthWest Digital", "southwest"],
  ["SouthEast AI", "southeast"],
]

function pickDeterministic<T>(pool: T[], idx: number): T {
  return pool[idx % pool.length]
}

function generateName(idx: number): string {
  if (idx < NAMES.length) return NAMES[idx]
  const firsts = ["Alex", "Sam", "Jordan", "Taylor", "Morgan", "Casey", "Riley", "Quinn"]
  const lasts = ["Chen", "Smith", "Patel", "Kim", "Mueller", "Silva", "Tanaka", "Berg"]
  return `${pickDeterministic(firsts, idx)} ${pickDeterministic(lasts, Math.floor(idx / firsts.length))}`
}

function generateEmail(name: string, idx: number): string {
  const domains = ["cellcorp.io", "gridmail.dev", "conway.tech", "automata.co"]
  const local = name.toLowerCase().replace(/\s+/g, ".")
  return `${local}@${pickDeterministic(domains, idx)}`
}

function generateIP(idx: number): string {
  return `${100 + (idx >> 6)}.${(idx * 7) % 256}.${(idx * 13) % 256}.${(idx * 31) % 256}`
}

function getCompany(x: number, y: number): [string, string] {
  const halfW = GRID_WIDTH / 2
  const halfH = GRID_HEIGHT / 2
  if (x < halfW && y < halfH) return COMPANIES[0]
  if (x >= halfW && y < halfH) return COMPANIES[1]
  if (x < halfW && y >= halfH) return COMPANIES[2]
  return COMPANIES[3]
}

const personaCache = new Map<number, CellPersona>()

export function getPersona(x: number, y: number): CellPersona {
  const idx = y * GRID_WIDTH + x
  const cached = personaCache.get(idx)
  if (cached) return cached

  const name = generateName(idx)
  const [country, countryCode] = pickDeterministic(COUNTRIES, idx * 3 + 1)
  const [company, companyId] = getCompany(x, y)

  const persona: CellPersona = {
    distinctId: `user_${x}_${y}`,
    name,
    email: generateEmail(name, idx),
    browser: pickDeterministic(BROWSERS, idx * 3 + 7),
    os: pickDeterministic(OPERATING_SYSTEMS, idx * 5 + 3),
    country,
    countryCode,
    plan: pickDeterministic(PLANS, idx * 7 + 11),
    signupSource: pickDeterministic(SIGNUP_SOURCES, idx * 11 + 5),
    ip: generateIP(idx),
    company,
    companyId,
  }

  personaCache.set(idx, persona)
  return persona
}
