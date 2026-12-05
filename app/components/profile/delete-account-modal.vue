<script setup lang="ts">
// Two-step GDPR-compliant warning modal for account deletion.

interface Props {
  modelValue: boolean
}

const props = defineProps<Props>()
const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const { deleteAccount, isDeleting } = useAccountDeletion()

const isOpen = computed({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const GRACE_PERIOD_DAYS = 30

const step = ref<'info' | 'confirm'>('info')

const confirmText = ref('')

const reason = ref('')

const isConfirmValid = computed(() => confirmText.value === 'DELETE')

function handleClose(): void {
  isOpen.value = false
  step.value = 'info'
  confirmText.value = ''
  reason.value = ''
}

function proceedToConfirm(): void {
  step.value = 'confirm'
}

function goBackToInfo(): void {
  step.value = 'info'
}

async function handleDelete(): Promise<void> {
  if (!isConfirmValid.value || isDeleting.value) return

  try {
    await deleteAccount(reason.value || undefined)
    handleClose()
  } catch {
    // Error already handled by composable toast
  }
}
</script>

<template>
  <UModal v-model:open="isOpen">
    <template #content>
      <div class="p-3 mx-auto overflow-y-scroll">
        <template v-if="step === 'info'">
          <div class="flex items-start justify-between mb-5">
            <div class="flex items-center gap-3">
              <div class="flex h-12 w-12 items-center justify-center rounded-full bg-error-950/50 border border-error-900/30">
                <UIcon name="i-lucide-alert-triangle" class="h-6 w-6 text-error-400" />
              </div>
              <div>
                <h3 class="text-lg font-semibold text-white">
                  Delete Your Account
                </h3>
                <p class="text-sm text-neutral-400">
                  This action cannot be undone after {{ GRACE_PERIOD_DAYS }} days
                </p>
              </div>
            </div>
            <UButton
              variant="ghost"
              color="neutral"
              icon="i-lucide-x"
              size="sm"
              @click="handleClose"
            />
          </div>

          <div class="mb-5 rounded-lg bg-warning-950/30 border border-warning-800/30 p-3">
            <div class="flex items-start gap-2">
              <UIcon name="i-lucide-clock" class="h-5 w-5 text-warning mt-0.5 shrink-0" />
              <div>
                <p class="text-sm font-medium text-warning-300">{{ GRACE_PERIOD_DAYS }}-Day Grace Period</p>
                <p class="text-xs text-warning/70 mt-1">
                  Your account will be deactivated immediately but your data won't be permanently deleted for {{ GRACE_PERIOD_DAYS }} days.
                  Contact support within this period to cancel.
                </p>
              </div>
            </div>
          </div>

          <div class="mb-4">
            <h4 class="flex items-center gap-2 text-sm font-semibold text-error-400 mb-2">
              <UIcon name="i-lucide-trash-2" class="h-4 w-4" />
              Permanently Deleted After {{ GRACE_PERIOD_DAYS }} Days
            </h4>
            <ul class="space-y-1.5 text-sm text-neutral-400 pl-6">
              <li class="flex items-center gap-2">
                <span class="h-1 w-1 rounded-full bg-error-400 shrink-0" />
                Your name, email, phone number, and date of birth
              </li>
              <li class="flex items-center gap-2">
                <span class="h-1 w-1 rounded-full bg-error-400 shrink-0" />
                Avatar and cover photos (removed from our servers)
              </li>
              <li class="flex items-center gap-2">
                <span class="h-1 w-1 rounded-full bg-error-400 shrink-0" />
                Room images (logo and background)
              </li>
              <li class="flex items-center gap-2">
                <span class="h-1 w-1 rounded-full bg-error-400 shrink-0" />
                Social connections (followers and following)
              </li>
              <li class="flex items-center gap-2">
                <span class="h-1 w-1 rounded-full bg-error-400 shrink-0" />
                VIP membership and all account balances
              </li>
              <li class="flex items-center gap-2">
                <span class="h-1 w-1 rounded-full bg-error-400 shrink-0" />
                Linked social accounts and login credentials
              </li>
            </ul>
          </div>

          <div class="mb-5">
            <h4 class="flex items-center gap-2 text-sm font-semibold text-emerald-400 mb-2">
              <UIcon name="i-lucide-shield-check" class="h-4 w-4" />
              Retained for Legal Compliance
            </h4>
            <ul class="space-y-1.5 text-sm text-neutral-400 pl-6">
              <li class="flex items-center gap-2">
                <span class="h-1 w-1 rounded-full bg-emerald-400 shrink-0" />
                Transaction history (required by tax and financial regulations)
              </li>
              <li class="flex items-center gap-2">
                <span class="h-1 w-1 rounded-full bg-emerald-400 shrink-0" />
                Your unique signature ID (for financial audit trails)
              </li>
              <li class="flex items-center gap-2">
                <span class="h-1 w-1 rounded-full bg-emerald-400 shrink-0" />
                Moderation records (any block placed on your account, IP address or device), so blocked users can't return by re-creating their account
              </li>
            </ul>
          </div>

          <div class="flex flex-col gap-2">
            <UButton
              block
              color="error"
              variant="subtle"
              icon="i-lucide-arrow-right"
              @click="proceedToConfirm"
            >
              I Understand, Continue
            </UButton>
            <UButton
              block
              variant="outline"
              color="neutral"
              @click="handleClose"
            >
              Cancel
            </UButton>
          </div>
        </template>

        <template v-if="step === 'confirm'">
          <div class="flex items-start justify-between mb-5">
            <div class="flex items-center gap-3">
              <div class="flex h-12 w-12 items-center justify-center rounded-full bg-error-950/50 border border-error-900/30">
                <UIcon name="i-lucide-shield-alert" class="h-6 w-6 text-error-400" />
              </div>
              <div>
                <h3 class="text-lg font-semibold text-white">
                  Confirm Deletion
                </h3>
                <p class="text-sm text-neutral-400">
                  Final step — this will deactivate your account
                </p>
              </div>
            </div>
            <UButton
              variant="ghost"
              color="neutral"
              icon="i-lucide-x"
              size="sm"
              @click="handleClose"
            />
          </div>

          <div class="mb-4">
            <label class="block text-sm font-medium text-neutral-300 mb-1.5">
              Reason for leaving
              <span class="text-neutral-500">(optional)</span>
            </label>
            <textarea
              v-model="reason"
              rows="2"
              maxlength="500"
              placeholder="Help us improve — tell us why you're leaving..."
              class="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2 text-sm text-white placeholder-neutral-500 focus:border-error focus:ring-1 focus:ring-error focus:outline-none resize-none"
            />
          </div>

          <div class="mb-5">
            <label class="block text-sm font-medium text-neutral-300 mb-1.5">
              Type <span class="font-mono text-error-400 font-bold">DELETE</span> to confirm
            </label>
            <input
              v-model="confirmText"
              type="text"
              placeholder="Type DELETE here"
              autocomplete="off"
              class="w-full rounded-lg bg-neutral-800 border border-neutral-700 px-3 py-2.5 text-sm text-white placeholder-neutral-500 focus:border-error focus:ring-1 focus:ring-error focus:outline-none font-mono tracking-wider"
              :class="{ 'border-error/50': confirmText.length > 0 && !isConfirmValid }"
            >
          </div>

          <div class="flex flex-col gap-2">
            <UButton
              block
              color="error"
              icon="i-lucide-trash-2"
              :disabled="!isConfirmValid || isDeleting"
              :loading="isDeleting"
              @click="handleDelete"
            >
              {{ isDeleting ? 'Deleting Account...' : 'Delete My Account' }}
            </UButton>
            <UButton
              block
              variant="outline"
              color="neutral"
              icon="i-lucide-arrow-left"
              :disabled="isDeleting"
              @click="goBackToInfo"
            >
              Go Back
            </UButton>
          </div>
        </template>
      </div>
    </template>
  </UModal>
</template>
