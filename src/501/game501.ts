import { makeSegment } from '../math/board'
import type { Segment } from '../shared/types/darts'
import type { CpuLevel, CpuLevelId, DartThrow, HumanDartRecord, LegState, MatchState, PlayerId, TurnState } from '../shared/types/game'

export const CPU_LEVELS: CpuLevel[] = [
  { id: 'beginner', label: 'Beginner', average: 30, sigmaMm: 30, description: 'Learning the board' },
  { id: 'pub', label: 'Pub', average: 45, sigmaMm: 18.7, description: 'Steady pub player' },
  { id: 'experienced', label: 'Experienced', average: 60, sigmaMm: 14, description: 'League regular' },
  { id: 'pro', label: 'Pro', average: 85, sigmaMm: 8.7, description: 'Serious scorer' },
]

export function getCpuLevel(id: CpuLevelId): CpuLevel {
  return CPU_LEVELS.find((l) => l.id === id) ?? CPU_LEVELS[1]
}

export function missSegment(): Segment {
  return makeSegment(0, 'miss')
}

function makeId(prefix: string): string {
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return `${prefix}_${crypto.randomUUID()}`
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`
}

export function createTurn(player: PlayerId, turnIndex: number, scoreBefore: number): TurnState {
  return {
    player,
    turnIndex,
    scoreBefore,
    darts: [],
    busted: false,
    checkout: false,
    confirmed: false,
  }
}

export function createLeg(startingPlayer: PlayerId = 'human', now = new Date()): LegState {
  const legId = makeId('leg')
  return {
    legId,
    humanScore: 501,
    cpuScore: 501,
    currentPlayer: startingPlayer,
    turnIndex: 0,
    currentTurn: createTurn(startingPlayer, 0, 501),
    winner: null,
    startedAt: now.toISOString(),
    endedAt: null,
    humanDartsThrown: 0,
    cpuDartsThrown: 0,
  }
}

export function createMatch(cpuLevel: CpuLevelId, now = new Date()): MatchState {
  const createdAt = now.toISOString()
  return {
    version: 1,
    matchId: makeId('match'),
    config: { cpuLevel },
    leg: createLeg('human', now),
    humanDartLog: [],
    status: 'playing',
    createdAt,
    updatedAt: createdAt,
  }
}

export function getScore(leg: LegState, player: PlayerId): number {
  return player === 'human' ? leg.humanScore : leg.cpuScore
}

export function setScore(leg: LegState, player: PlayerId, score: number): LegState {
  return player === 'human' ? { ...leg, humanScore: score } : { ...leg, cpuScore: score }
}

export function isLegalCheckoutDart(scoreBefore: number, segment: Segment): boolean {
  return scoreBefore - segment.score === 0 && segment.isDouble
}

export function isBustDart(scoreBefore: number, segment: Segment): boolean {
  const remaining = scoreBefore - segment.score
  if (remaining < 0) return true
  if (remaining === 1) return true
  if (remaining === 0 && !segment.isDouble) return true
  return false
}

export function applyDartToTurn(turn: TurnState, segment: Segment, isAutoMiss = false, now = new Date()): TurnState {
  if (turn.confirmed || turn.busted || turn.checkout) return turn
  if (turn.darts.length >= 3) return turn

  const scoreBefore = currentTurnScore(turn)
  const busted = isBustDart(scoreBefore, segment)
  const checkout = !busted && isLegalCheckoutDart(scoreBefore, segment)
  const scoreAfter = busted ? turn.scoreBefore : scoreBefore - segment.score

  const dart: DartThrow = {
    segment,
    scoreBefore,
    scoreAfter,
    visitScoreBefore: turn.scoreBefore,
    dartIndexInVisit: turn.darts.length,
    isBust: busted,
    isCheckout: checkout,
    isAutoMiss,
    timestamp: now.toISOString(),
  }

  return {
    ...turn,
    darts: [...turn.darts, dart],
    busted,
    checkout,
    // Human visits always end via explicit Submit (so mis-entries can be undone).
    // CPU visits are confirmed by applyCpuDart.
    confirmed: false,
  }
}

export function currentTurnScore(turn: TurnState): number {
  if (turn.darts.length === 0) return turn.scoreBefore
  const last = turn.darts[turn.darts.length - 1]
  // If busted, score shown as pre-visit for display after bust? Keep visit start for logic.
  return last.isBust ? turn.scoreBefore : last.scoreAfter
}

export function turnPointsScored(turn: TurnState): number {
  if (turn.busted) return 0
  return turn.darts.reduce((sum, d) => sum + (d.isBust ? 0 : d.segment.score), 0)
}

export function canUndoTurn(turn: TurnState): boolean {
  return turn.player === 'human' && turn.darts.length > 0 && !turn.confirmed
}

export function undoLastDart(turn: TurnState): TurnState {
  if (!canUndoTurn(turn)) return turn
  const darts = turn.darts.slice(0, -1)
  return {
    ...turn,
    darts,
    busted: false,
    checkout: false,
    confirmed: false,
  }
}

export function confirmTurnWithAutoMisses(turn: TurnState, now = new Date()): TurnState {
  if (turn.confirmed) return turn
  let next = { ...turn }
  while (!next.confirmed && next.darts.length < 3) {
    next = applyDartToTurn(next, missSegment(), true, now)
    // applyDartToTurn will confirm at 3rd dart; auto-miss can't bust a normal in-progress score except edge cases handled below.
    if (next.busted || next.checkout) break
  }
  if (!next.confirmed) {
    next = { ...next, confirmed: true }
  }
  return next
}

export function applyConfirmedTurnToLeg(leg: LegState, turn: TurnState): LegState {
  if (!turn.confirmed) return leg
  const player = turn.player
  const startScore = turn.scoreBefore
  const endScore = turn.busted ? startScore : currentTurnScore(turn)
  const scoredLeg = setScore(leg, player, endScore)

  const winner = turn.checkout ? player : scoredLeg.winner
  const humanDartsThrown = scoredLeg.humanDartsThrown + (player === 'human' ? turn.darts.length : 0)
  const cpuDartsThrown = scoredLeg.cpuDartsThrown + (player === 'cpu' ? turn.darts.length : 0)

  return {
    ...scoredLeg,
    winner,
    endedAt: winner ? new Date().toISOString() : null,
    humanDartsThrown,
    cpuDartsThrown,
  }
}

export function advanceToNextTurn(leg: LegState): LegState {
  if (leg.winner) return leg
  const nextPlayer: PlayerId = leg.currentPlayer === 'human' ? 'cpu' : 'human'
  const nextTurnIndex = leg.turnIndex + 1
  const nextScore = getScore(leg, nextPlayer)
  return {
    ...leg,
    currentPlayer: nextPlayer,
    turnIndex: nextTurnIndex,
    currentTurn: createTurn(nextPlayer, nextTurnIndex, nextScore),
  }
}

export function applyHumanDart(match: MatchState, segment: Segment, now = new Date()): MatchState {
  if (match.status !== 'playing') return match
  const leg = match.leg
  if (leg.winner || leg.currentTurn.player !== 'human' || leg.currentTurn.confirmed) return match

  const turn = applyDartToTurn(leg.currentTurn, segment, false, now)
  const last = turn.darts[turn.darts.length - 1]
  const record: HumanDartRecord = {
    ...last,
    matchId: match.matchId,
    legId: leg.legId,
    turnIndex: turn.turnIndex,
    player: 'human',
    dartsLeftInTurnBefore: 3 - last.dartIndexInVisit,
  }

  const nextLeg = { ...leg, currentTurn: turn }
  const next: MatchState = {
    ...match,
    leg: nextLeg,
    humanDartLog: [...match.humanDartLog, record],
    updatedAt: now.toISOString(),
  }

  return maybeFinalizeHumanTurn(next, now)
}

export function undoHumanDart(match: MatchState): MatchState {
  if (match.status !== 'playing') return match
  const leg = match.leg
  const turn = leg.currentTurn
  if (turn.player !== 'human' || !canUndoTurn(turn)) return match
  const nextTurn = undoLastDart(turn)
  // remove last human dart log record for this match/turn
  const log = [...match.humanDartLog]
  for (let i = log.length - 1; i >= 0; i--) {
    if (log[i].turnIndex === turn.turnIndex && log[i].legId === leg.legId) {
      log.splice(i, 1)
      break
    }
  }
  return {
    ...match,
    leg: { ...leg, currentTurn: nextTurn },
    humanDartLog: log,
    updatedAt: new Date().toISOString(),
  }
}

export function submitHumanTurn(match: MatchState, now = new Date()): MatchState {
  if (match.status !== 'playing') return match
  const leg = match.leg
  const turn = leg.currentTurn
  if (turn.player !== 'human' || turn.confirmed) return match
  if (turn.darts.length === 0) {
    // submitting with no darts = 3 auto misses
    return submitEmptyHumanTurn(match, now)
  }

  // Fill remaining darts as auto-misses, but if an auto-miss causes bust/checkout (checkout impossible from miss; bust possible only in weird cases like score 1), handle it.
  let nextTurn = { ...turn }
  const addedRecords: HumanDartRecord[] = []
  while (!nextTurn.busted && !nextTurn.checkout && nextTurn.darts.length < 3) {
    nextTurn = applyDartToTurn(nextTurn, missSegment(), true, now)
    const last = nextTurn.darts[nextTurn.darts.length - 1]
    addedRecords.push({
      ...last,
      matchId: match.matchId,
      legId: leg.legId,
      turnIndex: nextTurn.turnIndex,
      player: 'human',
      dartsLeftInTurnBefore: 3 - last.dartIndexInVisit,
    })
    if (nextTurn.busted || nextTurn.checkout) break
  }
  if (!nextTurn.confirmed) nextTurn = { ...nextTurn, confirmed: true }

  const next: MatchState = {
    ...match,
    leg: { ...leg, currentTurn: nextTurn },
    humanDartLog: [...match.humanDartLog, ...addedRecords],
    updatedAt: now.toISOString(),
  }
  return maybeFinalizeHumanTurn(next, now)
}

function submitEmptyHumanTurn(match: MatchState, now: Date): MatchState {
  const leg = match.leg
  let nextTurn = leg.currentTurn
  const addedRecords: HumanDartRecord[] = []
  while (nextTurn.darts.length < 3) {
    nextTurn = applyDartToTurn(nextTurn, missSegment(), true, now)
    const last = nextTurn.darts[nextTurn.darts.length - 1]
    addedRecords.push({
      ...last,
      matchId: match.matchId,
      legId: leg.legId,
      turnIndex: nextTurn.turnIndex,
      player: 'human',
      dartsLeftInTurnBefore: 3 - last.dartIndexInVisit,
    })
    if (nextTurn.busted || nextTurn.checkout) break
  }
  if (!nextTurn.confirmed) nextTurn = { ...nextTurn, confirmed: true }
  const next: MatchState = {
    ...match,
    leg: { ...leg, currentTurn: nextTurn },
    humanDartLog: [...match.humanDartLog, ...addedRecords],
    updatedAt: now.toISOString(),
  }
  return maybeFinalizeHumanTurn(next, now)
}

function maybeFinalizeHumanTurn(match: MatchState, now: Date): MatchState {
  const leg = match.leg
  const turn = leg.currentTurn
  if (turn.player !== 'human' || !turn.confirmed) return match

  let nextLeg = applyConfirmedTurnToLeg(leg, turn)
  let status: MatchState['status'] = match.status
  if (nextLeg.winner) {
    status = 'complete'
    nextLeg = { ...nextLeg, endedAt: now.toISOString() }
  } else {
    nextLeg = advanceToNextTurn(nextLeg)
  }

  return {
    ...match,
    leg: nextLeg,
    status,
    updatedAt: now.toISOString(),
  }
}

/**
 * Apply one CPU dart. With autoConfirm (default) the visit ends immediately on
 * bust/checkout/3rd dart; pass false to leave it open (e.g. so the UI can pause
 * on the finished visit) and end it later with finalizeCpuTurn.
 */
export function applyCpuDart(match: MatchState, segment: Segment, now = new Date(), autoConfirm = true): MatchState {
  if (match.status !== 'playing') return match
  const leg = match.leg
  if (leg.winner || leg.currentTurn.player !== 'cpu' || leg.currentTurn.confirmed) return match
  if (leg.currentTurn.busted || leg.currentTurn.checkout || leg.currentTurn.darts.length >= 3) return match

  const applied = applyDartToTurn(leg.currentTurn, segment, false, now)
  const turn = autoConfirm && (applied.busted || applied.checkout || applied.darts.length >= 3)
    ? { ...applied, confirmed: true }
    : applied
  let nextLeg = { ...leg, currentTurn: turn }
  let status: MatchState['status'] = match.status

  if (turn.confirmed) {
    nextLeg = applyConfirmedTurnToLeg(nextLeg, turn)
    if (nextLeg.winner) {
      status = 'complete'
      nextLeg = { ...nextLeg, endedAt: now.toISOString() }
    } else {
      nextLeg = advanceToNextTurn(nextLeg)
    }
  }

  return {
    ...match,
    leg: nextLeg,
    status,
    updatedAt: now.toISOString(),
  }
}

export function finalizeCpuTurn(match: MatchState, now = new Date()): MatchState {
  if (match.status !== 'playing') return match
  const leg = match.leg
  const turn = leg.currentTurn
  if (leg.winner || turn.player !== 'cpu' || turn.confirmed) return match
  const confirmedTurn = { ...turn, confirmed: true }
  let nextLeg = applyConfirmedTurnToLeg({ ...leg, currentTurn: confirmedTurn }, confirmedTurn)
  let status: MatchState['status'] = match.status
  if (nextLeg.winner) {
    status = 'complete'
    nextLeg = { ...nextLeg, endedAt: now.toISOString() }
  } else {
    nextLeg = advanceToNextTurn(nextLeg)
  }
  return { ...match, leg: nextLeg, status, updatedAt: now.toISOString() }
}

export function applyCpuTurn(match: MatchState, darts: Segment[], now = new Date()): MatchState {
  let next = match
  for (const seg of darts) {
    if (next.status !== 'playing' || next.leg.currentPlayer !== 'cpu') break
    next = applyCpuDart(next, seg, now)
    if (next.leg.currentPlayer !== 'cpu') break // finalized/switched
  }
  if (next.status === 'playing' && next.leg.currentPlayer === 'cpu' && !next.leg.currentTurn.confirmed) {
    next = finalizeCpuTurn(next, now)
  }
  return next
}

export function isMatchComplete(match: MatchState): boolean {
  return match.status === 'complete' || match.leg.winner !== null
}

export function humanThreeDartAvg(match: MatchState): number {
  const darts = match.leg.humanDartsThrown
  if (darts <= 0) return 0
  const scored = 501 - match.leg.humanScore
  return (scored / darts) * 3
}


