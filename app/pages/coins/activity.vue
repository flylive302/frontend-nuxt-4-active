<script setup lang="ts">
import { FILTER_TABS, type FilterTab } from '~/constants/economy/transactionConstants'

definePageMeta({
  layout: 'alt',
  middleware: 'auth',
})

const transactionStore = useTransactionStore()
const { fetchTransactions, loadMore, changeFilter, fetchSummary } = useTransactionData()

const activeTab = ref(0)

const transactionsByDate = computed(() => transactionStore.transactions.transactionsByDate)
const isLoading = computed(() => transactionStore.transactions.loading)
const hasMore = computed(() => transactionStore.transactions.hasMore)
const error = computed(() => transactionStore.transactions.error)
const isEmpty = computed(() => transactionStore.isEmpty)
const currentFilter = computed(() => transactionStore.currentFilter)

const { items: activityItems, toggleDate, toggleExpanded } = useTransactionActivityList(transactionsByDate)

const activeTabConfig = computed<FilterTab>(() => FILTER_TABS[activeTab.value] ?? FILTER_TABS[0]!)

await useAsyncData('coin-activity', async () => {
  if (transactionStore.transactions.transactionsByDate.length === 0) {
    await fetchTransactions({ type: 'all' }, true)
  }
  return true
})

// Summary strip is secondary — load it after the list, never block on it.
onMounted(() => {
  if (!transactionStore.summary) void fetchSummary()
})

async function handleTabChange(index: number): Promise<void> {
  activeTab.value = index
  const filter = FILTER_TABS[index]?.value ?? 'all'
  await changeFilter(filter)
}

async function handleRetry(): Promise<void> {
  await fetchTransactions({ type: currentFilter.value }, true)
}

if (import.meta.client) {
  const { useInfiniteScroll } = await import('@vueuse/core')
  useInfiniteScroll(
    () => window,
    async () => {
      if (!hasMore.value || isLoading.value) return
      await loadMore()
    },
    { distance: 400, interval: 200 }
  )
}
</script>

<template>
  <main>
    <NavAlt spacer back-to="/coins/request">Activity History</NavAlt>
    <!-- NavAlt bar is ~h-11 (its `spacer` covers the safe-area inset) — h-12 clears it fully. -->
    <div class="h-12" />

    <div class="flex overflow-x-auto border-b-2 border-black shadow-xl shadow-primary-950/50">
      <UButton
        v-for="(tab, index) in FILTER_TABS" :key="tab.value" :variant="activeTab === index ? 'subtle' : 'soft'"
        :color="activeTab === index ? 'primary' : 'neutral'" size="lg" class="rounded-none min-w-fit"
        :icon="tab.icon"
        @click="handleTabChange(index)"
      >
        {{ tab.label }}
      </UButton>
    </div>

    <EconomyActivitySummary />

    <div v-if="error" class="px-3 py-8 text-center">
      <UAlert
        color="error"
        variant="soft"
        icon="i-lucide-alert-circle"
        title="Failed to load activity"
        :description="error"
      />
      <UButton
        class="mt-4"
        color="primary"
        variant="soft"
        @click="handleRetry"
      >
        Try Again
      </UButton>
    </div>

    <div v-else-if="isEmpty && !isLoading" class="px-3 py-16 text-center">
      <UIcon :name="activeTabConfig.icon" class="size-16 mx-auto text-muted mb-4" />
      <p class="text-lg font-semibold">Nothing here yet</p>
      <p class="text-sm text-muted mt-1">
        {{ activeTabConfig.emptyHint }}
      </p>
    </div>

    <template v-else>
      <!-- Plain list on purpose: a virtual scroller has to measure every
           row and mis-caches rows whose height changes (expand/collapse).
           Rows use `content-visibility: auto` so off-screen ones are skipped
           by layout/paint natively, which is all 20-per-page needs. -->
      <div class="activity-list">
        <template v-for="item in activityItems" :key="item.key">
          <div
            v-if="item.type === 'header'"
            class="flex items-center justify-between px-3 pt-4 pb-2 cursor-pointer"
            @click="toggleDate(item.date)"
          >
            <SectionTitle>{{ item.dateFormatted }}</SectionTitle>
            <UIcon name="i-lucide-chevron-down" :class="{ 'rotate-180': item.collapsed }" class="transition-transform" />
          </div>
          <EconomyTransactionItem
            v-else
            :transaction="item.transaction"
            :expanded="item.expanded"
            @toggle="toggleExpanded(item.transaction.id)"
          />
        </template>
      </div>

      <div v-if="isLoading" class="py-4 text-center">
        <UIcon name="i-lucide-loader-2" class="size-6 animate-spin" />
        <p class="text-sm text-muted mt-2">Loading...</p>
      </div>

      <div v-else-if="!hasMore && !isEmpty" class="py-6 text-center text-sm text-muted">
        You're all caught up!
      </div>
    </template>
  </main>
</template>
