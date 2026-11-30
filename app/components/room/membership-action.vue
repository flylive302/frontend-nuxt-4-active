<script setup lang="ts">
import type { RoomMembershipState } from '~/types/room/room'

const props = defineProps<{
  roomId: number
  state: RoomMembershipState
  invitationId?: number
  disabled?: boolean
}>()

const emit = defineEmits<{
  stateChanged: []
}>()

const { requestToJoin, cancelJoinRequest } = useRoomJoinRequests()
const { acceptInvitation, declineInvitation } = useRoomInvitations()

const loading = ref(false)

async function handleRequestToJoin() {
  loading.value = true
  try {
    const result = await requestToJoin(props.roomId)
    if (result) emit('stateChanged')
  } finally {
    loading.value = false
  }
}

async function handleCancelRequest() {
  loading.value = true
  try {
    const success = await cancelJoinRequest(props.roomId)
    if (success) emit('stateChanged')
  } finally {
    loading.value = false
  }
}

async function handleAcceptInvitation() {
  if (!props.invitationId) return
  loading.value = true
  try {
    const success = await acceptInvitation(props.invitationId)
    if (success) emit('stateChanged')
  } finally {
    loading.value = false
  }
}

async function handleDeclineInvitation() {
  if (!props.invitationId) return
  loading.value = true
  try {
    const success = await declineInvitation(props.invitationId)
    if (success) emit('stateChanged')
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex gap-2">
    <UButton
      v-if="state === 'none'"
      icon="i-lucide-user-plus"
      color="primary"
      variant="soft"
      :loading="loading"
      :disabled="disabled"
      @click="handleRequestToJoin"
    >
      Request to Join
    </UButton>

    <UButton
      v-else-if="state === 'pending_request'"
      icon="i-lucide-x"
      color="warning"
      variant="soft"
      :loading="loading"
      :disabled="disabled"
      @click="handleCancelRequest"
    >
      Cancel Request
    </UButton>

    <template v-else-if="state === 'has_invitation'">
      <UButton
        icon="i-lucide-check"
        color="success"
        variant="soft"
        :loading="loading"
        :disabled="disabled"
        @click="handleAcceptInvitation"
      >
        Accept
      </UButton>
      <UButton
        icon="i-lucide-x"
        color="error"
        variant="soft"
        :loading="loading"
        :disabled="disabled"
        @click="handleDeclineInvitation"
      >
        Decline
      </UButton>
    </template>

    <!-- Member: Leave Room (handled by header.vue) -->
    <!-- Not shown here - the header already has leave functionality -->

    <UBadge
      v-else-if="state === 'blocked'"
      color="error"
      variant="subtle"
      icon="i-lucide-ban"
    >
      Blocked
    </UBadge>
  </div>
</template>
