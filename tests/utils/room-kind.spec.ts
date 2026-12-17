import { describe, expect, it } from 'vitest'
import { roomKindOf } from '../../app/utils/room-kind'

// The backend adds `kind` to every Room payload. Until it ships — and for any
// Room persisted by an older build — the field is absent, and every such Room
// is an Audio Room.
describe('roomKindOf', () => {
  it('reads a Room with no kind (old backend, old persisted Room) as audio', () => {
    expect(roomKindOf({ id: 7 })).toBe('audio')
  })

  it('reads an unknown kind as audio', () => {
    expect(roomKindOf({ id: 7, kind: 'video' })).toBe('audio')
    expect(roomKindOf({ id: 7, kind: null })).toBe('audio')
    expect(roomKindOf({ id: 7, kind: 1 })).toBe('audio')
    expect(roomKindOf({ id: 7, kind: 'LIVESTREAM' })).toBe('audio')
  })

  it('reads audio as audio', () => {
    expect(roomKindOf({ id: 7, kind: 'audio' })).toBe('audio')
  })

  it('reads livestream as livestream', () => {
    expect(roomKindOf({ id: 7, kind: 'livestream' })).toBe('livestream')
  })

  it('reads no Room at all as audio', () => {
    expect(roomKindOf(null)).toBe('audio')
    expect(roomKindOf(undefined)).toBe('audio')
  })
})
