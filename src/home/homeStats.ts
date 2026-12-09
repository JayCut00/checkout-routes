/** Home "Your game" statistics, derived from completed-match history. Framework-free. */
import type { MatchHistoryEntry } from '../shared/types/game'

export interface HomeStats {
  matches: number
  wins: number
  /** Mean 3-dart average over the recent window, or null with no matches. */
  avg: number | null
  /** Best single-match 3-dart average, or null with no matches. */
  bestAvg: number | null
  /** Fewest darts in a won leg, or null with no wins. */
  bestLeg: number | null
  /** Recent 3-dart averages, oldest first (for the trend bars). */
  recentAvgs: number[]
}

/** How many recent matches the running average and trend cover. */
export const RECENT_WINDOW = 10

export function homeStats(history: MatchHistoryEntry[]): HomeStats {
  const recent = history.slice(-RECENT_WINDOW)
  const avgs = history.map((m) => m.humanThreeDartAvg).filter((a) => Number.isFinite(a))
  const recentAvgs = recent.map((m) => m.humanThreeDartAvg).filter((a) => Number.isFinite(a))
  const wonLegs = history.filter((m) => m.winner === 'human').map((m) => m.humanDartsThrown)
  return {
    matches: history.length,
    wins: wonLegs.length,
    avg: recentAvgs.length ? recentAvgs.reduce((s, a) => s + a, 0) / recentAvgs.length : null,
    bestAvg: avgs.length ? Math.max(...avgs) : null,
    bestLeg: wonLegs.length ? Math.min(...wonLegs) : null,
    recentAvgs,
  }
}
