import { modelKey } from '../math/hitTables'
import { getProRoute } from '../math/proRoutes'
import { TABLE_SAMPLES, compareRoutes, createRouteMemos } from '../math/recommend'
import type { ThrowModel } from '../shared/types/darts'

/**
 * Personal checkout cheatsheet: every 3-dart finish (2–170) with the player's
 * route and the pro route, both scored with the player's learned accuracy.
 * Built once per model and stored locally, so the sheet is instant and stable.
 */

export interface SheetEntry {
  score: number
  route: string[]
  routeProb: number
  pro: string[]
  proProb: number
  sameAsPro: boolean
}

export interface CheatsheetV1 {
  version: 1
  modelKey: string
  builtAt: string
  entries: SheetEntry[]
}

export interface SheetGroup {
  id: string
  label: string
  min: number
  max: number
}

/** Common finish bands. */
export const SHEET_GROUPS: SheetGroup[] = [
  { id: 'low', label: '2–40', min: 2, max: 40 },
  { id: 'mid', label: '41–60', min: 41, max: 60 },
  { id: 'two', label: '61–100', min: 61, max: 100 },
  { id: 'big', label: '101–130', min: 101, max: 130 },
  { id: 'max', label: '131–170', min: 131, max: 170 },
]

export type SheetFilter = 'all' | 'differs' | (typeof SHEET_GROUPS)[number]['id']

export function sheetKeyFor(model: ThrowModel): string {
  // Rounded so tiny model refits don't force a rebuild.
  const rounded = {
    sigmaMm: Math.round(model.sigmaMm * 2) / 2,
    biasMm: { x: Math.round(model.biasMm.x), y: Math.round(model.biasMm.y) },
  }
  return modelKey(rounded, TABLE_SAMPLES)
}

export function finishableScores(): number[] {
  const out: number[] = []
  for (let s = 2; s <= 170; s++) if (getProRoute(s, 3)) out.push(s)
  return out
}

export function buildCheatsheet(model: ThrowModel, now = new Date()): CheatsheetV1 {
  const memos = createRouteMemos()
  const entries: SheetEntry[] = finishableScores().map((score) => {
    const c = compareRoutes(score, 3, model, memos)
    return {
      score,
      route: c.personal.labels,
      routeProb: c.personal.finishProb,
      pro: c.pro?.labels ?? [],
      proProb: c.pro?.finishProb ?? 0,
      sameAsPro: c.sameAsPro,
    }
  })
  return { version: 1, modelKey: sheetKeyFor(model), builtAt: now.toISOString(), entries }
}

export function filterEntries(entries: SheetEntry[], filter: SheetFilter): SheetEntry[] {
  if (filter === 'all') return entries
  if (filter === 'differs') return entries.filter((e) => !e.sameAsPro)
  const g = SHEET_GROUPS.find((x) => x.id === filter)
  return g ? entries.filter((e) => e.score >= g.min && e.score <= g.max) : entries
}

export type SheetSort = 'score' | 'pct'

/** Highest finish chance first; ties go to the higher score (the better leave to powerscore towards). */
export function sortByPct(entries: SheetEntry[]): SheetEntry[] {
  return [...entries].sort((a, b) => b.routeProb - a.routeProb || b.score - a.score)
}

export function groupEntries(entries: SheetEntry[]): { group: SheetGroup; entries: SheetEntry[] }[] {
  return SHEET_GROUPS
    .map((group) => ({ group, entries: entries.filter((e) => e.score >= group.min && e.score <= group.max) }))
    .filter((g) => g.entries.length > 0)
}
