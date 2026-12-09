/**
 * App-wide state and actions (profile, settings, match, cheatsheet, navigation).
 * One shared instance: App.vue and every view read from the same store via useApp().
 */
import { computed, ref, watch } from 'vue'
import { createBaselineSample, suggestNextBaselineTarget } from '../baseline/baseline'
import { createDefaultProfile } from '../shared/profile'
import { fitCombinedModel, learningStats, samplesFromDartLog, sampleWeight } from '../math/aimInference'
import { compareRoutes, formatPct } from '../math/recommend'
import { DEFAULT_THREAT, opponentThreat, powerAdvice } from '../math/powerscore'
import { getAimTarget } from '../math/targets'
import { getProRoute } from '../math/proRoutes'
import { loadProfile, loadSettings, saveProfile, saveSettings, loadActiveMatch, saveActiveMatch, clearActiveMatch, appendMatchHistory, loadMatchHistory, MAX_MATCH_SAMPLES, loadCheatsheet, saveCheatsheet, isMatchCounted, markMatchCounted, resetAllData } from '../shared/storage/localStore'
import { SHEET_GROUPS, buildCheatsheet, filterEntries, groupEntries, sheetKeyFor, sortByPct, type CheatsheetV1, type SheetFilter, type SheetSort } from '../cheatsheet/cheatsheet'
import { CPU_LEVELS, applyCpuDart, applyHumanDart, createMatch, currentTurnScore,finalizeCpuTurn, getCpuLevel, humanThreeDartAvg, isMatchComplete, submitHumanTurn, undoHumanDart } from '../501/game501'
import { planCpuTurn } from '../501/cpuOpponent'
import { READINESS_TARGET, isPersonalizedReady, readinessPct, statusLabel as homeStatusLabel, statusNote as homeStatusNote } from '../home/homeStatus'
import { homeStats } from '../home/homeStats'
import type { Segment } from '../shared/types/darts'
import type { ProfileV1 } from '../shared/types/profile'
import type { AppSettingsV1 } from '../shared/storage/localStore'
import type { CpuLevelId, MatchHistoryEntry, MatchState, TurnState } from '../shared/types/game'

export type ScreenId = 'home' | 'welcome' | 'baseline' | 'match' | 'cheatsheet'

export interface NavItem {
  id: ScreenId
  label: string
  icon: string
}

function createStore() {

  const navItems: NavItem[] = [
    { id: 'home', label: 'Home', icon: 'home' },
    { id: 'baseline', label: 'Baseline', icon: 'target' },
    { id: 'match', label: '501', icon: 'play' },
    { id: 'cheatsheet', label: 'Cheatsheet', icon: 'list' },
  ]

  const activeScreen = ref<ScreenId>('home')
  const profile = ref<ProfileV1>(loadProfile())
  const settings = ref<AppSettingsV1>(loadSettings())
  const baselineHintDismissed = ref(false)
  const showRetakeConfirm = ref(false)
  const showBaselineInfo = ref(false)
  const showShortcuts = ref(false)
  const showSheetInfo = ref(false)
  const baselineJustCompleted = ref(false)

  const readinessTarget = READINESS_TARGET

  const baselineComplete = computed(() => profile.value.baselineComplete)
  /** The Outshot wordmark bar only appears on Home and Welcome (user decision). */
  const showTopbar = computed(() => activeScreen.value === 'home' || activeScreen.value === 'welcome')
  const matchesPlayed = computed(() => settings.value.matchesPlayed)
  const readiness = computed(() => ({ baselineComplete: baselineComplete.value, matchesPlayed: matchesPlayed.value }))
  const canUsePersonalized = computed(() => isPersonalizedReady(readiness.value))
  const statusLabel = computed(() => homeStatusLabel(readiness.value))
  const statusNote = computed(() => homeStatusNote(readiness.value))
  const readinessWidth = computed(() => `${readinessPct(readiness.value)}%`)

  const currentBaselineTarget = computed(() => {
    const id = profile.value.activeBaselineTargetId
    if (id) return getAimTarget(id) ?? suggestNextBaselineTarget(profile.value.baselineSamples, profile.value.baselineTargetCount)
    return suggestNextBaselineTarget(profile.value.baselineSamples, profile.value.baselineTargetCount)
  })

  const baselineProgress = computed(() => profile.value.baselineSamples.length)
  const baselineTargetCount = computed(() => profile.value.baselineTargetCount)
  const baselineProgressPct = computed(() => {
    if (baselineTargetCount.value <= 0) return 0
    return Math.min(100, (baselineProgress.value / baselineTargetCount.value) * 100)
  })

  const recentBaselineSamples = computed(() => {
    return [...profile.value.baselineSamples].slice(-3).reverse()
  })

  const baselineDone = computed(() => profile.value.baselineComplete)

  /* ---------------- Match (Phase 2) ---------------- */
  const match = ref<MatchState | null>(loadActiveMatch())
  const selectedCpuLevel = ref<CpuLevelId>(match.value?.config.cpuLevel ?? 'pub')
  const cpuThinking = ref(false)
  const showNewMatchConfirm = ref(false)
  const showResetConfirm = ref(false)
  const showMenu = ref(false)
  let cpuTimer: number | null = null
  let cpuToken = 0

  const humanAvgDisplay = computed(() => {
    if (!match.value) return '0.0'
    return humanThreeDartAvg(match.value).toFixed(1)
  })

  function visitTotal(turn: TurnState): number {
    return turn.darts.reduce((sum, d) => sum + (d.isBust ? 0 : d.segment.score), 0)
  }

  function cpuLevelLabel(id: CpuLevelId): string {
    return getCpuLevel(id).label
  }

  function persistMatch(next: MatchState | null): void {
    match.value = next
    if (next) saveActiveMatch(next)
    else clearActiveMatch()
  }

  /** Completed-match history (last 20) and the Home statistics derived from it. */
  const matchHistory = ref<MatchHistoryEntry[]>(loadMatchHistory())
  const stats = computed(() => homeStats(matchHistory.value))

  function finishMatchIfComplete(next: MatchState): MatchState {
    if (!isMatchComplete(next)) return next
    // increment matchesPlayed once per completed match (idempotent by checking history absence)
    const alreadyCounted = isMatchCounted(next.matchId)
    if (!alreadyCounted) {
      const entry: MatchHistoryEntry = {
        version: 1,
        matchId: next.matchId,
        cpuLevel: next.config.cpuLevel,
        winner: next.leg.winner ?? 'cpu',
        humanDartsThrown: next.leg.humanDartsThrown,
        cpuDartsThrown: next.leg.cpuDartsThrown,
        humanThreeDartAvg: humanThreeDartAvg(next),
        completedAt: next.leg.endedAt ?? new Date().toISOString(),
        humanDartLog: next.humanDartLog,
      }
      appendMatchHistory(entry)
      matchHistory.value = loadMatchHistory()
      markMatchCounted(next.matchId)
      learnFromMatch(next)
      persistSettings({ ...settings.value, matchesPlayed: Math.min(9999, settings.value.matchesPlayed + 1) })
    }
    return next
  }

  /* ---------------- Personalized checkouts (Phase 4) ---------------- */
  const advisorScore = ref(81)
  const advisorScoreInput = ref(81)
  const advisorDarts = ref(3)

  const advisorOpponentCanFinish = ref(false)

  function clampScore(n: number): number {
    return Number.isFinite(n) ? Math.min(501, Math.max(2, Math.round(n))) : 81
  }

  const powerTip = computed(() => {
    if (!canUsePersonalized.value || activeScreen.value !== 'cheatsheet') return null
    const threat = advisorOpponentCanFinish.value ? DEFAULT_THREAT : 0
    const a = powerAdvice(advisorScore.value, advisorDarts.value, profile.value.model, threat)
    return a.mode === 'finish' ? null : a
  })
  function commitAdvisorScore(): void {
    advisorScore.value = clampScore(Number(advisorScoreInput.value))
    advisorScoreInput.value = advisorScore.value
  }
  function stepAdvisorScore(delta: number): void {
    advisorScore.value = clampScore(advisorScore.value + delta)
    advisorScoreInput.value = advisorScore.value
  }

  const advice = computed(() => {
    if (!canUsePersonalized.value || activeScreen.value !== 'cheatsheet') return null
    return compareRoutes(advisorScore.value, advisorDarts.value, profile.value.model)
  })

  /**
   * Route shown during a match when the player is on a finish: the personal
   * (cheatsheet) route once unlocked, otherwise the pro route with a short reason.
   */
  const matchRoute = computed(() => {
    const m = match.value
    if (!m || activeScreen.value !== 'match') return null
    const turn = m.leg.currentTurn
    if (m.leg.winner || turn.player !== 'human' || turn.busted || turn.checkout) return null
    const dartsLeft = 3 - turn.darts.length
    if (dartsLeft <= 0) return null
    const score = currentTurnScore(turn)

    if (canUsePersonalized.value) {
      // Powerscoring: weigh "go for it" against setting up, given whether the CPU can finish next turn.
      const cpuLevel = getCpuLevel(m.config.cpuLevel)
      const threat = opponentThreat(m.leg.cpuScore, { sigmaMm: cpuLevel.sigmaMm, biasMm: { x: 0, y: 0 } })
      const power = powerAdvice(score, dartsLeft, profile.value.model, threat)
      if (power.mode === 'score') return null
      const c = compareRoutes(score, dartsLeft, profile.value.model)
      const goRoute = c.finishable && c.personal.aimIds.length > 0
        ? { labels: c.personal.labels, pct: formatPct(c.personal.finishProb) }
        : null

      // Powerscore section whenever the advised dart is not itself the finishing dart
      // (from the start of the visit too); the finish route is the "feeling it?" alternative.
      const showPower = power.intendedLeave !== null && power.intendedLeave > 0
      if (showPower) {
        const cpuNote = threat === 0 ? `CPU on ${m.leg.cpuScore} can't finish next turn. ` : ''
        let note: string
        if (power.mode === 'setup') {
          note = cpuNote + (threat === 0 ? 'Set up, don\'t gamble.' : 'Better odds than going for it now.')
          if (power.goForItProb !== null) note += ` ${formatPct(power.twoVisitProb)} over two visits vs ${formatPct(power.goForItProb)} going for it.`
        } else {
          note = `${cpuNote}${power.aimLabel} is your best dart either way: it keeps the finish on, and a miss into the single still sets you up.`
        }
        return {
          personal: true, setup: true, score,
          labels: [power.aimLabel], leave: power.intendedLeave,
          pct: formatPct(power.twoVisitProb), note, goRoute,
        }
      }
      if (!goRoute) return null
      return { personal: true, setup: false, score, labels: goRoute.labels, leave: null, pct: goRoute.pct, note: '', goRoute: null }
    }

    const full = getProRoute(score, 3)
    if (!full || full.length > dartsLeft) return null
    const labels = full.map((id) => getAimTarget(id)?.label ?? id)
    const left = Math.max(0, readinessTarget - matchesPlayed.value)
    const note = !baselineComplete.value
      ? 'Your own route unlocks after the baseline and 3 matches.'
      : `Your own route unlocks in ${left} more match${left === 1 ? '' : 'es'}.`
    return { personal: false, setup: false, score, labels, leave: null, pct: '', note, goRoute: null }
  })

  /* ---------------- Cheatsheet (Phase 5) ---------------- */
  const storedSheet = loadCheatsheet()
  const sheet = ref<CheatsheetV1 | null>(storedSheet.sheet)
  const sheetFilter = ref<SheetFilter>(storedSheet.filter)
  const sheetBuilding = ref(false)

  const sheetFilterOptions = computed<{ id: SheetFilter; label: string }[]>(() => {
    const differs = sheet.value ? sheet.value.entries.filter((e) => !e.sameAsPro).length : 0
    return [
      { id: 'all', label: 'All' },
      { id: 'differs', label: `Not pro (${differs})` },
      ...SHEET_GROUPS.map((g) => ({ id: g.id as SheetFilter, label: g.label })),
    ]
  })

  const sheetSort = ref<SheetSort>('score')
  /** By score: grouped into finish bands. By %: one list, highest chance first. */
  const sheetGroups = computed(() => {
    if (!sheet.value) return []
    const entries = filterEntries(sheet.value.entries, sheetFilter.value)
    if (sheetSort.value === 'score') return groupEntries(entries)
    return entries.length ? [{ group: { id: 'by-pct', label: 'Highest % first', min: 2, max: 170 }, entries: sortByPct(entries) }] : []
  })

  /** Home: the player's highest-probability checkouts from their personal sheet. */
  /** Filter for the Home card: routes that need exactly 1, 2 or 3 darts. */
  const bestCheckoutDarts = ref<1 | 2 | 3>(2)
  const bestCheckoutsReady = computed(() => !!sheet.value && canUsePersonalized.value)
  const bestCheckouts = computed(() =>
    sheet.value && canUsePersonalized.value
      ? sortByPct(sheet.value.entries.filter((e) => e.route.length === bestCheckoutDarts.value)).slice(0, 5)
      : [],
  )

  function setSheetFilter(f: SheetFilter): void {
    sheetFilter.value = f
    saveCheatsheet({ sheet: sheet.value, filter: f })
  }

  /** Build (or rebuild after learning changed the model) off the click path so the screen paints first. */
  function ensureSheet(): void {
    if (!canUsePersonalized.value || sheetBuilding.value) return
    const model = profile.value.model
    if (sheet.value && sheet.value.modelKey === sheetKeyFor(model)) return
    sheetBuilding.value = true
    window.setTimeout(() => {
      const built = buildCheatsheet(profile.value.model)
      sheet.value = built
      saveCheatsheet({ sheet: built, filter: sheetFilter.value })
      sheetBuilding.value = false
    }, 30)
  }

  watch(
    () => [activeScreen.value, canUsePersonalized.value, profile.value.model.sigmaMm, profile.value.model.biasMm.x, profile.value.model.biasMm.y],
    () => { if (activeScreen.value === 'cheatsheet' || activeScreen.value === 'home') ensureSheet() },
    { immediate: true },
  )

  /* ---------------- Learning (Phase 3) ---------------- */
  const learning = computed(() => learningStats(profile.value.matchSamples))
  const lastLearned = ref<{ matchId: string; darts: number; finishDarts: number } | null>(null)

  function refitModel(baseline: ProfileV1['baselineSamples'], matchSamples: ProfileV1['matchSamples'], now: string): ProfileV1['model'] {
    const fit = fitCombinedModel(baseline, matchSamples)
    return { sigmaMm: fit.sigmaMm, biasMm: fit.biasMm, sampleCount: fit.sampleCount, confidence: fit.confidence, updatedAt: now }
  }

  function learnFromMatch(m: MatchState): void {
    const p = profile.value
    if (p.learnedMatchIds.includes(m.matchId)) return
    const fresh = samplesFromDartLog(m.humanDartLog, p.model)
    const matchSamples = [...p.matchSamples, ...fresh].slice(-MAX_MATCH_SAMPLES)
    const now = new Date().toISOString()
    persistProfile({
      ...p,
      matchSamples,
      learnedMatchIds: [...p.learnedMatchIds, m.matchId].slice(-200),
      model: refitModel(p.baselineSamples, matchSamples, now),
      updatedAt: now,
    })
    const used = fresh.filter((s) => sampleWeight(s) > 0)
    lastLearned.value = { matchId: m.matchId, darts: used.length, finishDarts: used.filter((s) => s.context === 'finish').length }
  }

  /** Settings → Reset all data: wipe every Outshot key and restart at the welcome screen. */
  function confirmResetAll(): void {
    stopCpuPlayback()
    resetAllData()
    window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
    window.location.reload()
  }

  function stopCpuPlayback(): void {
    cpuToken += 1
    cpuThinking.value = false
    if (cpuTimer !== null) {
      window.clearTimeout(cpuTimer)
      cpuTimer = null
    }
  }

  /** Pause on the CPU's finished visit so the player can see what happened (not an animation, so kept with reduced motion). */
  const CPU_VISIT_HOLD_MS = 1600

  function scheduleCpuPlayback(): void {
    if (!match.value) return
    const m = match.value
    if (m.status !== 'playing' || m.leg.currentPlayer !== 'cpu' || m.leg.winner) return

    stopCpuPlayback()
    const token = cpuToken
    cpuThinking.value = true

    // Resume-safe: continue a partly thrown visit instead of replanning from scratch.
    const turn = m.leg.currentTurn
    const visitOver = turn.busted || turn.checkout || turn.darts.length >= 3
    const darts = visitOver
      ? []
      : planCpuTurn(currentTurnScore(turn), m.config.cpuLevel).darts.slice(0, 3 - turn.darts.length)
    const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const delay = prefersReduced ? 0 : 650

    let index = 0
    const step = () => {
      if (token !== cpuToken) return
      const current = match.value
      if (!current || current.status !== 'playing' || current.leg.currentPlayer !== 'cpu' || current.leg.winner) {
        cpuThinking.value = false
        return
      }

      if (index >= darts.length) {
        // finalize if needed
        if (!current.leg.currentTurn.confirmed) {
          const finalized = finalizeCpuTurn(current)
          const done = finishMatchIfComplete(finalized)
          persistMatch(done)
        }
        cpuThinking.value = false
        if (match.value && match.value.status === 'playing' && match.value.leg.currentPlayer === 'cpu' && !match.value.leg.winner) {
          scheduleCpuPlayback()
        }
        return
      }

      const seg = darts[index++]
      // Keep the visit open so the last dart stays on screen; finalize after a pause.
      const next = applyCpuDart(current, seg, new Date(), false)
      persistMatch(next)
      const t = next.leg.currentTurn
      const visitDone = t.busted || t.checkout || t.darts.length >= 3 || index >= darts.length
      cpuTimer = window.setTimeout(step, visitDone ? CPU_VISIT_HOLD_MS : delay)
    }

    cpuTimer = window.setTimeout(step, visitOver ? CPU_VISIT_HOLD_MS : delay)
  }

  function startNewMatch(): void {
    stopCpuPlayback()
    showNewMatchConfirm.value = false
    const m = createMatch(selectedCpuLevel.value)
    persistMatch(m)
  }

  /** Dev preview helper: count one extra completed match. */
  function recordDemoMatch(): void {
    persistSettings({ ...settings.value, matchesPlayed: Math.min(9999, settings.value.matchesPlayed + 1) })
  }

  function confirmNewMatch(): void {
    if (!match.value || match.value.leg.winner) {
      showNewMatchConfirm.value = false
      // go back to setup by clearing match
      stopCpuPlayback()
      clearActiveMatch()
      match.value = null
      return
    }
    showNewMatchConfirm.value = true
  }

  function handleMatchScore(segment: Segment): void {
    if (!match.value) return
    if (match.value.status !== 'playing' || match.value.leg.currentPlayer !== 'human' || match.value.leg.winner) return
    showNewMatchConfirm.value = false
    const next = applyHumanDart(match.value, segment)
    const done = finishMatchIfComplete(next)
    persistMatch(done)
    if (done.status === 'playing' && done.leg.currentPlayer === 'cpu') {
      scheduleCpuPlayback()
    }
  }

  function undoMatchDart(): void {
    if (!match.value) return
    const next = undoHumanDart(match.value)
    persistMatch(next)
  }

  function submitMatchTurn(): void {
    if (!match.value) return
    if (match.value.leg.currentPlayer !== 'human') return
    const next = submitHumanTurn(match.value)
    const done = finishMatchIfComplete(next)
    persistMatch(done)
    if (done.status === 'playing' && done.leg.currentPlayer === 'cpu') {
      scheduleCpuPlayback()
    }
  }

  /* ---------------- Storage / nav ---------------- */
  function persistProfile(next: ProfileV1 = profile.value): void {
    profile.value = next
    saveProfile(next)
  }

  function persistSettings(next: AppSettingsV1 = settings.value): void {
    settings.value = next
    saveSettings(next)
  }

  function screenFromLocation(): ScreenId {
    const raw = window.location.hash.replace('#', '')
    if (raw === 'welcome' || raw === 'baseline' || raw === 'match' || raw === 'cheatsheet' || raw === 'home') return raw
    return 'home'
  }

  function syncFromLocation(): void {
    activeScreen.value = screenFromLocation()
    if (activeScreen.value === 'match') maybeResumeCpu()
  }

  function navigate(screen: ScreenId, replace = false): void {
    const nextHash = `#${screen}`
    const url = `${window.location.pathname}${window.location.search}${nextHash}`
    const state = { screen }
    const onOverlay = (window.history.state as { overlay?: boolean } | null)?.overlay === true
    if (onOverlay && window.location.hash !== nextHash) {
      // Leaving a screen with an open confirm: the new screen takes over the panel's history entry.
      closeAllConfirms()
      window.history.replaceState(state, '', url)
    } else if (replace) {
      window.history.replaceState(state, '', url)
    } else if (window.location.hash !== nextHash) {
      window.history.pushState(state, '', url)
    }
    // Same screen: leave history alone (an open confirm panel may own the top entry).
    activeScreen.value = screen
    if (screen === 'match') maybeResumeCpu()
  }

  /*
   * Confirm panels own a history entry, so the phone/browser back button closes
   * the panel instead of leaving the screen (AGENTS.md back-button rule).
   */
  const anyConfirmOpen = computed(() => showNewMatchConfirm.value || showRetakeConfirm.value || showResetConfirm.value || showMenu.value || showBaselineInfo.value || showShortcuts.value || showSheetInfo.value)

  function closeAllConfirms(): void {
    showNewMatchConfirm.value = false
    showRetakeConfirm.value = false
    showResetConfirm.value = false
    showMenu.value = false
    showBaselineInfo.value = false
    showShortcuts.value = false
    showSheetInfo.value = false
  }

  watch(anyConfirmOpen, (open) => {
    const onOverlay = (window.history.state as { overlay?: boolean } | null)?.overlay === true
    if (open && !onOverlay) {
      window.history.pushState({ ...(window.history.state ?? {}), overlay: true }, '', window.location.href)
    } else if (!open && onOverlay) {
      window.history.back()
    }
  })

  function handlePopState(): void {
    if (anyConfirmOpen.value) closeAllConfirms()
    syncFromLocation()
  }

  function markWelcomeSeen(): void {
    if (!settings.value.hasSeenWelcome) {
      persistSettings({ ...settings.value, hasSeenWelcome: true })
    }
  }

  function ensureBaselineTarget(): void {
    if (profile.value.baselineComplete) return
    if (profile.value.activeBaselineTargetId && getAimTarget(profile.value.activeBaselineTargetId)) return
    const target = suggestNextBaselineTarget(profile.value.baselineSamples, profile.value.baselineTargetCount)
    persistProfile({
      ...profile.value,
      activeBaselineTargetId: target.id,
      updatedAt: new Date().toISOString(),
    })
  }

  function startBaseline(): void {
    markWelcomeSeen()
    baselineJustCompleted.value = false
    showRetakeConfirm.value = false
    if (!profile.value.baselineComplete) {
      ensureBaselineTarget()
    }
    navigate('baseline')
  }

  function retakeBaseline(): void {
    markWelcomeSeen()
    baselineJustCompleted.value = false
    if (profile.value.baselineSamples.length === 0 && !profile.value.baselineComplete) {
      ensureBaselineTarget()
      showRetakeConfirm.value = false
      navigate('baseline')
      return
    }
    showRetakeConfirm.value = true
    if (!profile.value.baselineComplete) ensureBaselineTarget()
    navigate('baseline')
  }

  function beginFreshBaseline(): void {
    const now = new Date().toISOString()
    const fresh = createDefaultProfile()
    const next: ProfileV1 = {
      ...fresh,
      // Keep what was learned from matches; only the baseline restarts.
      matchSamples: profile.value.matchSamples,
      learnedMatchIds: profile.value.learnedMatchIds,
      createdAt: profile.value.createdAt || fresh.createdAt,
      updatedAt: now,
      model: refitModel([], profile.value.matchSamples, now),
    }
    persistProfile(next)
    baselineHintDismissed.value = false
    baselineJustCompleted.value = false
    showRetakeConfirm.value = false
    ensureBaselineTarget()
    navigate('baseline')
  }

  function handleBaselineScore(segment: Segment): void {
    if (profile.value.baselineComplete) return
    const target = currentBaselineTarget.value
    const sample = createBaselineSample(target, segment)
    const samples = [...profile.value.baselineSamples, sample]
    const complete = samples.length >= profile.value.baselineTargetCount
    let nextTargetId: string | null = null
    if (!complete) {
      nextTargetId = suggestNextBaselineTarget(samples, profile.value.baselineTargetCount).id
    }
    const now = new Date().toISOString()
    persistProfile({
      ...profile.value,
      baselineSamples: samples,
      baselineComplete: complete,
      activeBaselineTargetId: nextTargetId,
      model: refitModel(samples, profile.value.matchSamples, now),
      updatedAt: now,
    })

    if (complete) {
      baselineJustCompleted.value = true
    }
  }

  function undoBaselineSample(): void {
    if (profile.value.baselineSamples.length === 0) return
    const samples = profile.value.baselineSamples.slice(0, -1)
    const nextTarget = samples.length < profile.value.baselineTargetCount
      ? (profile.value.baselineSamples[profile.value.baselineSamples.length - 1]?.suggestedTargetId ?? suggestNextBaselineTarget(samples, profile.value.baselineTargetCount).id)
      : null
    const now = new Date().toISOString()
    persistProfile({
      ...profile.value,
      baselineSamples: samples,
      baselineComplete: false,
      activeBaselineTargetId: nextTarget,
      model: refitModel(samples, profile.value.matchSamples, now),
      updatedAt: now,
    })
    baselineJustCompleted.value = false
  }

  function requestRetake(): void {
    showRetakeConfirm.value = true
  }

  function cancelRetake(): void {
    showRetakeConfirm.value = false
  }

  function confirmRetake(): void {
    showRetakeConfirm.value = false
    beginFreshBaseline()
  }

  function finishBaselineToHome(): void {
    baselineJustCompleted.value = false
    markWelcomeSeen()
    navigate('home')
  }

  /** True only while Welcome is shown as the first-launch screen (not as "About" from the menu). */
  const welcomeFirstRun = ref(false)

  function openWelcome(): void {
    welcomeFirstRun.value = false
    markWelcomeSeen()
    navigate('welcome')
  }

  function goHome(): void {
    navigate('home')
  }

  function openCheatsheet(): void {
    if (!canUsePersonalized.value) return
    navigate('cheatsheet')
  }

  function maybeResumeCpu(): void {
    if (match.value && match.value.status === 'playing' && match.value.leg.currentPlayer === 'cpu' && !match.value.leg.winner) {
      scheduleCpuPlayback()
    }
  }

  /** Called once from App.vue onMounted. */
  function init(): void {
    profile.value = loadProfile()
    settings.value = loadSettings()
    match.value = loadActiveMatch()

    const initial = screenFromLocation()
    const shouldForceWelcome = !profile.value.baselineComplete && !settings.value.hasSeenWelcome
    const normalizedHash = `#${initial}`

    window.history.replaceState({ screen: 'home' }, '', `${window.location.pathname}${window.location.search}#home`)

    if (shouldForceWelcome) {
      markWelcomeSeen()
      window.history.pushState({ screen: 'welcome' }, '', `${window.location.pathname}${window.location.search}#welcome`)
      activeScreen.value = 'welcome'
      welcomeFirstRun.value = true
    } else {
      if (normalizedHash !== '#home') {
        window.history.pushState({ screen: initial }, '', `${window.location.pathname}${window.location.search}${normalizedHash}`)
      }
      syncFromLocation()
    }

    // Resume baseline target if needed.
    if (!profile.value.baselineComplete && profile.value.baselineSamples.length > 0) {
      ensureBaselineTarget()
    }

    maybeResumeCpu()
    window.addEventListener('popstate', handlePopState)
  }

  function dispose(): void {
    stopCpuPlayback()
    window.removeEventListener('popstate', handlePopState)
  }

  return {
    navItems,
    activeScreen,
    profile,
    settings,
    baselineHintDismissed,
    showRetakeConfirm,
    showBaselineInfo,
    showShortcuts,
    showSheetInfo,
    sheetSort,
    baselineJustCompleted,
    readinessTarget,
    baselineComplete,
    showTopbar,
    matchesPlayed,
    canUsePersonalized,
    statusLabel,
    statusNote,
    readinessWidth,
    currentBaselineTarget,
    baselineProgress,
    baselineTargetCount,
    baselineProgressPct,
    recentBaselineSamples,
    baselineDone,
    match,
    selectedCpuLevel,
    cpuThinking,
    showNewMatchConfirm,
    showResetConfirm,
    showMenu,
    humanAvgDisplay,
    visitTotal,
    cpuLevelLabel,
    persistMatch,
    finishMatchIfComplete,
    advisorScore,
    advisorScoreInput,
    advisorDarts,
    advisorOpponentCanFinish,
    clampScore,
    powerTip,
    commitAdvisorScore,
    stepAdvisorScore,
    advice,
    matchRoute,
    storedSheet,
    sheet,
    sheetFilter,
    sheetBuilding,
    sheetFilterOptions,
    sheetGroups,
    setSheetFilter,
    ensureSheet,
    learning,
    lastLearned,
    refitModel,
    learnFromMatch,
    confirmResetAll,
    stopCpuPlayback,
    CPU_VISIT_HOLD_MS,
    scheduleCpuPlayback,
    startNewMatch,
    recordDemoMatch,
    stats,
    bestCheckouts,
    bestCheckoutDarts,
    bestCheckoutsReady,
    confirmNewMatch,
    handleMatchScore,
    undoMatchDart,
    submitMatchTurn,
    persistProfile,
    persistSettings,
    screenFromLocation,
    syncFromLocation,
    navigate,
    anyConfirmOpen,
    closeAllConfirms,
    handlePopState,
    markWelcomeSeen,
    ensureBaselineTarget,
    startBaseline,
    retakeBaseline,
    beginFreshBaseline,
    handleBaselineScore,
    undoBaselineSample,
    requestRetake,
    cancelRetake,
    confirmRetake,
    finishBaselineToHome,
    openWelcome,
    welcomeFirstRun,
    goHome,
    openCheatsheet,
    maybeResumeCpu,
    init,
    dispose,
    CPU_LEVELS,
    formatPct,
  }
}

let store: ReturnType<typeof createStore> | null = null

export function useApp() {
  if (!store) store = createStore()
  return store
}
