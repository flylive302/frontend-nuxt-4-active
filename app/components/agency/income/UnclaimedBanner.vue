<script setup lang="ts">
defineProps<{
  count: number
}>()
</script>

<template>
  <UAlert
    v-if="count > 0"
    color="warning"
    variant="subtle"
    icon="i-lucide-gift"
    :title="`You have unclaimed rewards in ${count} run${count === 1 ? '' : 's'}`"
  />
</template>
