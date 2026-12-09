import { createDefaultProfile } from '../profile'
import type { MatchSample, PlayerModel, ProfileV1 } from '../types/profile'
import type { MatchHistoryEntry, MatchState } from '../types/game'
import type { CheatsheetV1, SheetFilter } from '../../cheatsheet/cheatsheet'

const PROFILE_KEY = 'outshot.profile.v1'
const SETTINGS_KEY = 'outshot.settings.v1'
const LEGACY_SETTINGS_KEY = 'outshot.settings.v1' // old MVP shape; migrate best-effort
const MATCH_KEY = 'outshot.match.v1'
const MATCH_HISTORY_KEY = 'outshot.matchHistory.v1'
const MATCH_COUNTED_KEY = 'outshot.matchCounted.v1'

/**
 * Storage schema (all versioned, all client-side):
 *   outshot.profile.v1       ProfileV1: accuracy model, baseline + match learning samples
 *   outshot.settings.v1      AppSettingsV1: welcome seen, matches played
 *   outshot.match.v1         MatchState: the in-progress match (resume after reload)
 *   outshot.matchHistory.v1  MatchHistoryEntry[]: last 20 completed matches
 *   outshot.matchCounted.v1  string[]: match ids already counted (idempotency)
 *   outshot.cheatsheet.v1    StoredCheatsheetV1: built routes + chosen filter
 * Every loader validates and falls back to a safe default on missing/corrupt data.
 */
export const STORAGE_KEYS = [
  PROFILE_KEY, SETTINGS_KEY, MATCH_KEY, MATCH_HISTORY_KEY, MATCH_COUNTED_KEY, 'outshot.cheatsheet.v1',
] as const

/** Write without crashing the app when storage is full or unavailable (private mode). */
function safeSet(key: string, value: unknown): boolean {
  try {
    localStorage.setItem(key, JSON.stringify(value))
    return true
  } catch {
    return false
  }
}

/** Remove every Outshot key (Settings → Reset all data). */
export function resetAllData(): void {
  for (const key of STORAGE_KEYS) {
    try { localStorage.removeItem(key) } catch { /* ignore */ }
  }
}

export function isMatchCounted(matchId: string): boolean {
  try {
    const arr = JSON.parse(localStorage.getItem(MATCH_COUNTED_KEY) ?? '[]') as unknown
    return Array.isArray(arr) && arr.includes(matchId)
  } catch {
    return false
  }
}

export function markMatchCounted(matchId: string): void {
  let list: string[] = []
  try {
    const arr = JSON.parse(localStorage.getItem(MATCH_COUNTED_KEY) ?? '[]') as unknown
    if (Array.isArray(arr)) list = arr.filter((x): x is string => typeof x === 'string')
  } catch { /* corrupt: start over */ }
  if (!list.includes(matchId)) list.push(matchId)
  safeSet(MATCH_COUNTED_KEY, list.slice(-50))
}

export interface AppSettingsV1 {
  version: 1
  hasSeenWelcome: boolean
  matchesPlayed: number
}

export const DEFAULT_SETTINGS: AppSettingsV1 = {
  version: 1,
  hasSeenWelcome: false,
  matchesPlayed: 0,
}

export function loadProfile(): ProfileV1 {
  try {
    const raw = localStorage.getItem(PROFILE_KEY)
    if (!raw) return migrateLegacyOrDefault()
    const parsed = JSON.parse(raw) as unknown
    const validated = validateProfile(parsed)
    return validated ?? migrateLegacyOrDefault()
  } catch {
    return migrateLegacyOrDefault()
  }
}

export function saveProfile(profile: ProfileV1): void {
  safeSet(PROFILE_KEY, profile)
}

export function resetProfile(): ProfileV1 {
  const fresh = createDefaultProfile()
  saveProfile(fresh)
  return fresh
}

export function loadSettings(): AppSettingsV1 {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (!raw) return { ...DEFAULT_SETTINGS }
    const parsed = JSON.parse(raw) as Partial<AppSettingsV1> & Record<string, unknown>
    // Distinguish new settings from old MVP settings shape.
    if (parsed.version === 1 && typeof parsed.hasSeenWelcome === 'boolean') {
      return {
        version: 1,
        hasSeenWelcome: parsed.hasSeenWelcome,
        matchesPlayed: clampInt(parsed.matchesPlayed, 0, 9999, 0),
      }
    }
    return { ...DEFAULT_SETTINGS }
  } catch {
    return { ...DEFAULT_SETTINGS }
  }
}

export function saveSettings(settings: AppSettingsV1): void {
  safeSet(SETTINGS_KEY, settings)
}

export function loadActiveMatch(): MatchState | null {
  try {
    const raw = localStorage.getItem(MATCH_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as unknown
    const valid = validateMatchState(parsed)
    if (!valid) clearActiveMatch() // corrupt or old shape: drop it rather than crash on resume
    return valid
  } catch {
    clearActiveMatch()
    return null
  }
}

export function saveActiveMatch(match: MatchState): void {
  safeSet(MATCH_KEY, match)
}

export function clearActiveMatch(): void {
  localStorage.removeItem(MATCH_KEY)
}

/* ---- Cheatsheet (built routes + chosen filter) ---- */
const CHEATSHEET_KEY = 'outshot.cheatsheet.v1'

export interface StoredCheatsheetV1 {
  sheet: CheatsheetV1 | null
  filter: SheetFilter
}

const SHEET_FILTERS: SheetFilter[] = ['all', 'differs', 'low', 'mid', 'two', 'big', 'max']

export function loadCheatsheet(): StoredCheatsheetV1 {
  const empty: StoredCheatsheetV1 = { sheet: null, filter: 'all' }
  try {
    const raw = localStorage.getItem(CHEATSHEET_KEY)
    if (!raw) return empty
    const p = JSON.parse(raw) as Record<string, unknown>
    const filter = SHEET_FILTERS.includes(p.filter as SheetFilter) ? (p.filter as SheetFilter) : 'all'
    const s = p.sheet as Record<string, unknown> | null
    const valid = !!s && s.version === 1 && typeof s.modelKey === 'string' && typeof s.builtAt === 'string'
      && Array.isArray(s.entries) && s.entries.every(isSheetEntry)
    return { sheet: valid ? (s as unknown as CheatsheetV1) : null, filter }
  } catch {
    return empty
  }
}

export function saveCheatsheet(data: StoredCheatsheetV1): void {
  safeSet(CHEATSHEET_KEY, data) // if storage is full, the sheet is simply rebuilt on demand
}

function isSheetEntry(v: unknown): boolean {
  const e = v as Record<string, unknown> | null
  return !!e && typeof e === 'object'
    && asNum(e.score) != null && asNum(e.routeProb) != null && asNum(e.proProb) != null
    && Array.isArray(e.route) && Array.isArray(e.pro) && typeof e.sameAsPro === 'boolean'
}

export function loadMatchHistory(): MatchHistoryEntry[] {
  try {
    const raw = localStorage.getItem(MATCH_HISTORY_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.filter(isMatchHistoryEntry).slice(-20)
  } catch {
    return []
  }
}

export function appendMatchHistory(entry: MatchHistoryEntry): void {
  const history = loadMatchHistory()
  history.push(entry)
  const trimmed = history.slice(-20)
  safeSet(MATCH_HISTORY_KEY, trimmed)
}

function isMatchHistoryEntry(value: unknown): value is MatchHistoryEntry {
  if (!value || typeof value !== 'object') return false
  const m = value as Record<string, unknown>
  return m.version === 1
    && typeof m.matchId === 'string'
    && typeof m.completedAt === 'string'
    && (m.winner === 'human' || m.winner === 'cpu')
    && Array.isArray(m.humanDartLog)
}

function validateMatchState(value: unknown): MatchState | null {
  if (!value || typeof value !== 'object') return null
  const m = value as Record<string, unknown>
  if (m.version !== 1) return null
  if (typeof m.matchId !== 'string') return null
  if (m.status !== 'setup' && m.status !== 'playing' && m.status !== 'complete') return null
  if (!m.leg || typeof m.leg !== 'object') return null
  if (!m.config || typeof m.config !== 'object') return null
  const leg = m.leg as Record<string, unknown>
  const config = m.config as Record<string, unknown>
  if (typeof leg.humanScore !== 'number' || typeof leg.cpuScore !== 'number') return null
  if (typeof leg.currentPlayer !== 'string') return null
  if (!['beginner', 'pub', 'experienced', 'pro'].includes(config.cpuLevel as string)) return null
  if (!inRange(leg.humanScore, 0, 501) || !inRange(leg.cpuScore, 0, 501)) return null
  if (leg.currentPlayer !== 'human' && leg.currentPlayer !== 'cpu') return null
  if (leg.winner !== null && leg.winner !== 'human' && leg.winner !== 'cpu') return null
  if (typeof leg.legId !== 'string' || !Array.isArray(m.humanDartLog)) return null
  const turn = leg.currentTurn as Record<string, unknown> | undefined
  if (!turn || !Array.isArray(turn.darts) || turn.darts.length > 3 || !inRange(turn.scoreBefore, 0, 501)) return null
  if (turn.player !== 'human' && turn.player !== 'cpu') return null
  for (const d of turn.darts as Record<string, unknown>[]) {
    const seg = d?.segment as Record<string, unknown> | undefined
    if (!seg || typeof seg.label !== 'string' || asNum(seg.score) == null || asNum(d.scoreAfter) == null) return null
  }
  // minimal structural validation; deeper validation is handled by game logic defaults
  return m as unknown as MatchState
}

function migrateLegacyOrDefault(): ProfileV1 {
  // Best-effort migration from old MVP settings {score,dartsLeft,model:{sigmaMm,biasMm}}.
  try {
    const raw = localStorage.getItem(LEGACY_SETTINGS_KEY)
    if (!raw) return createDefaultProfile()
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const model = parsed?.model as Record<string, unknown> | undefined
    const sigmaMm = asNum(model?.sigmaMm)
    const bias = model?.biasMm as Record<string, unknown> | undefined
    const bx = asNum(bias?.x)
    const by = asNum(bias?.y)
    // Only migrate when it looks like old MVP model data (has sigmaMm and no hasSeenWelcome).
    if (sigmaMm == null || typeof parsed.hasSeenWelcome === 'boolean') {
      return createDefaultProfile()
    }
    const base = createDefaultProfile()
    base.model = {
      ...base.model,
      sigmaMm: clamp(sigmaMm, 5, 90),
      biasMm: { x: clamp(bx ?? 0, -60, 60), y: clamp(by ?? 0, -60, 60) },
      sampleCount: 0,
      confidence: 'low',
      updatedAt: new Date().toISOString(),
    }
    return base
  } catch {
    return createDefaultProfile()
  }
}

function validateProfile(value: unknown): ProfileV1 | null {
  if (!value || typeof value !== 'object') return null
  const p = value as Record<string, unknown>
  if (p.version !== 1) return null

  const model = validateModel(p.model)
  if (!model) return null

  const samplesRaw = Array.isArray(p.baselineSamples) ? p.baselineSamples : []
  const baselineSamples = samplesRaw
    .map(validateSample)
    .filter((s): s is ProfileV1['baselineSamples'][number] => s !== null)

  const baselineTargetCount = clampInt(p.baselineTargetCount, 6, 60, 18)
  const baselineComplete = typeof p.baselineComplete === 'boolean'
    ? p.baselineComplete
    : baselineSamples.length >= baselineTargetCount

  return {
    version: 1,
    baselineComplete,
    baselineTargetCount,
    activeBaselineTargetId: typeof p.activeBaselineTargetId === 'string' ? p.activeBaselineTargetId : null,
    model,
    baselineSamples,
    matchSamples: (Array.isArray(p.matchSamples) ? p.matchSamples : []).filter(isMatchSample).slice(-MAX_MATCH_SAMPLES),
    learnedMatchIds: (Array.isArray(p.learnedMatchIds) ? p.learnedMatchIds : []).filter((x): x is string => typeof x === 'string').slice(-200),
    createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
    updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : new Date().toISOString(),
  }
}

export const MAX_MATCH_SAMPLES = 1500

function isPoint(v: unknown): boolean {
  const p = v as Record<string, unknown> | null
  return !!p && typeof p === 'object' && asNum(p.x) != null && asNum(p.y) != null
}

function isMatchSample(value: unknown): value is MatchSample {
  if (!value || typeof value !== 'object') return false
  const s = value as Record<string, unknown>
  const seg = s.actualSegment as Record<string, unknown> | undefined
  return typeof s.id === 'string'
    && typeof s.matchId === 'string'
    && (s.context === 'finish' || s.context === 'setup' || s.context === 'scoring')
    && typeof s.inferredAimId === 'string'
    && asNum(s.guessConfidence) != null
    && asNum(s.scoreBefore) != null
    && asNum(s.dartsLeft) != null
    && isPoint(s.aimPointMm) && isPoint(s.actualPointMm)
    && !!seg && typeof seg.label === 'string' && asNum(seg.score) != null
    && typeof s.hitIntended === 'boolean'
}

function validateModel(value: unknown): PlayerModel | null {
  if (!value || typeof value !== 'object') return null
  const m = value as Record<string, unknown>
  const bias = (m.biasMm && typeof m.biasMm === 'object') ? (m.biasMm as Record<string, unknown>) : {}
  const sigmaMm = asNum(m.sigmaMm)
  if (sigmaMm == null) return null
  const confidence = m.confidence === 'high' || m.confidence === 'medium' ? m.confidence : 'low'
  return {
    sigmaMm: clamp(sigmaMm, 5, 90),
    biasMm: { x: clamp(asNum(bias.x) ?? 0, -60, 60), y: clamp(asNum(bias.y) ?? 0, -60, 60) },
    sampleCount: clampInt(m.sampleCount, 0, 100000, 0),
    confidence,
    updatedAt: typeof m.updatedAt === 'string' ? m.updatedAt : new Date().toISOString(),
  }
}

function validateSample(value: unknown): ProfileV1['baselineSamples'][number] | null {
  if (!value || typeof value !== 'object') return null
  const s = value as Record<string, unknown>
  const seg = s.actualSegment as Record<string, unknown> | undefined
  const aim = s.suggestedPointMm as Record<string, unknown> | undefined
  const actual = s.actualPointMm as Record<string, unknown> | undefined
  if (!seg || !aim || !actual) return null
  if (typeof s.suggestedTargetId !== 'string' || typeof s.suggestedLabel !== 'string') return null
  if (typeof seg.label !== 'string' || typeof seg.ring !== 'string') return null
  const score = asNum(seg.score)
  const bed = asNum(seg.bed)
  const ax = asNum(aim.x); const ay = asNum(aim.y)
  const px = asNum(actual.x); const py = asNum(actual.y)
  if ([score, bed, ax, ay, px, py].some((n) => n == null)) return null
  return {
    id: typeof s.id === 'string' ? s.id : `s_${Math.random().toString(36).slice(2)}`,
    suggestedTargetId: s.suggestedTargetId,
    suggestedLabel: s.suggestedLabel,
    suggestedPointMm: { x: ax as number, y: ay as number },
    actualSegment: {
      bed: bed as number,
      ring: seg.ring as ProfileV1['baselineSamples'][number]['actualSegment']['ring'],
      score: score as number,
      isDouble: Boolean(seg.isDouble),
      isBull: Boolean(seg.isBull),
      label: seg.label,
    },
    actualPointMm: { x: px as number, y: py as number },
    timestamp: typeof s.timestamp === 'string' ? s.timestamp : new Date().toISOString(),
  }
}

function inRange(value: unknown, min: number, max: number): boolean {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}

function asNum(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback
  return Math.min(max, Math.max(min, Math.round(value)))
}
