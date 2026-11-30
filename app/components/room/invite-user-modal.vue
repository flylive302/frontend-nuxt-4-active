<script setup lang="ts">
import type { MinimalUser } from '~/types/user/bootstrap'

const props = defineProps<{
  roomId: number
}>()

const open = defineModel<boolean>('open', { default: false })
const inviting = ref(false)

const { sendInvitation } = useRoomInvitations()

/**
 * @param user - The user to invite
 */
async function handleInvite(user: MinimalUser): Promise<void> {
  inviting.value = true
  try {
    const result = await sendInvitation(props.roomId, { user_id: user.id })
    if (result) {
      open.value = false
    }
  } finally {
    inviting.value = false
  }
}
</script>

<template>
  <UserSearchDrawer
    v-model:open="open"
    title="Invite User"
    description="Search and invite users to join your room."
  >
    <template #actions="{ user }">
      <div class="flex items-center min-h-full px-2">
        <UButton
          icon="i-lucide-send"
          color="primary"
          variant="soft"
          size="sm"
          :loading="inviting"
          @click="handleInvite(user)"
        >
          Invite
        </UButton>
      </div>
    </template>
  </UserSearchDrawer>
</template>
