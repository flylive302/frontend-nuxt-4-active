// Handles user.followed and user.unfollowed socket events.
// REACT-only: updates UI via toasts. No business logic.

import type { Socket } from 'socket.io-client'


interface UserFollowedPayload {
  follower: {
    id: number
    name: string
    avatar: string | null
  }
  followed_at: string
}

/**
 * Captures toast dependencies during setup() phase.
 */
export function useFollowEvents() {
  const toast = useToast()
  const authStore = useAuthStore()

  return function registerFollowEvents(socket: Socket): void {
    socket.on('user.followed', (payload: UserFollowedPayload) => {

      authStore.incrementFollowers()

      toast.add({
        title: 'New Follower!',
        description: `${payload.follower.name} started following you`,
        color: 'success',
        icon: 'i-lucide-user-plus',
      })
    })

    socket.on('user.unfollowed', () => {

      authStore.decrementFollowers()

      // Silent — no toast for unfollows to avoid negativity
    })
  }
}
