<script setup lang="ts">
import { ASSETS } from '~/constants/assets'
import type { GiftRarity } from '~/types/user/user-profile'
import { GIFT_RARITY_CONFIG } from '~/types/user/user-profile'
import { giftThumbnailSrc } from '~/utils/imagekit'

const props = withDefaults(defineProps<{
  badgeSrc?: string
  itemName?: string
  /** Quantity badge (e.g., total received) */
  quantity?: number
  rarity?: GiftRarity
}>(), {
  badgeSrc: ASSETS.DEFAULT_HISTORY_BADGE,
  itemName: 'Item Name',
  quantity: undefined,
  rarity: 'common',
})

const rarityBorderClass = computed(() =>
  GIFT_RARITY_CONFIG[props.rarity]?.borderClass ?? 'border-primary'
)

const showQuantity = computed(() =>
  props.quantity !== undefined && props.quantity > 0
)

const formattedQuantity = computed(() => {
  if (!props.quantity) return ''
  if (props.quantity >= 1000) {
    return `${(props.quantity / 1000).toFixed(1)}K`
  }
  return String(props.quantity)
})

const displayBadgeSrc = computed(() =>
  giftThumbnailSrc(props.badgeSrc),
)
</script>

<template>
  <div
    class="p-2 rounded-md bg-neutral-950/50 flex flex-col justify-between items-center relative ring-1 ring-primary"
    :class="rarityBorderClass"
  >
    <UBadge
      v-if="showQuantity"
      color="primary"
      variant="subtle"
      class="absolute -top-2 -right-2 z-10 text-white"
    >
      {{ formattedQuantity }}
    </UBadge>

    <NuxtImg
      :src="displayBadgeSrc"
      :alt="itemName"
      class="w-full aspect-square object-contain rounded-xl overflow-hidden"
      loading="lazy"
    />

    <p class="text-xs truncate text-center w-full mt-1">{{ itemName }}</p>
  </div>
</template>

<style scoped>

</style>