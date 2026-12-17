<script lang="ts" setup>
import { defineAsyncComponent } from 'vue'
import { isRoomRoute } from '~/utils/room-route'

const roomStore = useRoomStore()

const roomSessionStore = useRoomSessionStore()
const authStore = useAuthStore()
const route = useRoute()
const assetStore = useAssetStore()
const { progress, phase } = storeToRefs(assetStore)

const RoomMinimized = defineAsyncComponent(() => import('~/components/room/minimized.client.vue'))

// Show the mini-player off the room route when either a live room is minimized,
// or a minimized-room snapshot survived a cold start (tap to rejoin).
const showMiniPlayer = computed(() =>
  authStore.isAuthenticated
  && !isRoomRoute(route.path)
  && (
    (!!roomStore.currentRoom && roomStore.isMinimized)
    || (!roomStore.currentRoom && !!roomSessionStore.minimizedRoom)
  ),
)

useRoomLifecycle()

// A Rare Auction won while away: congratulate on open, login and foreground (the overlay is below).
usePrettyIdUnseenWinsLifecycle()
const winStore = usePrettyIdAuctionStore()

const { init: initWakeLock } = useWakeLock()
initWakeLock()

const { init: initMediaSession } = useMediaSession()
initMediaSession()
</script>

<template>
  <div>
    <RoomMinimized v-if="showMiniPlayer" />

    <SystemDownloadProgressBar
      :progress="progress"
      :visible="phase === 'downloading'"
    />

    <SystemStoragePermissionBanner />

    <SystemOtaUpdateToast />

    <SlideOverlayLayer />

    <LazyPrettyIdWinCelebration v-if="winStore.winCelebration" />
  </div>
</template>
