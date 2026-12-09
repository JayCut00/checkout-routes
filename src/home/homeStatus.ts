/** Home status: how far the player is from unlocking personalized routes. */

/** Completed matches needed (after the baseline) before personal routes unlock. */
export const READINESS_TARGET = 3

export interface ReadinessInput {
  baselineComplete: boolean
  matchesPlayed: number
}

export function isPersonalizedReady({ baselineComplete, matchesPlayed }: ReadinessInput): boolean {
  return baselineComplete && matchesPlayed >= READINESS_TARGET
}

export function statusLabel(input: ReadinessInput): string {
  if (!input.baselineComplete) return 'Baseline needed'
  if (!isPersonalizedReady(input)) return `Learning ${input.matchesPlayed}/${READINESS_TARGET}`
  return 'Personalized ready'
}

export function statusNote(input: ReadinessInput): string {
  if (!input.baselineComplete) return 'Set your baseline so Outshot can learn your throw.'
  if (!isPersonalizedReady(input)) {
    const left = READINESS_TARGET - input.matchesPlayed
    return `${left} match${left === 1 ? '' : 'es'} left to unlock your personal cheatsheet.`
  }
  return 'Your checkout routes are based on real throws.'
}

/** Width of the Home progress track: baseline is the first third, matches fill the rest. */
export function readinessPct(input: ReadinessInput): number {
  if (!input.baselineComplete) return 12
  if (isPersonalizedReady(input)) return 100
  return 33 + (input.matchesPlayed / READINESS_TARGET) * 67
}
