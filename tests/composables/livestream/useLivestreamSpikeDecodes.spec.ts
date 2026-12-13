import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { types as mediasoupTypes } from 'mediasoup-client'
import {
  pickDecodeSources,
  useLivestreamSpikeDecodes,
  type SpikeDecodeContext,
} from '../../../app/composables/livestream/useLivestreamSpikeDecodes'

class FakeMediaStream {
  tracks: unknown[]
  constructor(tracks: unknown[]) {
    this.tracks = tracks
  }
}

interface FakeConsumer {
  id: string
  producerId: string
  track: { id: string }
  closed: boolean
  close: ReturnType<typeof vi.fn>
  getStats: ReturnType<typeof vi.fn>
}

function setup(options: { refuseNthConsume?: number; own?: string | null } = {}) {
  const emitted: { event: string; payload: Record<string, unknown> }[] = []
  const made: FakeConsumer[] = []
  let consumeCount = 0
  const transport = {
    id: 'recv-1',
    closed: false,
    consume: vi.fn(async ({ id, producerId }: { id: string; producerId: string }) => {
      const consumer: FakeConsumer = {
        id,
        producerId,
        track: { id: `track-${id}` },
        closed: false,
        close: vi.fn(() => {
          consumer.closed = true
        }),
        getStats: vi.fn(async () => new Map()),
      }
      made.push(consumer)
      return consumer
    }),
    close: vi.fn(() => {
      transport.closed = true
    }),
  }
  const emitAsync = vi.fn(async (event: string, payload: Record<string, unknown>) => {
    emitted.push({ event, payload })
    if (event === 'video:consume') {
      consumeCount++
      if (consumeCount === options.refuseNthConsume) return { success: false, error: 'consume_refused' }
      return {
        success: true,
        data: { id: `c${consumeCount}`, producerId: payload.producerId, kind: 'video', rtpParameters: {} },
      }
    }
    return { success: true }
  })
  const createRecvTransport = vi.fn(async () => transport as unknown as mediasoupTypes.Transport)
  const ctx: SpikeDecodeContext = {
    emitAsync: emitAsync as unknown as SpikeDecodeContext['emitAsync'],
    device: { rtpCapabilities: {} } as unknown as mediasoupTypes.Device,
    roomId: '42',
    createRecvTransport,
    ownProducerId: () => (options.own === undefined ? null : options.own),
  }
  return { ctx, emitted, made, transport, createRecvTransport }
}

const consumeEvents = (emitted: { event: string; payload: Record<string, unknown> }[]) =>
  emitted.filter((entry) => entry.event === 'video:consume').map((entry) => entry.payload.producerId)

beforeEach(() => {
  vi.stubGlobal('MediaStream', FakeMediaStream)
})

describe('pickDecodeSources', () => {
  it('takes two remotes, newest first', () => {
    expect(pickDecodeSources(['a', 'b'], 'own', 2)).toEqual([
      { producerId: 'b', source: 'remote' },
      { producerId: 'a', source: 'remote' },
    ])
  })

  it('takes the newest two of three remotes', () => {
    expect(pickDecodeSources(['a', 'b', 'c'], null, 2)).toEqual([
      { producerId: 'c', source: 'remote' },
      { producerId: 'b', source: 'remote' },
    ])
  })

  it('fills the rest with own', () => {
    expect(pickDecodeSources(['a'], 'own', 2)).toEqual([
      { producerId: 'a', source: 'remote' },
      { producerId: 'own', source: 'own' },
    ])
  })

  it('uses own twice when there are no remotes', () => {
    expect(pickDecodeSources([], 'own', 2)).toEqual([
      { producerId: 'own', source: 'own' },
      { producerId: 'own', source: 'own' },
    ])
  })

  it('repeats the newest remote when there is no own', () => {
    expect(pickDecodeSources(['a'], null, 2)).toEqual([
      { producerId: 'a', source: 'remote' },
      { producerId: 'a', source: 'remote' },
    ])
  })

  it('returns nothing when nothing exists', () => {
    expect(pickDecodeSources([], null, 2)).toEqual([])
  })
})

describe('useLivestreamSpikeDecodes', () => {
  it('asks to join first when not attached', async () => {
    const decodes = useLivestreamSpikeDecodes()
    await decodes.open()
    expect(decodes.decodeError.value).toBe('Join as sender first')
  })

  it('says nothing to decode when there is no source', async () => {
    const { ctx } = setup()
    const decodes = useLivestreamSpikeDecodes()
    decodes.attach(ctx)
    await decodes.open()
    expect(decodes.decodeError.value).toBe('Nothing to decode yet')
    expect(decodes.usedThisSession.value).toBe(false)
  })

  it('opens two own tiles from the own producer with one recv transport', async () => {
    const { ctx, emitted, createRecvTransport } = setup({ own: 'own-1' })
    const decodes = useLivestreamSpikeDecodes()
    decodes.attach(ctx)
    await decodes.open()
    decodes.close()

    expect(consumeEvents(emitted)).toEqual(['own-1', 'own-1'])
    expect(createRecvTransport).toHaveBeenCalledTimes(1)
  })

  it('shows two own tiles with distinct keys', async () => {
    const { ctx } = setup({ own: 'own-1' })
    const decodes = useLivestreamSpikeDecodes()
    decodes.attach(ctx)
    await decodes.open()
    expect(decodes.tiles.value.map((tile) => [tile.key, tile.producerId, tile.source])).toEqual([
      ['0:c1', 'own-1', 'own'],
      ['1:c2', 'own-1', 'own'],
    ])
    expect(decodes.busy.value).toBe(false)
    decodes.detach()
  })

  it('opens tiles on the two remotes heard', async () => {
    const { ctx } = setup({ own: 'own-1' })
    const decodes = useLivestreamSpikeDecodes()
    decodes.attach(ctx)
    decodes.noteRemoteProducer('r1')
    decodes.noteRemoteProducer('r1')
    decodes.noteRemoteProducer('r2')
    expect(decodes.remoteProducerIds.value).toEqual(['r1', 'r2'])
    await decodes.open()
    expect(decodes.tiles.value.map((tile) => [tile.producerId, tile.source])).toEqual([
      ['r2', 'remote'],
      ['r1', 'remote'],
    ])
    decodes.detach()
  })

  it('refuses a second open after close, with no new consume or transport', async () => {
    const { ctx, emitted, createRecvTransport } = setup({ own: 'own-1' })
    const decodes = useLivestreamSpikeDecodes()
    decodes.attach(ctx)
    await decodes.open()
    decodes.close()
    expect(decodes.tiles.value).toEqual([])
    await decodes.open()

    expect(decodes.decodeError.value).toBe(
      'Tiles were opened once this session — Leave and Join again (MSAB keeps closed streams running until leave)',
    )
    expect(consumeEvents(emitted)).toEqual(['own-1', 'own-1'])
    expect(createRecvTransport).toHaveBeenCalledTimes(1)
  })

  it('closes and drops the tile of a forgotten producer', async () => {
    const { ctx, made } = setup()
    const decodes = useLivestreamSpikeDecodes()
    decodes.attach(ctx)
    decodes.noteRemoteProducer('r1')
    decodes.noteRemoteProducer('r2')
    await decodes.open()
    decodes.forgetProducer('r2')

    expect(decodes.tiles.value.map((tile) => tile.producerId)).toEqual(['r1'])
    expect(decodes.remoteProducerIds.value).toEqual(['r1'])
    expect(made.map((consumer) => consumer.closed)).toEqual([true, false])
    decodes.detach()
  })

  it('closes the first consumer and reports when the 2nd consume is refused', async () => {
    const { ctx, made } = setup({ own: 'own-1', refuseNthConsume: 2 })
    const decodes = useLivestreamSpikeDecodes()
    decodes.attach(ctx)
    await decodes.open()

    expect(decodes.tiles.value).toEqual([])
    expect(decodes.decodeError.value).toBe('consume_refused')
    expect(made.map((consumer) => consumer.closed)).toEqual([true])
    expect(decodes.busy.value).toBe(false)
  })

  it('detach closes consumers and transport and resets so open works after a fresh attach', async () => {
    const first = setup({ own: 'own-1' })
    const decodes = useLivestreamSpikeDecodes()
    decodes.attach(first.ctx)
    decodes.noteRemoteProducer('r1')
    await decodes.open()
    decodes.detach()

    expect(first.made.map((consumer) => consumer.closed)).toEqual([true, true])
    expect(first.transport.close).toHaveBeenCalledTimes(1)
    expect(decodes.tiles.value).toEqual([])
    expect(decodes.remoteProducerIds.value).toEqual([])
    expect(decodes.usedThisSession.value).toBe(false)
    expect(decodes.decodeError.value).toBeNull()

    const second = setup({ own: 'own-2' })
    decodes.attach(second.ctx)
    await decodes.open()
    expect(decodes.tiles.value.map((tile) => tile.producerId)).toEqual(['own-2', 'own-2'])
    expect(second.createRecvTransport).toHaveBeenCalledTimes(1)
    decodes.detach()
  })
})
