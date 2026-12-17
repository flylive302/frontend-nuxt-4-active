import type { RoomKind } from '~/types/user/bootstrap'
import { roomKindOf, type RoomRef } from './room-kind'

/**
 * First path segment of each Room kind's page — must match the folder under
 * `app/pages/`. A Livestream Room has no page yet, so it opens where every Room
 * opens today.
 */
const ROOM_ROUTE_SEGMENT: Record<RoomKind, string> = {
  audio: 'room',
  livestream: 'room',
}

const ROOM_ROUTE_SEGMENTS: readonly string[] = [...new Set(Object.values(ROOM_ROUTE_SEGMENT))]

export function roomRoute(room: RoomRef): string {
  return `/${ROOM_ROUTE_SEGMENT[roomKindOf(room)]}/${room.id}`
}

export function isRoomRoute(path: string): boolean {
  return ROOM_ROUTE_SEGMENTS.some(segment => path.startsWith(`/${segment}/`))
}

export function roomExitRoute(previousRoute: string | null | undefined): string {
  return previousRoute && !isRoomRoute(previousRoute) ? previousRoute : '/'
}

/** Low-cardinality telemetry tag for a Room page (`/room/[id]`), or null for any other path. */
export function roomRoutePattern(path: string): string | null {
  const [first] = routeSegments(path)
  return first && ROOM_ROUTE_SEGMENTS.includes(first) ? `/${first}/[id]` : null
}

/** Whether `path` addresses exactly `roomId` — `/room/55` is not room 5. */
export function isRouteOfRoom(path: string, roomId: number): boolean {
  const [first, id] = routeSegments(path)
  return !!first && ROOM_ROUTE_SEGMENTS.includes(first) && id === String(roomId)
}

/** Strict: a deeper path (`/room/7/settings`) or a full URL is not a Room id. */
export function roomIdFromRoute(path: string): number | null {
  const [, segment, id] = /^\/([a-z-]+)\/(\d+)\/?$/.exec(path) ?? []
  if (!segment || !id || !ROOM_ROUTE_SEGMENTS.includes(segment)) return null

  const roomId = Number(id)
  return Number.isFinite(roomId) && roomId > 0 ? roomId : null
}

export function routeSegments(path: string): string[] {
  return (path.split('?')[0] ?? '').split('/').filter(Boolean)
}
