<script setup lang="ts">
import type { CarouselExposeLike } from '~/composables/shared/useCarouselInViewAutoplay'
// `inheritAttrs: false` because this renders two roots (carousel + password
// modal) — matching `components/room/card.vue`.
defineOptions({ name: 'EventBanners', inheritAttrs: false })

const { banners } = useEventBanners()

// A banner may point at a room, which cannot be reached by a plain link — see
// useBannerActions. The prompt modal is mounted once, outside the carousel slot,
// so a password-protected room banner isn't a silent no-op.
const { enterRoom, showPasswordPrompt, pendingRoom, onPasswordSuccess } = useRoomEntry()
const { openBanner, opening } = useBannerActions(enterRoom)

// Pause autoplay while the banners are scrolled off-screen and resume on
// re-entry. Same helper as the room carousel on
// the home page; it drives the Embla plugin, never the `autoplay` prop.
const bannersRef = ref<HTMLElement | null>(null)
const carouselRef = shallowRef<CarouselExposeLike | null>(null)
useCarouselInViewAutoplay(carouselRef, bannersRef)
</script>

<template>
  <!-- The wrapper is the intersection target: a component ref only yields the
       instance, and the observer needs a real element with a layout box. -->
  <div ref="bannersRef" v-bind="$attrs">
  <UCarousel
      ref="carouselRef"
      :autoplay="true"
      :items="banners"
      class-names
      :ui="{
        item: 'basis-3/4 transition duration-800 ease-in-out scale-90 [&.is-snapped]:scale-100 squircle'
      }"
  >
    <template #default="{ item }">
      <!-- `custom` is load-bearing: it stops RouterLink attaching its own click
           handler, which would otherwise navigate before openBanner can
           intercept a room destination. See useBannerActions. -->
      <NuxtLink v-slot="{ href, navigate }" :to="item.navigateTo" custom>
      <a
          :href="href"
          :aria-busy="opening"
          class="block"
          @click="openBanner(item.navigateTo, $event, navigate)"
      >
      <img
          :src="item.banner"
          alt=""
          aria-hidden="true"
          width="360"
          height="120"
          class="h-full w-full rounded-lg"
          :class="opening && 'opacity-60'"
      >
      </a>
      </NuxtLink>
    </template>
  </UCarousel>
  </div>

  <!-- Password Prompt Modal (for banners pointing at a password-protected room) -->
  <RoomPasswordPromptModal
      v-if="showPasswordPrompt && pendingRoom"
      v-model:open="showPasswordPrompt"
      :room="pendingRoom"
      @success="onPasswordSuccess"
  />
</template>

<style scoped>
  main > * {
    align-items: center;
  }
</style>
