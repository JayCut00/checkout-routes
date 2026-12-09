<script setup lang="ts">
/** Cheatsheet: personal route for every finish, plus a look-up for any score. */
import { useApp } from '../app/useApp'
import AppIcon from '../shared/components/AppIcon.vue'

const {
  advice,
  advisorDarts,
  advisorOpponentCanFinish,
  advisorScoreInput,
  baselineComplete,
  canUsePersonalized,
  commitAdvisorScore,
  formatPct,
  goHome,
  matchesPlayed,
  navigate,
  powerTip,
  readinessTarget,
  setSheetFilter,
  sheet,
  sheetBuilding,
  sheetFilter,
  sheetFilterOptions,
  sheetGroups,
  sheetSort,
  showSheetInfo,
  stepAdvisorScore,
} = useApp()
</script>

<template>
  <section class="screen" aria-labelledby="sheet-title">
    <p class="kicker">Cheatsheet</p>
    <div class="title-row">
      <h1 id="sheet-title" class="page-title">Your checkout routes.</h1>
      <button
        type="button"
        class="info-btn"
        :class="{ 'is-open': showSheetInfo }"
        :aria-expanded="showSheetInfo"
        aria-controls="sheet-info"
        aria-label="About the cheatsheet"
        @click="showSheetInfo = !showSheetInfo"
      >
        <span aria-hidden="true">i</span>
      </button>
    </div>
    <div v-if="showSheetInfo" id="sheet-info" class="info-panel">
      <p><strong class="hint-strong">What it is:</strong> the best route for every finish from 170 down to 2, made for how you throw instead of copied from the pro chart.</p>
      <p><strong class="hint-strong">How it works:</strong> Outshot uses your own accuracy to calculate how likely you are to finish with each possible route, and picks the one with the highest chance. The % is your chance to finish in one visit.</p>
      <p class="info-legend"><span class="legend-swatch differs" aria-hidden="true"></span><span><strong>Green row:</strong> your route differs from the pro chart. The pro route and its % are shown underneath for comparison.</span></p>
      <p class="info-legend"><span class="legend-swatch" aria-hidden="true"></span><span><strong>Plain row:</strong> your best route is the same as the pro chart.</span></p>
      <p><strong class="hint-strong">Progress:</strong> it's unlocked after your baseline and {{ readinessTarget }} games of 501, and every 501 match you finish refines your accuracy, so your routes keep updating as you play.</p>
    </div>

    <div v-if="canUsePersonalized" class="cheatsheet" aria-label="Checkout cheatsheet">
      <div class="sheet-sort">
        <span class="advisor-label" id="sheet-sort-label">Sort</span>
        <div class="segmented" role="radiogroup" aria-labelledby="sheet-sort-label">
          <button
            v-for="s in [{ id: 'score', label: 'Score' }, { id: 'pct', label: 'Highest %' }] as const"
            :key="s.id"
            type="button"
            role="radio"
            class="segmented-btn"
            :class="{ active: sheetSort === s.id }"
            :aria-checked="sheetSort === s.id"
            @click="sheetSort = s.id"
          >{{ s.label }}</button>
        </div>
      </div>
      <div class="sheet-filters" role="radiogroup" aria-label="Filter finishes">
        <button
          v-for="f in sheetFilterOptions"
          :key="f.id"
          type="button"
          role="radio"
          class="filter-chip"
          :class="{ active: sheetFilter === f.id }"
          :aria-checked="sheetFilter === f.id"
          @click="setSheetFilter(f.id)"
        >{{ f.label }}</button>
      </div>

      <p v-if="sheetBuilding || !sheet" class="sheet-status" aria-live="polite">Building your cheatsheet…</p>
      <p v-else-if="sheetGroups.length === 0" class="sheet-status">Your routes match the pro chart everywhere. Nice.</p>

      <template v-else>
        <section v-for="g in sheetGroups" :key="g.group.id" class="sheet-group" :aria-label="`Finishes ${g.group.label}`">
          <h2 class="sheet-group-title">{{ g.group.label }}</h2>
          <ul class="sheet-list">
            <li v-for="e in g.entries" :key="e.score" class="sheet-row" :class="{ differs: !e.sameAsPro }">
              <span class="sheet-score">{{ e.score }}</span>
              <span class="sheet-route">
                <span class="sheet-chips">
                  <span v-for="(l, i) in e.route" :key="i" class="sheet-chip">{{ l }}</span>
                </span>
                <span v-if="!e.sameAsPro" class="sheet-pro">Pro: {{ e.pro.join(' ') }} · {{ formatPct(e.proProb) }}</span>
              </span>
              <span class="sheet-pct">{{ formatPct(e.routeProb) }}</span>
            </li>
          </ul>
        </section>
      </template>
    </div>

    <h2 v-if="canUsePersonalized && advice" class="section-title">Look up any score</h2>
    <div v-if="canUsePersonalized && advice" class="advisor" aria-label="Checkout advisor">
      <div class="advisor-input">
        <span class="advisor-label" id="advisor-score-label">Score left</span>
        <div class="stepper" role="group" aria-labelledby="advisor-score-label">
          <button type="button" class="stepper-btn" aria-label="Lower score" @click="stepAdvisorScore(-1)">−</button>
          <input
            v-model.number="advisorScoreInput"
            class="stepper-value"
            type="number"
            inputmode="numeric"
            min="2"
            max="501"
            aria-label="Score left"
            @change="commitAdvisorScore"
          />
          <button type="button" class="stepper-btn" aria-label="Raise score" @click="stepAdvisorScore(1)">+</button>
        </div>
      </div>
      <div class="advisor-input">
        <span class="advisor-label" id="advisor-darts-label">Darts in hand</span>
        <div class="segmented" role="radiogroup" aria-labelledby="advisor-darts-label">
          <button
            v-for="n in 3"
            :key="n"
            type="button"
            role="radio"
            class="segmented-btn"
            :class="{ active: advisorDarts === n }"
            :aria-checked="advisorDarts === n"
            @click="advisorDarts = n"
          >{{ n }}</button>
        </div>
      </div>

      <div class="advisor-input">
        <span class="advisor-label" id="advisor-opp-label">Opponent can finish?</span>
        <div class="segmented" role="radiogroup" aria-labelledby="advisor-opp-label">
          <button
            v-for="opt in [false, true]"
            :key="String(opt)"
            type="button"
            role="radio"
            class="segmented-btn"
            :class="{ active: advisorOpponentCanFinish === opt }"
            :aria-checked="advisorOpponentCanFinish === opt"
            @click="advisorOpponentCanFinish = opt"
          >{{ opt ? 'Yes' : 'No' }}</button>
        </div>
      </div>

      <div v-if="powerTip" class="route-card route-personal">
        <div class="route-head">
          <span class="route-title">
            <span v-if="powerTip.mode === 'setup'" class="route-badge">Best option</span>
            {{ powerTip.mode === 'setup' ? 'Powerscore' : 'Score' }}
          </span>
          <span v-if="powerTip.mode === 'setup'" class="route-pct">{{ formatPct(powerTip.twoVisitProb) }}<small class="pct-unit"> in 2 visits</small></span>
        </div>
        <div class="route-chips">
          <span class="route-chip">{{ powerTip.aimLabel }}</span>
          <span v-if="powerTip.intendedLeave !== null" class="route-leave">→ leave {{ powerTip.intendedLeave }}</span>
        </div>
        <p class="advisor-explain power-explain">{{ powerTip.explanation }}</p>
      </div>

      <template v-if="advice.finishable">
        <div class="route-card" :class="{ 'route-personal': !powerTip }">
          <div class="route-head">
            <span class="route-title">{{ powerTip ? 'Feeling it? Go for the finish' : advice.sameAsPro ? 'Your route (= pro)' : 'Your route' }}</span>
            <span class="route-pct" :class="{ muted: powerTip }">{{ formatPct(advice.personal.finishProb) }}<small v-if="powerTip" class="pct-unit"> this visit</small></span>
          </div>
          <div class="route-chips">
            <span v-for="(l, i) in advice.personal.labels" :key="i" class="route-chip">{{ l }}</span>
          </div>
          <p v-if="!advice.sameAsPro" class="route-gain">+{{ advice.gainPct.toFixed(1) }} points vs pro route</p>
        </div>
        <div v-if="advice.pro && !advice.sameAsPro" class="route-card">
          <div class="route-head">
            <span class="route-title">Pro route</span>
            <span class="route-pct muted">{{ formatPct(advice.pro.finishProb) }}</span>
          </div>
          <div class="route-chips">
            <span v-for="(l, i) in advice.pro.labels" :key="i" class="route-chip muted">{{ l }}</span>
          </div>
        </div>
      </template>
      <p v-if="!powerTip" class="advisor-explain">{{ advice.explanation }}</p>
      <p class="advisor-foot">Chances are for finishing in this visit, simulated from your learned accuracy.</p>
    </div>

    <div v-if="!canUsePersonalized" class="placeholder">
      <div class="placeholder-mark" aria-hidden="true">
        <AppIcon name="lock" :size="28" />
      </div>
      <p class="placeholder-title">Locked for now</p>
      <p class="placeholder-text">
        <template v-if="!baselineComplete">Complete your baseline, then play {{ readinessTarget }} 501 matches.</template>
        <template v-else>Play {{ readinessTarget - matchesPlayed }} more match{{ readinessTarget - matchesPlayed === 1 ? '' : 'es' }} to unlock.</template>
      </p>
      <div class="unlock-steps" aria-label="Unlock progress">
        <span class="unlock-step" :class="{ done: baselineComplete }">Baseline</span>
        <span v-for="n in readinessTarget" :key="n" class="unlock-step" :class="{ done: matchesPlayed >= n }">Match {{ n }}</span>
      </div>
    </div>

    <div v-if="!canUsePersonalized" class="page-actions">
      <button type="button" class="btn-primary" @click="navigate(!baselineComplete ? 'baseline' : 'match')">
        {{ !baselineComplete ? 'Start baseline' : 'Play 501' }}
      </button>
      <button type="button" class="btn-ghost" @click="goHome">Back home</button>
    </div>
  </section>
</template>
