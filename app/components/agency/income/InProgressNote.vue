<!-- Reused by the owner cycle view, the member run view
     and the reseller panel — `windowKind` defaults to 'run' so those callers
     keep today's exact wording byte-for-byte. -->
<script setup lang="ts">
import { computed } from 'vue'
import type { OwnerIncomeWindowKind } from '~/types/income/ownerIncome'

const props = withDefaults(
  defineProps<{
    windowKind?: OwnerIncomeWindowKind
  }>(),
  { windowKind: 'run' }
)

const title = computed(() =>
  props.windowKind === 'range'
    ? 'These dates include the run in progress — reseller payments for it may still be added.'
    : 'Run in progress — reseller payments for this run may still be added.'
)
</script>

<template>
  <UAlert color="info" variant="soft" icon="i-lucide-info" :title="title" />
</template>
