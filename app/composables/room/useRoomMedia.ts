import type { RoomKind } from '~/types/user/bootstrap'
import { roomKindOf, type RoomRef } from '~/utils/room-kind'

interface RoomMediaPath {
  join: (roomId: string) => Promise<void>
  leave: (roomId?: string) => void
}

/** Joins and leaves a Room's media by its Room kind (EXECUTE), so a new kind is wired in one table. */
export function useRoomMedia() {
  const { joinRoom, leaveRoom } = useRoomAudio()

  const audio: RoomMediaPath = { join: joinRoom, leave: leaveRoom }
  // A Livestream Room has no media path of its own yet; it takes today's path,
  // so this build behaves exactly as one that ignores the kind.
  const pathByKind: Record<RoomKind, RoomMediaPath> = { audio, livestream: audio }

  function joinRoomMedia(room: RoomRef): Promise<void> {
    return pathByKind[roomKindOf(room)].join(String(room.id))
  }

  /** With no Room, the audio leave resolves the current Room itself. */
  function leaveRoomMedia(room: RoomRef | null | undefined): void {
    if (!room) {
      audio.leave()
      return
    }
    pathByKind[roomKindOf(room)].leave(String(room.id))
  }

  return { joinRoomMedia, leaveRoomMedia }
}
