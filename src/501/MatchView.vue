<script setup lang="ts">
/** 501 vs CPU: CPU level setup, scoring, route/powerscore advice, result. */
import { useApp } from '../app/useApp'
import ScoreInputPad from '../shared/components/ScoreInputPad.vue'

const {
  CPU_LEVELS,
  confirmNewMatch,
  cpuLevelLabel,
  cpuThinking,
  goHome,
  handleMatchScore,
  humanAvgDisplay,
  lastLearned,
  match,
  matchRoute,
  profile,
  selectedCpuLevel,
  showNewMatchConfirm,
  startNewMatch,
  submitMatchTurn,
  undoMatchDart,
  visitTotal,
} = useApp()
</script>

<template>
  <section class="screen" aria-label="501 match">
    <p class="kicker">Match</p>

    <div v-if="!match" class="setup-panel">
      <p class="setup-label">Choose CPU level</p>
      <div class="level-list" role="radiogroup" aria-label="CPU level">
        <button
          v-for="level in CPU_LEVELS"
          :key="level.id"
          type="button"
          class="level-option"
          :class="{ active: selectedCpuLevel === level.id }"
          :aria-pressed="selectedCpuLevel === level.id"
          @click="selectedCpuLevel = level.id"
        >
          <span class="level-main">
            <span class="level-name">{{ level.label }}</span>
            <span class="level-desc">{{ level.description }}</span>
          </span>
          <span class="level-avg">{{ level.average }} avg</span>
        </button>
      </div>
      <div class="page-actions">
        <button type="button" class="btn-primary" @click="startNewMatch">Start match</button>
        <button type="button" class="btn-ghost" @click="goHome">Back home</button>
      </div>
    </div>

    <template v-else>
      <div class="match-scoreboard" aria-label="Scoreboard">
        <div class="score-side" :class="{ active: match.leg.currentPlayer === 'human' && !match.leg.winner }">
          <p class="score-name">You</p>
          <p class="score-value">{{ match.leg.humanScore }}</p>
          <p class="score-meta">{{ match.leg.humanDartsThrown }} darts</p>
        </div>
        <div class="score-divider" aria-hidden="true">
          <span class="score-vs">vs</span>
        </div>
        <div class="score-side" :class="{ active: match.leg.currentPlayer === 'cpu' && !match.leg.winner }">
          <p class="score-name">CPU <span class="score-level">{{ cpuLevelLabel(match.config.cpuLevel) }}</span></p>
          <p class="score-value">{{ match.leg.cpuScore }}</p>
          <p class="score-meta">{{ match.leg.cpuDartsThrown }} darts</p>
        </div>
      </div>

      <div class="visit-panel">
        <div class="visit-head">
          <span class="visit-total">
            <template v-if="match.leg.currentTurn.busted">Bust</template>
            <template v-else>Total {{ visitTotal(match.leg.currentTurn) }}</template>
          </span>
        </div>
        <div class="dart-slots">
          <div
            v-for="i in 3"
            :key="`dart-slot-${i}`"
            class="dart-slot"
            :class="{
              filled: !!match.leg.currentTurn.darts[i - 1],
              bust: !!match.leg.currentTurn.darts[i - 1]?.isBust,
              checkout: !!match.leg.currentTurn.darts[i - 1]?.isCheckout,
              auto: !!match.leg.currentTurn.darts[i - 1]?.isAutoMiss,
            }"
          >
            <span class="dart-slot-index">D{{ i }}</span>
            <span class="dart-slot-value">
              {{ match.leg.currentTurn.darts[i - 1]?.segment.label ?? '—' }}
            </span>
          </div>
        </div>
      </div>

      <div v-if="matchRoute" class="route-card match-route" :class="{ 'route-personal': matchRoute.personal }" aria-live="polite">
        <div class="route-head">
          <span class="route-title">
            <span v-if="matchRoute.setup" class="route-badge">Best option</span>
            {{ matchRoute.setup ? 'Powerscore from' : matchRoute.personal ? 'Your route for' : 'Pro route for' }} {{ matchRoute.score }}
          </span>
          <span v-if="matchRoute.pct" class="route-pct">{{ matchRoute.pct }}<small v-if="matchRoute.setup" class="pct-unit"> in 2 visits</small></span>
        </div>
        <div class="route-chips">
          <span v-for="(l, i) in matchRoute.labels" :key="i" class="route-chip" :class="{ muted: !matchRoute.personal }">{{ l }}</span>
          <span v-if="matchRoute.setup && matchRoute.leave !== null" class="route-leave">→ leave {{ matchRoute.leave }}</span>
        </div>
        <p v-if="matchRoute.note" class="match-route-note">{{ matchRoute.note }}</p>
        <div v-if="matchRoute.goRoute" class="go-route">
          <div class="route-head">
            <span class="go-route-title">Feeling it? Go for the finish</span>
            <span class="go-route-pct">{{ matchRoute.goRoute.pct }}<small class="pct-unit"> this visit</small></span>
          </div>
          <div class="route-chips">
            <span v-for="(l, i) in matchRoute.goRoute.labels" :key="i" class="route-chip muted">{{ l }}</span>
          </div>
        </div>
      </div>

      <div v-if="!match.leg.winner && match.leg.currentPlayer === 'human'" class="input-pad-wrap">
        <ScoreInputPad @score="handleMatchScore" />
      </div>

      <div v-else-if="!match.leg.winner && match.leg.currentPlayer === 'cpu'" class="cpu-panel">
        <div class="cpu-indicator" aria-live="polite">
          <span class="cpu-dot" :class="{ thinking: cpuThinking }"></span>
          <span class="cpu-indicator-text">{{ cpuThinking ? 'CPU is throwing…' : 'CPU turn' }}</span>
        </div>
        <p class="cpu-note">Darts appear as they land.</p>
      </div>

      <div v-if="match.leg.winner" class="result-panel">
        <p class="result-kicker">Leg complete</p>
        <p class="result-title">{{ match.leg.winner === 'human' ? 'You finished it.' : 'CPU got there first.' }}</p>
        <p class="result-text">
          {{ match.leg.humanDartsThrown }} darts thrown · {{ humanAvgDisplay }} 3-dart avg
        </p>
        <p v-if="lastLearned && lastLearned.matchId === match.matchId" class="result-text">
          Outshot learned from {{ lastLearned.darts }} darts ({{ lastLearned.finishDarts }} on finishes). Spread now {{ Math.round(profile.model.sigmaMm) }}mm.
        </p>
      </div>

      <div class="match-actions">
        <template v-if="!match.leg.winner && match.leg.currentPlayer === 'human'">
          <button type="button" class="btn-tonal-sm" :disabled="match.leg.currentTurn.darts.length === 0" @click="undoMatchDart">Undo dart</button>
          <button type="button" class="btn-primary btn-compact" @click="submitMatchTurn">Submit turn</button>
        </template>
        <template v-else-if="match.leg.winner">
          <button type="button" class="btn-primary" @click="startNewMatch">Play again</button>
        </template>
        <button type="button" class="btn-ghost" @click="confirmNewMatch">New match</button>
      </div>

      <div v-if="showNewMatchConfirm" class="confirm-row">
        <span class="confirm-text">Start a new match? Current leg will be lost.</span>
        <button type="button" class="btn-tonal-sm" @click="startNewMatch">Start new</button>
        <button type="button" class="btn-tonal-sm btn-tonal-muted" @click="showNewMatchConfirm = false">Cancel</button>
      </div>
    </template>
  </section>
</template>
