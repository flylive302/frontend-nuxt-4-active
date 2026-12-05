<script setup lang="ts">
import { ASSETS } from '~/constants/assets'
import { withImageKitTransform } from '~/utils/imagekit'
import { resolveMiceWaveRingColor } from '~/utils/mice-wave-ring-color'
import { wholeGiftValue } from '~/utils/gift'
const props = defineProps<{
  seatId: number;
}>();

const seatsStore = useRoomSeatsStore();
const roomStore = useRoomStore();
const { resolveProp } = usePropLookup();
const { isFrameAnimationAllowed } = useFrameAnimationBudget();
const { rankBadgeFor } = useRoomRankBadge();

// Seat is 0-indexed internally, but seatId prop is 1-indexed
const seatIndex = computed(() => props.seatId - 1);

// Get seat data from store (seatsWithUsers provides live user objects)
const seat = computed(() => seatsStore.seatsWithUsers[seatIndex.value]);

const isEmpty = computed(() => !seat.value?.user);

const isLocked = computed(() => seat.value?.isLocked ?? false);

const isInviteTarget = computed(() => {
  return seatsStore.inviteModeSeat === seatIndex.value;
});

const isActiveSpeaker = computed(() => seat.value?.isActive ?? false);

const isMuted = computed(() => seat.value?.isMuted ?? false);

// Open the seat drawer (store holds 0-indexed seat index)
function openDrawer() {

  seatsStore.openSeat(seatIndex.value);
}

const avatarSrc = computed(() => {
  if (isEmpty.value) {
    return undefined; // Don't pass img prop when empty
  }
  return seat.value?.user?.avatar || undefined;
});

// Avatar source - only set when seat is occupied
const userFrameId = computed(() => {
  if (isEmpty.value) {
    return undefined;
  }
  return seat.value?.user?.frame_id ?? undefined;
});

// Frame animation budget: over-budget seats render the
// cached still-frame instead of a live SVGA loop.
const frameAnimationAllowed = computed(() => isFrameAnimationAllowed(seatIndex.value));

// Speaking-indicator ring color — from the equipped mice-wave prop's
// metadata.color, or the default ring color when absent/malformed.
const speakingRingColor = computed(() => {
  const metadata = resolveProp(seat.value?.user?.mice_wave_id)?.metadata;
  return resolveMiceWaveRingColor(metadata);
});

const displayName = computed(() => {
  if (isEmpty.value) {
    return isLocked.value ? 'Locked' : `${props.seatId}`;
  }
  const name = seat.value?.user?.name || 'Unknown';
  const badge = rankBadgeFor(seat.value?.user);
  return badge ? `${badge} ${name}` : name;
});

// Cumulative coin value of gifts received during this session
const seatGiftTotal = computed(() => {
  if (!seat.value?.user) return 0;
  // Totals carry fractional lucky split values — show whole coins, rounded down.
  return wholeGiftValue(seatsStore.seatGiftTotals.get(seat.value.user.id) ?? 0);
});

// Seat Reaction currently playing for this seat's occupant (ADR 0015)
const activeReaction = computed(() => {
  const userId = seat.value?.user?.id;
  if (userId === undefined) return undefined;
  return seatsStore.activeReactions.get(userId);
});

function clearActiveReaction(): void {
  const userId = seat.value?.user?.id;
  if (userId !== undefined) seatsStore.clearReaction(userId);
}

// Lucky Number: ✓ while the round is live and this user has
// picked; their number at reveal; a one-shot crown flash when they won.
const luckyNumberBadge = computed<{ kind: 'picked' } | { kind: 'revealed'; number: number; winner: boolean } | null>(() => {
  const userId = seat.value?.user?.id;
  if (userId === undefined) return null;
  const reveal = seatsStore.luckyNumberReveal;
  if (reveal) {
    const number = reveal.picks[String(userId)];
    if (number === undefined) return null;
    return { kind: 'revealed', number, winner: reveal.winners.includes(String(userId)) };
  }
  if (seatsStore.luckyNumberRound && seatsStore.luckyNumberPickedUserIds.has(userId)) {
    return { kind: 'picked' };
  }
  return null;
});
</script>

<template>
  <div
    class="flex flex-col items-center text-center cursor-pointer"
    :class="{ 'ring-2 ring-secondary bg-secondary/10 animate-pulse': isInviteTarget }"
    :data-user-id="seat?.user?.id ?? undefined"
    @click="openDrawer"
  >
    <div class="relative w-full">
      <Transition name="seat-pop" mode="out-in">
        <!-- Occupied seat with an active Seat Reaction: swap in the player (ADR 0015) -->
        <RoomReactionSeatPlayer
          v-if="!isEmpty && activeReaction"
          :key="`reacting-${activeReaction!.code}-${activeReaction!.startedAt}`"
          :code="activeReaction!.code"
          class="relative z-20 aspect-square"
          @done="clearActiveReaction"
        />
        <UserAvatar
            v-else-if="!isEmpty"
            key="occupied"
            :animated="true"
            :defer-frame-animation="true"
            :static-frame="!frameAnimationAllowed"
            :frame-id="userFrameId"
            :user-name="seat?.user?.name"
            :img="avatarSrc ?? ASSETS.AVATAR_PLACEHOLDER"
            class="relative z-20"
        />
        <UserAvatar
          v-else-if="isLocked"
          key="locked"
          :img="ASSETS.LOCK_SEAT_IMG"
          class="relative z-20"
        />
        <!-- Empty seat: VIP seat image if owner VIP > 11, else default -->
        <UserAvatar
          v-else
          key="empty"
          :img="(roomStore?.currentRoom?.owner?.vip_level ?? 0) > 2 ? withImageKitTransform(`https://ik.imagekit.io/flylive/vip/${roomStore.currentRoom!.owner!.vip_level}/seat.webp`, { w: 256 }) : undefined"
          class="relative z-20"
        />
      </Transition>

      <Transition name="seat-fade">
        <span
          v-if="!isEmpty && isMuted"
          class="absolute bottom-0 -right-1 z-20 flex items-center justify-center size-4.5 rounded-full bg-neutral-950/80 ring-1 ring-white/20"
        >
          <UIcon name="i-lucide-mic-off" class="size-3 text-error-400" />
        </span>
      </Transition>

      <Transition name="seat-fade">
        <span
          v-if="luckyNumberBadge"
          :key="luckyNumberBadge.kind"
          class="absolute -top-1 -right-1 z-30 flex items-center justify-center min-w-5 h-5 px-1 rounded-full text-[11px] font-bold leading-none ring-1 ring-white/30"
          :class="luckyNumberBadge.kind === 'picked' ? 'bg-primary text-white' : 'bg-gold text-neutral-950 tabular-nums'"
          :aria-label="luckyNumberBadge.kind === 'picked' ? 'Picked a number' : `Picked ${luckyNumberBadge.number}`"
        >
          <UIcon v-if="luckyNumberBadge.kind === 'picked'" name="i-lucide-check" class="size-3" />
          <template v-else>{{ luckyNumberBadge.number }}</template>
        </span>
      </Transition>
      <span
        v-if="luckyNumberBadge?.kind === 'revealed' && luckyNumberBadge.winner"
        class="lucky-crown absolute inset-x-0 -top-3 z-30 flex justify-center pointer-events-none"
        aria-label="Winner"
      >
        <UIcon name="i-lucide-crown" class="size-6 text-gold drop-shadow" />
      </span>

      <span
        v-if="!isEmpty && isActiveSpeaker"
        class="speaking-ring absolute inset-0 z-10 rounded-full pointer-events-none"
        :style="{ '--seat-ring-color': speakingRingColor }"
      />

    </div>

    <div class="rounded-xl w-fit max-w-full px-2 bg-neutral-950/50">
      <MarqueeName
          text-class="text-xs font-semibold text-center drop-shadow-lg leading-none"
          :name="displayName"
          :vip="seat?.user?.vip_level"
      />
    </div>

    <p v-if="seat?.user" class="text-xs min-h-3 truncate rounded-xl w-fit max-w-full px-1 bg-neutral-950/50 -mt-1"><img :src="ASSETS.COIN_ICON" class="inline-block size-3 align-text-bottom" alt=""> {{ formatCurrency(seatGiftTotal) }}</p>

  </div>
</template>

<style scoped>
.seat-pop-enter-active,
.seat-pop-leave-active {
  transition: opacity 0.15s ease, transform 0.15s ease;
}
.seat-pop-enter-from {
  opacity: 0;
  transform: scale(0.6);
}
.seat-pop-leave-to {
  opacity: 0;
  transform: scale(0.6);
}

.seat-fade-enter-active,
.seat-fade-leave-active {
  transition: opacity 0.12s ease;
}
.seat-fade-enter-from,
.seat-fade-leave-to {
  opacity: 0;
}

/* Speaking indicator: CSS ring "breathe".
   The ring is painted once (static box-shadow); only transform + opacity
   animate, so the compositor runs it with no per-frame repaint. Animating the
   box-shadow spread instead repainted every speaking seat on every frame —
   main-thread work on the low-end phones.
   scale(1.1) moves the outer edge ~3px on a ~60px seat, matching the old
   2px → 5px spread. No will-change: a running transform animation already
   gets its own layer. */
.speaking-ring {
  box-shadow: 0 0 0 2px var(--seat-ring-color, #f97316);
  animation: seat-ring-breathe 1.2s ease-in-out infinite;
}

@keyframes seat-ring-breathe {
  0%, 100% {
    transform: scale(1);
    opacity: 0.9;
  }
  50% {
    transform: scale(1.1);
    opacity: 0.5;
  }
}

.lucky-crown {
  animation: lucky-crown-flash 1.5s ease-out both;
}

@keyframes lucky-crown-flash {
  0% { opacity: 0; transform: translateY(6px) scale(0.6); }
  15% { opacity: 1; transform: translateY(0) scale(1.15); }
  30% { transform: scale(1); }
  80% { opacity: 1; }
  100% { opacity: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .lucky-crown {
    animation: lucky-crown-fade 1.5s ease-out both;
  }
  @keyframes lucky-crown-fade {
    0%, 80% { opacity: 1; }
    100% { opacity: 0; }
  }
  .speaking-ring {
    animation: none;
    box-shadow: 0 0 0 3px var(--seat-ring-color, #f97316);
    opacity: 0.8;
  }
}
</style>
