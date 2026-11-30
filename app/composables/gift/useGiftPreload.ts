/**
 * Extracted from gift store to keep store free of side-effects (SRP fix).
 * Should be initialized once in the room context (e.g., useRoomGifts or room page).
 */
import { watch, type Ref } from 'vue'
import { useDebounceFn } from '@vueuse/core'
import type { Gift } from '~/types/gift/gift'
import * as giftAssetCache from '~/services/giftAssetCache'
import { resolveSvgaPlugin } from './useSvgaPlugin'

let _roomAudio: { prepareGift: (giftId: number, recipientIds: number[]) => void } | null = null

/**
 * @param selectedGift - Reactive ref to the currently selected gift
 * @param selectedRecipients - Reactive ref to the selected recipient IDs
 */
export function useGiftPreload(
  selectedGift: Ref<Gift | null>,
  selectedRecipients: Ref<number[]>
): void {
  const debouncedPreload = useDebounceFn(
    async (gift: Gift, recipients: number[]) => {
      if (!_roomAudio) _roomAudio = useRoomAudio()

      // 1. Preload locally for sender (instant playback)
      await giftAssetCache.preloadGift(gift, resolveSvgaPlugin())

      // 2. Send prepare signal to recipients
      _roomAudio.prepareGift(gift.id, recipients)
    },
    300
  )

  watch(
    [selectedGift, () => selectedRecipients.value.length],
    ([gift, _count]) => {
      if (!gift || selectedRecipients.value.length === 0) return
      debouncedPreload(gift, selectedRecipients.value)
    }
  )
}
