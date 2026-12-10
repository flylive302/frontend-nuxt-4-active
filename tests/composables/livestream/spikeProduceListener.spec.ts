import { describe, it, expect, vi } from 'vitest'
import { shallowRef } from 'vue'
import type { types as mediasoupTypes } from 'mediasoup-client'
import { createEmitAsync } from '../../../app/utils/socket'
import { createSpikeProduceListener } from '../../../app/composables/livestream/useLivestreamSpikeTransports'
import type { AudioSocket } from '../../../app/types/room/audio'

const RTP: mediasoupTypes.RtpParameters = { codecs: [], encodings: [{ ssrc: 1111 }] }

function createFakeSocket(reply: unknown) {
  const emitted: { event: string; payload: unknown }[] = []
  const socket = {
    emit: vi.fn((event: string, payload: unknown, ack: (response: unknown) => void) => {
      emitted.push({ event, payload })
      ack(reply)
    }),
    once: vi.fn(),
    off: vi.fn(),
  }
  return { emitted, socketRef: shallowRef(socket as unknown as AudioSocket) }
}

function produce(kind: mediasoupTypes.MediaKind, reply: unknown) {
  const { emitted, socketRef } = createFakeSocket(reply)
  const listener = createSpikeProduceListener(createEmitAsync(socketRef), '42', 'send-transport-1')
  const result = new Promise<{ id: string }>((resolve, reject) => {
    listener({ kind, rtpParameters: RTP, appData: {} }, resolve, reject)
  })
  return { emitted, result }
}

describe('createSpikeProduceListener', () => {
  it('sends a camera producer as video:produce, without a source', async () => {
    const { emitted, result } = produce('video', { success: true, data: { id: 'video-producer-1' } })

    await expect(result).resolves.toEqual({ id: 'video-producer-1' })
    expect(emitted).toEqual([
      { event: 'video:produce', payload: { roomId: '42', transportId: 'send-transport-1', kind: 'video', rtpParameters: RTP } },
    ])
  })

  it('sends a mic producer as audio:produce with source mic', async () => {
    const { emitted, result } = produce('audio', { success: true, data: { id: 'audio-producer-1' } })

    await expect(result).resolves.toEqual({ id: 'audio-producer-1' })
    expect(emitted).toEqual([
      {
        event: 'audio:produce',
        payload: { roomId: '42', transportId: 'send-transport-1', kind: 'audio', rtpParameters: RTP, source: 'mic' },
      },
    ])
  })

  it('fails the produce with the server’s refusal code, so the page can show it', async () => {
    const { result } = produce('video', { success: false, error: 'livestream_video_disabled' })

    await expect(result).rejects.toThrow('livestream_video_disabled')
  })
})
