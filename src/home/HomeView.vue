<script setup lang="ts">
/** Home: status with the next step, and the player's statistics. */
import { computed } from 'vue'
import { useApp } from '../app/useApp'
import AppIcon from '../shared/components/AppIcon.vue'
import HeroTagline from './HeroTagline.vue'

const {
  baselineComplete,
  bestCheckouts,
  bestCheckoutDarts,
  bestCheckoutsReady,
  formatPct,
  beginFreshBaseline,
  canUsePersonalized,
  learning,
  matchesPlayed,
  navigate,
  profile,
  readinessTarget,
  readinessWidth,
  recordDemoMatch,
  startBaseline,
  stats,
  statusLabel,
  statusNote,
} = useApp()

function fmtAvg(v: number | null): string {
  return v === null ? '—' : v.toFixed(1)
}

/** Trend bars scale against the best recent average. */
const trendMax = computed(() => Math.max(1, ...stats.value.recentAvgs))

/** Dev preview tools only exist when running from the dev server, never in builds. */
const isDev = import.meta.env.DEV
</script>

<template>
  <section class="screen screen-home" aria-labelledby="home-title">
    <div class="hero">
      <HeroTagline />
      <p class="hero-lead">
        Outshot learns from the darts you actually throw and builds checkout routes that fit your level.
      </p>
    </div>

    <div v-if="!canUsePersonalized" class="status-bar" role="group" aria-label="Status">
      <div class="status-bar-top">
        <span class="status-bar-label">Status</span>
        <span class="status-bar-value" :class="{ ready: canUsePersonalized, warn: !baselineComplete }">{{ statusLabel }}</span>
      </div>
      <p class="status-bar-note">{{ statusNote }}</p>
      <div class="status-track" aria-hidden="true">
        <span class="status-track-fill" :style="{ width: readinessWidth }"></span>
      </div>
      <button type="button" class="tile tile-primary next-step" @click="baselineComplete ? navigate('match') : startBaseline()">
        <span class="tile-icon" aria-hidden="true">
          <AppIcon :name="baselineComplete ? 'play' : 'target'" />
        </span>
        <span class="tile-copy">
          <span class="tile-title">{{ baselineComplete ? `Play match ${matchesPlayed + 1} of ${readinessTarget}` : 'Set your baseline' }}</span>
          <span class="tile-sub">
            {{ baselineComplete
              ? 'Every dart you throw teaches Outshot your real game.'
              : 'Throw a few suggested segments so Outshot learns your accuracy.' }}
          </span>
        </span>
        <span class="tile-arrow" aria-hidden="true">→</span>
      </button>
    </div>

    <div v-if="baselineComplete" class="learn-card" role="group" aria-label="Your game">
      <div class="learn-top">
        <span class="learn-title">Your game</span>
        <span class="learn-badge" :class="{ ready: canUsePersonalized }">{{ canUsePersonalized ? 'Routes ready' : 'Collecting data' }}</span>
      </div>
      <div class="learn-stats">
        <div class="learn-stat">
          <span class="learn-value">{{ fmtAvg(stats.avg) }}</span>
          <span class="learn-label">3-dart avg</span>
        </div>
        <div class="learn-stat">
          <span class="learn-value">{{ fmtAvg(stats.bestAvg) }}</span>
          <span class="learn-label">Best avg</span>
        </div>
        <div class="learn-stat">
          <span class="learn-value">{{ stats.wins }}<small>/{{ stats.matches }}</small></span>
          <span class="learn-label">Wins</span>
        </div>
        <div class="learn-stat">
          <span class="learn-value">{{ stats.bestLeg ?? '—' }}</span>
          <span class="learn-label">Best leg (darts)</span>
        </div>
        <div class="learn-stat">
          <span class="learn-value">{{ learning.doublePct === null ? '—' : `${Math.round(learning.doublePct)}%` }}</span>
          <span class="learn-label">Doubles {{ learning.doubleHits }}/{{ learning.doubleAttempts }}</span>
        </div>
        <div class="learn-stat">
          <span class="learn-value">{{ Math.round(profile.model.sigmaMm) }}<small>mm</small></span>
          <span class="learn-label">Spread</span>
        </div>
      </div>
      <div v-if="stats.recentAvgs.length > 1" class="trend" role="img" :aria-label="`3-dart average over your last ${stats.recentAvgs.length} matches`">
        <div class="trend-bars">
          <span
            v-for="(a, i) in stats.recentAvgs"
            :key="i"
            class="trend-bar"
            :class="{ latest: i === stats.recentAvgs.length - 1 }"
            :style="{ height: `${Math.max(8, (a / trendMax) * 100)}%` }"
          ></span>
        </div>
      </div>
      <ul v-if="learning.recent.length" class="learn-recent" aria-label="Recent guesses">
        <li v-for="s in learning.recent" :key="s.id">
          <span class="learn-score">{{ s.scoreBefore }}</span>
          <span>Likely aimed <strong>{{ s.inferredAimId }}</strong></span>
          <span class="learn-arrow" aria-hidden="true">→</span>
          <span :class="s.hitIntended ? 'learn-hit' : 'learn-miss'">{{ s.actualSegment.label }}</span>
        </li>
      </ul>
    </div>

    <div v-if="bestCheckoutsReady" class="learn-card" role="group" aria-label="Your best checkouts">
      <div class="learn-top">
        <span class="learn-title">Your best checkouts</span>
        <div class="segmented best-darts" role="radiogroup" aria-label="Darts needed">
          <button
            v-for="n in [1, 2, 3] as const"
            :key="n"
            type="button"
            role="radio"
            class="segmented-btn"
            :class="{ active: bestCheckoutDarts === n }"
            :aria-checked="bestCheckoutDarts === n"
            :aria-label="`${n}-dart checkouts`"
            @click="bestCheckoutDarts = n"
          >{{ n }}<small>D</small></button>
        </div>
      </div>
      <ol v-if="bestCheckouts.length" class="best-list">
        <li v-for="e in bestCheckouts" :key="e.score" class="best-item">
          <span class="best-score">{{ e.score }}</span>
          <span class="best-route">{{ e.route.join(' · ') }}</span>
          <span class="best-pct">{{ formatPct(e.routeProb) }}</span>
        </li>
      </ol>
    </div>

    <details v-if="isDev" class="dev-panel">
      <summary class="dev-summary">Dev preview</summary>
      <div class="dev-controls">
        <button type="button" class="btn-tonal-sm" @click="recordDemoMatch">+1 match</button>
        <button type="button" class="btn-tonal-sm" @click="beginFreshBaseline">Reset baseline</button>
      </div>
    </details>
  </section>
</template>
