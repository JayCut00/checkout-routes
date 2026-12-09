import type { Segment } from './darts'

export type PlayerId = 'human' | 'cpu'

export type CpuLevelId = 'beginner' | 'pub' | 'experienced' | 'pro'

export interface CpuLevel {
  id: CpuLevelId
  label: string
  average: number
  sigmaMm: number
  description: string
}

export interface DartThrow {
  segment: Segment
  scoreBefore: number
  scoreAfter: number
  visitScoreBefore: number
  dartIndexInVisit: number // 0-based
  isBust: boolean
  isCheckout: boolean
  isAutoMiss: boolean
  timestamp: string
}

export interface HumanDartRecord extends DartThrow {
  matchId: string
  legId: string
  turnIndex: number
  player: 'human'
  dartsLeftInTurnBefore: number
}

export interface TurnState {
  player: PlayerId
  turnIndex: number
  scoreBefore: number
  darts: DartThrow[]
  busted: boolean
  checkout: boolean
  confirmed: boolean
}

export interface LegState {
  legId: string
  humanScore: number
  cpuScore: number
  currentPlayer: PlayerId
  turnIndex: number
  currentTurn: TurnState
  winner: PlayerId | null
  startedAt: string
  endedAt: string | null
  humanDartsThrown: number
  cpuDartsThrown: number
}

export interface MatchConfig {
  cpuLevel: CpuLevelId
}

export interface MatchState {
  version: 1
  matchId: string
  config: MatchConfig
  leg: LegState
  humanDartLog: HumanDartRecord[]
  status: 'setup' | 'playing' | 'complete'
  createdAt: string
  updatedAt: string
}

export interface MatchHistoryEntry {
  version: 1
  matchId: string
  cpuLevel: CpuLevelId
  winner: PlayerId
  humanDartsThrown: number
  cpuDartsThrown: number
  humanThreeDartAvg: number
  completedAt: string
  humanDartLog: HumanDartRecord[]
}
