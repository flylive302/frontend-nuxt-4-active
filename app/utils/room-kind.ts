import type { RoomKind } from '~/types/user/bootstrap'

export interface RoomRef {
  id: number
  kind?: unknown
}

/** A Room's kind. Missing (old backend, old persisted Room) or unknown → `audio`. */
export function roomKindOf(room: RoomRef | null | undefined): RoomKind {
  return room?.kind === 'livestream' ? 'livestream' : 'audio'
}
