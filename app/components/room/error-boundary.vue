<script setup lang="ts">
import { createLogger } from '~/utils/logger';

const log = createLogger('[ErrorBoundary]');
defineOptions({ name: 'RoomErrorBoundary' })

const props = withDefaults(defineProps<{
  fallbackMessage?: string
  showRetry?: boolean
}>(), {
  fallbackMessage: 'Something went wrong. Please try again.',
  showRetry: true,
})

const emit = defineEmits<{
  (e: 'error', error: Error): void
  (e: 'retry'): void
}>()

const hasError = ref(false)
const errorMessage = ref('')

onErrorCaptured((error: Error, _instance, _info) => {
  hasError.value = true
  errorMessage.value = error.message || props.fallbackMessage

  emit('error', error)

  log.warn('Component error captured', error)
  
  // Prevent error from propagating
  return false
})

function handleRetry() {
  hasError.value = false
  errorMessage.value = ''
  emit('retry')
}
</script>

<template>
  <div>
    <div v-if="hasError" class="flex flex-col items-center justify-center p-6 gap-4 text-center">
      <div class="w-16 h-16 rounded-full bg-error/10 flex items-center justify-center">
        <UIcon name="i-lucide-alert-triangle" class="w-8 h-8 text-error" />
      </div>
      <div>
        <p class="text-lg font-semibold text-error">Error</p>
        <p class="text-sm text-muted mt-1">{{ errorMessage || fallbackMessage }}</p>
      </div>
      <UButton
        v-if="showRetry"
        color="primary"
        variant="soft"
        icon="i-lucide-refresh-cw"
        @click="handleRetry"
      >
        Try Again
      </UButton>
    </div>
    
    <slot v-else />
  </div>
</template>
