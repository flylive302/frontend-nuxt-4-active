<script setup lang="ts">
/**
 * The levels come from the server's `me`, never from literals here.
 */
import type { PrettyIdTier, PrettyIdTierState } from '~/types/pretty-id'

defineProps<{
  tiers: PrettyIdTierState[]
  active: PrettyIdTier
}>()

const emit = defineEmits<{
  select: [tier: PrettyIdTier]
}>()
</script>

<template>
  <div class="mt-1.5 mb-0.5 flex flex-wrap justify-center gap-1.5" role="group" aria-label="Pretty ID level">
    <PrettyIdChip
      v-for="state in tiers"
      :key="state.tier"
      :active="active === state.tier"
      @click="emit('select', state.tier)"
    >
      {{ state.tier }}-character · Lv {{ state.required_level }}
    </PrettyIdChip>
  </div>
</template>
