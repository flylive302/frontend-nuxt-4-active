<script setup lang="ts">
/**
 * DEV-ONLY camera spike rig: one phone sends camera + mic into an MSAB Room,
 * a second device watches. Linked from nowhere. Dev builds only — 404 in prod.
 *
 * Route: /dev/livestream-spike
 */
import { computed, onBeforeUnmount, ref, watch, type ComponentPublicInstance } from 'vue'
import { useLivestreamSpike } from '~/composables/livestream/useLivestreamSpike'
import { SPIKE_CAPTURE_SIZES } from '~/composables/livestream/spikeEncodings'
import { SPIKE_FILTER_MIN_FPS } from '~/composables/livestream/spikeFilterSpeed'
import type { SpikeLayerCount, SpikeRole } from '~/types/livestream-spike'

definePageMeta({ layout: false })

if (!import.meta.dev) {
  throw createError({ statusCode: 404, statusMessage: 'Not Found', fatal: true })
}

const LAYER_OPTIONS: SpikeLayerCount[] = [1, 2, 3]
const NOTES = [
  'Watcher: join BEFORE the sender publishes — video has no catch-up.',
  'The flag only applies to Rooms created after it is set — use a fresh Room id.',
  'Spike Rooms cap ingress at 3 Mbps.',
  'Decode ×2 plays other senders heard in this Room, else your own picture back. Once per join.',
]
const EMPTY = '—'

const {
  phase, role, lastError, settings, stats, previewStream, facing, captureInfo,
  remoteVideoStream, needsTap, filter, decodes, toggleFilter, join, leave, switchCamera, applySettings, resumeAudio,
} = useLivestreamSpike()
const { state: filterState, speedCheck, filterFps, filterLoop, filterError, outputStream: filterStream } = filter
const { tiles, remoteProducerIds, decodeError, busy: decodeBusy, open: openDecodes, close: closeDecodes } = decodes

const roomId = ref('')
const videoEl = ref<HTMLVideoElement | null>(null)

const isIdle = computed(() => phase.value === 'idle')
const isLive = computed(() => phase.value === 'live')
const isSending = computed(() => role.value === 'send')
const shownStream = computed(() =>
  isSending.value ? filterStream.value ?? previewStream.value : remoteVideoStream.value,
)
const fps = computed(() => (isSending.value ? stats.value?.encodeFps : stats.value?.decodeFps) ?? null)
const extrasActive = computed(() => filterState.value !== 'off' || tiles.value.length > 0 || decodeBusy.value)
const filterLabel = computed(() => ({ off: 'Filter on', checking: 'Checking…', on: 'Filter off' })[filterState.value])
const implementation = computed(() => stats.value?.layers.find((l) => l.implementation)?.implementation ?? null)

watch([shownStream, videoEl], ([stream, el]) => {
  if (!el) return
  // Set as a property too: only a muted <video> may autoplay without a tap.
  el.muted = true
  el.srcObject = stream
})

function show(value: string | number | null | undefined): string {
  return value === null || value === undefined ? EMPTY : String(value)
}

function size(width: number | null, height: number | null): string {
  return width === null || height === null ? EMPTY : `${width}×${height}`
}

function active(value: boolean | null): string {
  return value === null ? EMPTY : value ? 'on' : 'PAUSED'
}

function bindTile(el: Element | ComponentPublicInstance | null, stream: MediaStream): void {
  if (!(el instanceof HTMLVideoElement)) return
  el.muted = true
  if (el.srcObject !== stream) el.srcObject = stream
}

function onRoleChange(next: SpikeRole): void {
  role.value = next
}

function onJoin(): void {
  void join(roomId.value, role.value)
}

function onSizeChange(event: Event): void {
  void applySettings({ ...settings.value, sizeLabel: (event.target as HTMLSelectElement).value })
}

function onSimulcastChange(event: Event): void {
  void applySettings({ ...settings.value, simulcast: (event.target as HTMLInputElement).checked })
}

function onDecodesClick(): void {
  if (tiles.value.length) closeDecodes()
  else void openDecodes()
}

function onLayersChange(event: Event): void {
  const layers = Number((event.target as HTMLSelectElement).value) as SpikeLayerCount
  void applySettings({ ...settings.value, layers })
}

onBeforeUnmount(() => {
  void leave()
})
</script>

<template>
  <div class="dev-page">
    <video ref="videoEl" class="dev-video" autoplay playsinline muted />

    <div v-if="tiles.length" class="dev-tiles">
      <div v-for="tile in tiles" :key="tile.key" class="dev-tile">
        <video :ref="(el) => bindTile(el, tile.stream)" class="dev-tile-video" autoplay playsinline muted />
        <p>{{ tile.source }} · decode fps {{ show(tile.stats?.decodeFps) }}</p>
        <p>
          {{ size(tile.stats?.layers[0]?.width ?? null, tile.stats?.layers[0]?.height ?? null) }} ·
          {{ show(tile.stats?.layers[0]?.kbps) }} kbps · {{ show(tile.stats?.layers[0]?.implementation) }}
        </p>
      </div>
    </div>

    <div class="dev-numbers">
      <p v-if="lastError" class="dev-error">{{ lastError }}</p>
      <p>phase {{ phase }} · codec {{ show(stats?.codec) }}</p>
      <p>
        {{ isSending ? 'encode' : 'decode' }} fps {{ show(fps) }}
        <template v-if="isSending">
          · filter fps {{ show(filterFps) }} · capture fps {{ show(stats?.captureFps) }}
        </template>
      </p>
      <p v-for="(layer, i) in stats?.layers ?? []" :key="i">
        {{ layer.rid ?? 'single' }} · {{ active(layer.active) }} · {{ show(layer.kbps) }} kbps ·
        {{ show(layer.fps) }} fps (browser {{ show(layer.reportedFps) }}) ·
        {{ size(layer.width, layer.height) }} · limit {{ show(layer.qualityLimitationReason) }}
      </p>
      <p v-if="!stats?.layers.length">layers {{ EMPTY }}</p>
      <p>{{ isSending ? 'encoder' : 'decoder' }} {{ show(implementation) }}</p>
      <template v-if="isSending">
        <p>filter {{ filterState }} · loop {{ show(filterLoop) }} · needs ≥ {{ SPIKE_FILTER_MIN_FPS }} fps</p>
        <p>speed check {{ show(speedCheck?.reason) }}</p>
        <p v-if="filterError" class="dev-error">filter: {{ filterError }}</p>
        <p>remote pictures heard {{ remoteProducerIds.length }} · tiles {{ tiles.length }}</p>
        <p v-if="decodeError" class="dev-error">decode: {{ decodeError }}</p>
      </template>
      <p v-if="isSending">capture {{ show(captureInfo) }} · facing {{ show(facing) }}</p>
      <ul class="dev-notes">
        <li v-for="note in NOTES" :key="note">{{ note }}</li>
      </ul>
    </div>

    <div class="dev-panel">
      <div class="dev-row">
        <input
          v-model="roomId"
          class="dev-input"
          inputmode="numeric"
          placeholder="Room id"
          :disabled="!isIdle"
        >
        <button class="dev-btn" :class="{ 'dev-btn--primary': isSending }" :disabled="!isIdle" @click="onRoleChange('send')">
          Send
        </button>
        <button class="dev-btn" :class="{ 'dev-btn--primary': !isSending }" :disabled="!isIdle" @click="onRoleChange('watch')">
          Watch
        </button>
      </div>
      <div class="dev-row">
        <button class="dev-btn dev-btn--primary" :disabled="!isIdle" @click="onJoin">Join</button>
        <button class="dev-btn" :disabled="isIdle" @click="leave">Leave</button>
        <button class="dev-btn" :disabled="!(isLive && isSending) || filterState !== 'off'" @click="switchCamera">
          Switch camera
        </button>
        <button v-if="needsTap" class="dev-btn dev-btn--primary" @click="resumeAudio">Tap to hear</button>
      </div>
      <div v-if="isSending" class="dev-row">
        <button
          class="dev-btn"
          :class="{ 'dev-btn--primary': filterState === 'on' }"
          :disabled="!isLive || filterState === 'checking'"
          @click="toggleFilter"
        >
          {{ filterLabel }}
        </button>
        <button class="dev-btn" :class="{ 'dev-btn--primary': tiles.length > 0 }" :disabled="!isLive || decodeBusy" @click="onDecodesClick">
          {{ tiles.length ? 'Close tiles' : 'Decode ×2' }}
        </button>
      </div>
      <div class="dev-row">
        <select class="dev-input" :value="settings.sizeLabel" :disabled="extrasActive" @change="onSizeChange">
          <option v-for="s in SPIKE_CAPTURE_SIZES" :key="s.label" :value="s.label">{{ s.label }}</option>
        </select>
        <label class="dev-check">
          <input type="checkbox" :checked="settings.simulcast" :disabled="extrasActive" @change="onSimulcastChange">
          simulcast
        </label>
        <select
          class="dev-input"
          :value="settings.layers"
          :disabled="!settings.simulcast || extrasActive"
          @change="onLayersChange"
        >
          <option v-for="n in LAYER_OPTIONS" :key="n" :value="n">{{ n }} layer{{ n > 1 ? 's' : '' }}</option>
        </select>
      </div>
    </div>
  </div>
</template>

<style scoped>
.dev-page {
  min-height: 100vh;
  /* ~343 px panel at 360 wide + the sender's filter / decode row (52 px). */
  padding-bottom: calc(420px + env(safe-area-inset-bottom, 0px));
  background: #14161c;
  color: #e6e8ee;
}

.dev-video {
  display: block;
  width: 100%;
  height: 50vh;
  object-fit: contain;
  background: #000;
}

.dev-tiles {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 4px;
  padding: 4px;
  font-family: ui-monospace, monospace;
  font-size: 12px;
  line-height: 1.4;
}

.dev-tile-video {
  display: block;
  width: 100%;
  height: 28vh;
  object-fit: cover;
  background: #000;
}

.dev-numbers {
  padding: 8px 12px;
  font-family: ui-monospace, monospace;
  font-size: 15px;
  line-height: 1.5;
}

.dev-error {
  color: #ff5f6d;
  font-weight: 700;
}

.dev-notes {
  margin-top: 8px;
  padding-left: 16px;
  font-family: system-ui, sans-serif;
  font-size: 12px;
  opacity: 0.6;
}

.dev-panel {
  position: fixed;
  right: 0;
  bottom: 0;
  left: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px;
  padding-bottom: calc(12px + env(safe-area-inset-bottom, 0px));
  background: rgb(10 12 16 / 92%);
  border-top: 1px solid #2c3140;
}

.dev-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.dev-input {
  flex: 1 1 120px;
  min-height: 44px;
  padding: 4px 8px;
  border: 1px solid #333a4a;
  border-radius: 4px;
  background: #1b1e26;
  color: inherit;
  font-size: 16px;
}

.dev-btn {
  flex: 1 1 80px;
  min-height: 44px;
  padding: 4px 12px;
  border: 1px solid #333a4a;
  border-radius: 4px;
  background: #1b1e26;
  color: inherit;
  font-size: 16px;
  cursor: pointer;
}

.dev-btn:disabled,
.dev-input:disabled {
  opacity: 0.4;
}

.dev-btn--primary {
  background: #3b5bfd;
  border-color: #3b5bfd;
}

.dev-check {
  display: flex;
  gap: 6px;
  align-items: center;
  min-height: 44px;
  font-size: 16px;
}
</style>
