import { beforeEach, describe, expect, it } from 'vitest'
import {
  appendMatchHistory, clearActiveMatch, isMatchCounted, loadActiveMatch, loadCheatsheet, loadMatchHistory,
  loadProfile, loadSettings, markMatchCounted, resetProfile, saveActiveMatch, saveCheatsheet, saveProfile, saveSettings,
} from '../storage/localStore'
import { createMatch } from '../../501/game501'
import { createDefaultProfile } from '../profile'
import type { MatchHistoryEntry } from '../types/game'

class MemoryStorage {
  private data = new Map<string, string>()
  getItem(k: string) { return this.data.has(k) ? this.data.get(k)! : null }
  setItem(k: string, v: string) { this.data.set(k, v) }
  removeItem(k: string) { this.data.delete(k) }
  clear() { this.data.clear() }
}
const store = new MemoryStorage()
;(globalThis as unknown as { localStorage: MemoryStorage }).localStorage = store
beforeEach(() => store.clear())

function historyEntry(id: string): MatchHistoryEntry {
  return {
    version: 1, matchId: id, cpuLevel: 'pub', winner: 'human', humanDartsThrown: 21, cpuDartsThrown: 21,
    humanThreeDartAvg: 71.6, completedAt: '2026-01-01T00:00:00.000Z', humanDartLog: [],
  }
}

const validSample = {
  id: 'b1', suggestedTargetId: 'T20', suggestedLabel: 'T20',
  suggestedPointMm: { x: 0, y: 103 }, actualPointMm: { x: 2, y: 100 },
  actualSegment: { bed: 20, ring: 'triple', score: 60, isDouble: false, isBull: false, label: 'T20' },
  timestamp: '2026-01-01T00:00:00.000Z',
}

describe('settings', () => {
  it('round-trips and clamps matchesPlayed', () => {
    saveSettings({ version: 1, hasSeenWelcome: true, matchesPlayed: 4 })
    expect(loadSettings()).toEqual({ version: 1, hasSeenWelcome: true, matchesPlayed: 4 })
    store.setItem('outshot.settings.v1', JSON.stringify({ version: 1, hasSeenWelcome: true, matchesPlayed: 1e9 }))
    expect(loadSettings().matchesPlayed).toBe(9999)
    store.setItem('outshot.settings.v1', JSON.stringify({ version: 1, hasSeenWelcome: false, matchesPlayed: 'x' }))
    expect(loadSettings().matchesPlayed).toBe(0)
  })

  it('ignores unknown or corrupt settings', () => {
    store.setItem('outshot.settings.v1', JSON.stringify({ score: 81 }))
    expect(loadSettings().hasSeenWelcome).toBe(false)
    store.setItem('outshot.settings.v1', '{oops')
    expect(loadSettings().hasSeenWelcome).toBe(false)
  })
})

describe('profile', () => {
  it('keeps valid baseline samples and drops broken ones', () => {
    const p = { ...createDefaultProfile(), baselineSamples: [validSample, { ...validSample, actualPointMm: null }, 'junk'] }
    store.setItem('outshot.profile.v1', JSON.stringify(p))
    const loaded = loadProfile()
    expect(loaded.baselineSamples).toHaveLength(1)
    expect(loaded.baselineSamples[0].actualSegment.score).toBe(60)
  })

  it('clamps the accuracy model and derives baselineComplete when missing', () => {
    const base = createDefaultProfile() as unknown as Record<string, unknown>
    const p = {
      ...base,
      baselineComplete: undefined,
      baselineTargetCount: 6,
      baselineSamples: Array.from({ length: 6 }, (_, i) => ({ ...validSample, id: `b${i}` })),
      model: { sigmaMm: 500, biasMm: { x: -999, y: 'x' }, sampleCount: -3, confidence: 'weird' },
    }
    store.setItem('outshot.profile.v1', JSON.stringify(p))
    const loaded = loadProfile()
    expect(loaded.model.sigmaMm).toBe(90)
    expect(loaded.model.biasMm).toEqual({ x: -60, y: 0 })
    expect(loaded.model.sampleCount).toBe(0)
    expect(loaded.model.confidence).toBe('low')
    expect(loaded.baselineComplete).toBe(true)
  })

  it('falls back to a default profile when the model is invalid', () => {
    store.setItem('outshot.profile.v1', JSON.stringify({ ...createDefaultProfile(), model: { sigmaMm: 'x' } }))
    expect(loadProfile().baselineSamples).toEqual([])
  })

  it('migrates the old MVP model from the legacy settings shape', () => {
    store.setItem('outshot.settings.v1', JSON.stringify({ score: 81, dartsLeft: 3, model: { sigmaMm: 30, biasMm: { x: 5, y: -4 } } }))
    const p = loadProfile()
    expect(p.model.sigmaMm).toBe(30)
    expect(p.model.biasMm).toEqual({ x: 5, y: -4 })
  })

  it('does not migrate from new-style settings', () => {
    store.setItem('outshot.settings.v1', JSON.stringify({ version: 1, hasSeenWelcome: true, matchesPlayed: 0, model: { sigmaMm: 30 } }))
    expect(loadProfile().model.sigmaMm).toBe(createDefaultProfile().model.sigmaMm)
  })

  it('resetProfile saves and returns a fresh profile', () => {
    saveProfile({ ...createDefaultProfile(), baselineComplete: true })
    const fresh = resetProfile()
    expect(fresh.baselineComplete).toBe(false)
    expect(loadProfile().baselineComplete).toBe(false)
  })
})

describe('active match', () => {
  it('returns null when there is none and clears on request', () => {
    expect(loadActiveMatch()).toBeNull()
    saveActiveMatch(createMatch('pro'))
    clearActiveMatch()
    expect(loadActiveMatch()).toBeNull()
  })

  it('rejects structurally invalid matches', () => {
    const m = createMatch('pub')
    const broken = [
      { ...m, version: 2 },
      { ...m, status: 'paused' },
      { ...m, config: { cpuLevel: 'god' } },
      { ...m, leg: { ...m.leg, currentPlayer: 'ref' } },
      { ...m, leg: { ...m.leg, winner: 'ref' } },
      { ...m, leg: { ...m.leg, currentTurn: { ...m.leg.currentTurn, darts: [{}, {}, {}, {}] } } },
      { ...m, leg: { ...m.leg, currentTurn: { ...m.leg.currentTurn, darts: [{ segment: { label: 'T20' } }] } } },
      { ...m, humanDartLog: null },
      'nope',
    ]
    for (const b of broken) {
      store.setItem('outshot.match.v1', JSON.stringify(b))
      expect(loadActiveMatch()).toBeNull()
    }
    store.setItem('outshot.match.v1', '{bad json')
    expect(loadActiveMatch()).toBeNull()
  })
})

describe('cheatsheet storage', () => {
  it('round-trips a valid sheet and filter', () => {
    const sheet = {
      version: 1 as const, modelKey: 'k', builtAt: '2026-01-01T00:00:00.000Z',
      entries: [{ score: 40, route: ['D20'], routeProb: 0.4, pro: ['D20'], proProb: 0.4, sameAsPro: true }],
    }
    saveCheatsheet({ sheet, filter: 'low' })
    expect(loadCheatsheet()).toEqual({ sheet, filter: 'low' })
  })

  it('drops a sheet with a broken entry', () => {
    store.setItem('outshot.cheatsheet.v1', JSON.stringify({
      sheet: { version: 1, modelKey: 'k', builtAt: 'x', entries: [{ score: 'forty' }] }, filter: 'differs',
    }))
    expect(loadCheatsheet()).toEqual({ sheet: null, filter: 'differs' })
  })
})

describe('match history', () => {
  it('appends, filters invalid entries and keeps the last 20', () => {
    expect(loadMatchHistory()).toEqual([])
    for (let i = 0; i < 25; i++) appendMatchHistory(historyEntry(`m${i}`))
    const h = loadMatchHistory()
    expect(h).toHaveLength(20)
    expect(h[0].matchId).toBe('m5')
    store.setItem('outshot.matchHistory.v1', JSON.stringify([historyEntry('ok'), { matchId: 'bad' }, null]))
    expect(loadMatchHistory().map((m) => m.matchId)).toEqual(['ok'])
    store.setItem('outshot.matchHistory.v1', '{"not":"an array"}')
    expect(loadMatchHistory()).toEqual([])
  })
})

describe('counted matches', () => {
  it('survives corrupt data and caps the list', () => {
    store.setItem('outshot.matchCounted.v1', '{bad')
    expect(isMatchCounted('x')).toBe(false)
    markMatchCounted('x')
    expect(isMatchCounted('x')).toBe(true)
    for (let i = 0; i < 60; i++) markMatchCounted(`m${i}`)
    expect(isMatchCounted('x')).toBe(false)
    expect(isMatchCounted('m59')).toBe(true)
  })
})
