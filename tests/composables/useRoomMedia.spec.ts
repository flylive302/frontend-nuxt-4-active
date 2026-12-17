import { beforeEach, describe, expect, it, vi } from 'vitest'

// The room lifecycle, the room header and the mini-player reach a Room's media
// through useRoomMedia, which picks the path by Room kind. An Audio Room — and
// any Room the backend sent without a kind, or with one this build does not
// know — must take exactly today's audio join and leave.

const joinRoom = vi.fn()
const leaveRoom = vi.fn()

vi.stubGlobal('useRoomAudio', () => ({ joinRoom, leaveRoom }))

const { useRoomMedia } = await import('../../app/composables/room/useRoomMedia')

beforeEach(() => {
  joinRoom.mockReset().mockResolvedValue(undefined)
  leaveRoom.mockReset()
})

describe('useRoomMedia — Audio Room', () => {
  it.each([
    ['audio', { id: 7, kind: 'audio' }],
    ['missing', { id: 7 }],
    ['unknown', { id: 7, kind: 'video' }],
  ])('joins a Room whose kind is %s on the audio path', async (_label, room) => {
    await useRoomMedia().joinRoomMedia(room)

    expect(joinRoom).toHaveBeenCalledExactlyOnceWith('7')
  })

  it('surfaces a failed audio join to the caller', async () => {
    joinRoom.mockRejectedValue(new Error('join timeout'))

    await expect(useRoomMedia().joinRoomMedia({ id: 7 })).rejects.toThrow('join timeout')
  })

  it.each([
    ['audio', { id: 7, kind: 'audio' }],
    ['missing', { id: 7 }],
    ['unknown', { id: 7, kind: 'video' }],
  ])('leaves a Room whose kind is %s on the audio path, by its id', (_label, room) => {
    useRoomMedia().leaveRoomMedia(room)

    expect(leaveRoom).toHaveBeenCalledExactlyOnceWith('7')
  })

  it('with no Room, makes the bare audio leave — which resolves the current Room itself', () => {
    useRoomMedia().leaveRoomMedia(null)

    expect(leaveRoom).toHaveBeenCalledOnce()
    expect(leaveRoom.mock.calls[0]).toEqual([])
  })
})
