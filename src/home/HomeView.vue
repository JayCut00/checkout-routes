<script setup lang="ts">
/** Home: status, what Outshot has learned, and the main actions. */
import { useApp } from '../app/useApp'
import AppIcon from '../shared/components/AppIcon.vue'
import HeroTagline from './HeroTagline.vue'

const {
  baselineComplete,
  beginFreshBaseline,
  canUsePersonalized,
  learning,
  matchesPlayed,
  navigate,
  openCheatsheet,
  profile,
  readinessTarget,
  readinessWidth,
  recordDemoMatch,
  startBaseline,
  statusLabel,
  statusNote,
} = useApp()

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
    </div>

    <div v-if="baselineComplete" class="learn-card" role="group" aria-label="Learning status">
      <div class="learn-top">
        <span class="learn-title">What Outshot has learned</span>
        <span class="learn-badge" :class="{ ready: canUsePersonalized }">{{ canUsePersonalized ? 'Ready' : 'Collecting data' }}</span>
      </div>
      <div class="learn-stats">
        <div class="learn-stat">
          <span class="learn-value">{{ Math.round(profile.model.sigmaMm) }}<small>mm</small></span>
          <span class="learn-label">Spread</span>
        </div>
        <div class="learn-stat">
          <span class="learn-value">{{ learning.matchDarts }}</span>
          <span class="learn-label">Match darts</span>
        </div>
        <div class="learn-stat">
          <span class="learn-value">{{ learning.doublePct === null ? '—' : `${Math.round(learning.doublePct)}%` }}</span>
          <span class="learn-label">Doubles {{ learning.doubleHits }}/{{ learning.doubleAttempts }}</span>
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
      <p v-else class="learn-empty">Finish a 501 match and Outshot will start comparing its aim guesses with your darts.</p>
    </div>

    <div class="tiles" aria-label="Main actions">
      <button
        v-if="!baselineComplete"
        type="button"
        class="tile tile-primary"
        @click="startBaseline"
      >
        <span class="tile-icon" aria-hidden="true">
          <AppIcon name="target" />
        </span>
        <span class="tile-copy">
          <span class="tile-title">Set your baseline</span>
          <span class="tile-sub">Throw a few suggested segments so Outshot learns your accuracy.</span>
        </span>
        <span class="tile-arrow" aria-hidden="true">→</span>
      </button>

      <button type="button" class="tile tile-square" @click="navigate('match')">
        <span class="tile-icon" aria-hidden="true">
          <AppIcon name="play" />
        </span>
        <span class="tile-copy">
          <span class="tile-title">Play 501</span>
          <span class="tile-sub">Single in, double out. Every dart teaches Outshot your real game.</span>
        </span>
        <span class="tile-arrow" aria-hidden="true">→</span>
      </button>

      <button
        type="button"
        class="tile tile-square"
        :class="{ locked: !canUsePersonalized }"
        :disabled="!canUsePersonalized"
        :aria-disabled="!canUsePersonalized"
        @click="openCheatsheet"
      >
        <span class="tile-icon" aria-hidden="true">
          <AppIcon v-if="canUsePersonalized" name="scroll" />
          <AppIcon v-else name="lock" />
        </span>
        <span class="tile-copy">
          <span class="tile-title">Checkout cheatsheet</span>
          <span class="tile-sub">
            <template v-if="canUsePersonalized">Your personal routes, built from your actual throws.</template>
            <template v-else-if="!baselineComplete">Finish your baseline, then play {{ readinessTarget }} matches to reveal routes made for you.</template>
            <template v-else>Play {{ readinessTarget - matchesPlayed }} more match{{ (readinessTarget - matchesPlayed) === 1 ? '' : 'es' }} to unlock routes made for your throw.</template>
          </span>
        </span>
        <span class="tile-badge" :class="{ lockedBadge: !canUsePersonalized }">
          {{ canUsePersonalized ? 'Open' : 'Locked' }}
        </span>
      </button>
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
