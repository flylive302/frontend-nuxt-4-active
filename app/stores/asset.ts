// Ephemeral session state for asset download tracking.

import { defineStore } from 'pinia'
import type { DownloadProgress } from '~/types/asset/asset'

export const useAssetStore = defineStore('asset', () => {
  const phase = ref<'idle' | 'downloading' | 'complete' | 'partial' | 'error'>('idle')

  const progress = ref<DownloadProgress | null>(null)

  const error = ref<string | null>(null)

  const failedTotal = ref(0)

  const failedUrls = ref<string[]>([])

  /**
   * Delivery triggers, one-way for the session.
   * `bootSettled`: the first screen has settled (home feed on screen, or the
   * fallback timer). `roomEntered`: the user entered a room.
   */
  const bootSettled = ref(false)
  const roomEntered = ref(false)

  /** Once-per-session markers for the automatic passes. */
  const bootPassStarted = ref(false)
  const roomPassStarted = ref(false)

  const isDownloading = computed(() => phase.value === 'downloading')

  const isComplete = computed(() => phase.value === 'complete')

  const isPartial = computed(() => phase.value === 'partial')

  const completedCount = computed(() => progress.value?.completed ?? 0)

  const totalCount = computed(() => progress.value?.total ?? 0)

  const downloadPercent = computed(() => {
    if (!progress.value || progress.value.total === 0) return 0
    return Math.round((progress.value.completed / progress.value.total) * 100)
  })

  function setPhase(newPhase: typeof phase.value): void {
    phase.value = newPhase
  }

  function setProgress(newProgress: DownloadProgress | null): void {
    progress.value = newProgress
  }

  function setError(message: string | null): void {
    error.value = message
  }

  function markFailed(url: string): void {
    failedTotal.value++
    failedUrls.value = [...failedUrls.value, url]
  }

  function resetFailures(): void {
    failedTotal.value = 0
    failedUrls.value = []
  }

  function markBootSettled(): void {
    bootSettled.value = true
  }

  function markRoomEntered(): void {
    roomEntered.value = true
  }

  function markBootPassStarted(): void {
    bootPassStarted.value = true
  }

  function markRoomPassStarted(): void {
    roomPassStarted.value = true
  }

  function reset(): void {
    phase.value = 'idle'
    progress.value = null
    error.value = null
    failedTotal.value = 0
    failedUrls.value = []
  }

  return {
    phase,
    progress,
    error,
    failedTotal,
    failedUrls,
    bootSettled,
    roomEntered,
    bootPassStarted,
    roomPassStarted,

    isDownloading,
    isComplete,
    isPartial,
    completedCount,
    totalCount,
    downloadPercent,

    setPhase,
    setProgress,
    setError,
    markFailed,
    resetFailures,
    markBootSettled,
    markRoomEntered,
    markBootPassStarted,
    markRoomPassStarted,
    reset,
  }
})
