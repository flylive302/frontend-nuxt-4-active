import { describe, expect, it } from 'vitest'
import {
  isRoomRoute,
  isRouteOfRoom,
  roomExitRoute,
  roomIdFromRoute,
  roomRoute,
  roomRoutePattern,
} from '../../app/utils/room-route'

describe('roomRoute', () => {
  it('builds an Audio Room route', () => {
    expect(roomRoute({ id: 7, kind: 'audio' })).toBe('/room/7')
  })

  it('builds the Audio Room route for a Room with no kind or an unknown kind', () => {
    expect(roomRoute({ id: 7 })).toBe('/room/7')
    expect(roomRoute({ id: 482, kind: 'video' })).toBe('/room/482')
  })

  it('opens a Livestream Room where every Room opens today — no Livestream page exists yet', () => {
    expect(roomRoute({ id: 9, kind: 'livestream' })).toBe('/room/9')
  })
})

describe('isRoomRoute', () => {
  it.each([
    ['/room/7', true],
    ['/room/7?x=1', true],
    ['/room/', true],
    ['/room', false],
    ['/rooms/7', false],
    ['/', false],
    ['/profile/12', false],
    ['/my-room/7', false],
  ])('%s → %s', (path, expected) => {
    expect(isRoomRoute(path)).toBe(expected)
  })
})

describe('roomExitRoute', () => {
  it('goes back where the user came from', () => {
    expect(roomExitRoute('/inbox')).toBe('/inbox')
    expect(roomExitRoute('/profile/12?tab=gifts')).toBe('/profile/12?tab=gifts')
  })

  it('goes home when the user came from another Room — never back into a Room page', () => {
    expect(roomExitRoute('/room/3')).toBe('/')
  })

  it('goes home with no previous route', () => {
    expect(roomExitRoute('')).toBe('/')
    expect(roomExitRoute(null)).toBe('/')
    expect(roomExitRoute(undefined)).toBe('/')
  })
})

describe('roomRoutePattern', () => {
  it.each([
    ['/room/482', '/room/[id]'],
    ['/room/482?joined=1', '/room/[id]'],
    ['/room', '/room/[id]'],
    ['/rooms/482', null],
    ['/profile/12', null],
    ['/', null],
  ])('%s → %s', (path, expected) => {
    expect(roomRoutePattern(path)).toBe(expected)
  })
})

describe('isRouteOfRoom', () => {
  it.each([
    ['/room/5', 5, true],
    ['/room/5?a=1', 5, true],
    ['/room/5/settings', 5, true],
    ['/room/55', 5, false],
    ['/rooms/5', 5, false],
    ['/', 5, false],
  ])('isRouteOfRoom(%s, %s) === %s', (path, roomId, expected) => {
    expect(isRouteOfRoom(path, roomId)).toBe(expected)
  })
})

describe('roomIdFromRoute', () => {
  it.each([
    ['/room/182', 182],
    ['/room/7/', 7],
    ['/room/0', null],
    ['/room/abc', null],
    ['/room/', null],
    ['/room/7/settings', null],
    ['/rooms/7', null],
    ['https://evil.test/room/1', null],
  ])('%s → %s', (path, expected) => {
    expect(roomIdFromRoute(path)).toBe(expected)
  })
})
