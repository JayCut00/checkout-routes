<script setup lang="ts">
/** Baseline: throw at suggested targets to set a starting accuracy profile. */
import { useApp } from '../app/useApp'
import ScoreInputPad from '../shared/components/ScoreInputPad.vue'

const {
  baselineDone,
  baselineProgress,
  baselineProgressPct,
  baselineTargetCount,
  cancelRetake,
  confirmRetake,
  currentBaselineTarget,
  finishBaselineToHome,
  handleBaselineScore,
  profile,
  recentBaselineSamples,
  requestRetake,
  showBaselineInfo,
  showRetakeConfirm,
  undoBaselineSample,
} = useApp()
</script>

<template>
  <section class="screen" aria-labelledby="baseline-title">
    <p class="kicker">Baseline</p>
    <div class="title-row">
      <h1 id="baseline-title" class="page-title">Calibrate your throw.</h1>
      <button
        type="button"
        class="info-btn"
        :class="{ 'is-open': showBaselineInfo }"
        :aria-expanded="showBaselineInfo"
        aria-controls="baseline-info"
        aria-label="How the baseline works"
        @click="showBaselineInfo = !showBaselineInfo"
      >
        <span aria-hidden="true">i</span>
      </button>
    </div>
    <div v-if="showBaselineInfo" id="baseline-info" class="info-panel">
      <p>Throw at the suggested segment, then enter where the dart landed. Outshot uses this to learn your accuracy.</p>
      <p><strong class="hint-strong">Tip:</strong> aim at the suggested segment, but enter what you <em>actually</em> hit.</p>
    </div>

    <div class="baseline-panel">
      <div class="baseline-progress-head">
        <span class="baseline-progress-label">Progress</span>
        <span class="baseline-progress-count">{{ baselineProgress }} / {{ baselineTargetCount }}</span>
      </div>
      <div class="baseline-track" aria-hidden="true">
        <span class="baseline-track-fill" :style="{ width: `${baselineProgressPct}%` }"></span>
      </div>

      <div v-if="!baselineDone" class="target-block">
        <p class="target-label">Throw at</p>
        <div class="target-value">{{ currentBaselineTarget.label }}</div>
      </div>

      <div v-else class="complete-block">
        <p class="complete-kicker">Baseline set</p>
        <p class="complete-value">{{ Math.round(profile.model.sigmaMm) }}mm <span class="complete-unit">sigma</span></p>
        <p class="complete-text">
          Your starting accuracy profile is ready. Outshot will keep learning from 501 matches.
        </p>
      </div>
    </div>

    <div v-if="!baselineDone" class="input-pad-wrap">
      <ScoreInputPad @score="handleBaselineScore" @undo="undoBaselineSample" />
    </div>

    <div class="baseline-meta">
      <div class="baseline-actions">
        <button type="button" class="btn-ghost" :disabled="baselineProgress === 0" @click="undoBaselineSample">Undo last</button>
        <button v-if="!baselineDone" type="button" class="btn-ghost" @click="requestRetake">Retake</button>
        <button v-if="baselineDone" type="button" class="btn-primary" @click="finishBaselineToHome">Go to home</button>
      </div>

      <div v-if="showRetakeConfirm" class="confirm-row">
        <span class="confirm-text">Reset baseline and start over?</span>
        <button type="button" class="btn-tonal-sm" @click="confirmRetake">Reset</button>
        <button type="button" class="btn-tonal-sm btn-tonal-muted" @click="cancelRetake">Cancel</button>
      </div>
    </div>

    <div class="recent-block">
      <div class="recent-head">
        <span class="recent-title">Recent throws</span>
        <span class="recent-count">{{ profile.model.sampleCount }} recorded</span>
      </div>
      <ul v-if="recentBaselineSamples.length > 0" class="recent-list">
        <li v-for="sample in recentBaselineSamples" :key="sample.id" class="recent-item">
          <span class="recent-aim">Aim {{ sample.suggestedLabel }}</span>
          <span class="recent-hit">Hit {{ sample.actualSegment.label }}</span>
        </li>
      </ul>
      <p v-else class="recent-empty">Your last 3 throws will appear here.</p>
    </div>
  </section>
</template>
