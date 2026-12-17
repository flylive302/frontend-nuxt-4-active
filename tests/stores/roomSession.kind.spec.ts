// A Room persisted by a build from before Room kinds has no `kind`. After an OTA
// the mini-player's "tap to rejoin" snapshot and the user's own Room must still
// read as Audio Rooms and open the Audio Room page — no logout, no migration.
// Runs the real persisted-state plugin (see tests/helpers/persistedPinia.ts).

import { beforeEach, describe, expect, it } from 'vitest'
import { createPersistedPinia, installBrowserFakes } from '../helpers/persistedPinia'
import { roomKindOf } from '~/utils/room-kind'
import { roomRoute } from '~/utils/room-route'

const fakes = installBrowserFakes()

const { useRoomSessionStore } = await import('~/stores/roomSession')

/** What the previous build wrote: a Room payload with every field but `kind`. */
const oldBuildRoom = {
  id: 7,
  name: 'Old Room',
  type: 'public',
  is_password_protected: false,
  owner_id: 3,
  hosting_url: 'https://msab.audio.flyliveapp.com',
}

beforeEach(() => {
  fakes.reset()
})

describe('roomSession — Rooms persisted before Room kinds', () => {
  it('reads a minimized Room with no kind as an Audio Room and routes it to the Audio Room page', () => {
    fakes.localStorage.data.set('roomStore', JSON.stringify({
      userRoom: null,
      previousRoute: '/inbox',
      minimizedRoom: oldBuildRoom,
      activeRoom: null,
    }))

    createPersistedPinia(fakes.localStorage)
    const store = useRoomSessionStore()

    expect(store.minimizedRoom?.id).toBe(7)
    expect(roomKindOf(store.minimizedRoom)).toBe('audio')
    expect(roomRoute(store.minimizedRoom!)).toBe('/room/7')
  })

  it("reads the user's own Room with no kind as an Audio Room", () => {
    fakes.localStorage.data.set('roomStore', JSON.stringify({ userRoom: oldBuildRoom }))

    createPersistedPinia(fakes.localStorage)
    const store = useRoomSessionStore()

    expect(roomKindOf(store.userRoom)).toBe('audio')
    expect(roomRoute(store.userRoom!)).toBe('/room/7')
  })
})
