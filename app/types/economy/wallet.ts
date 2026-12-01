import type { IapStore } from './iap'

export interface BalanceSnapshot {
  before: number
  after: number
}

export interface MyBalance {
  coins: BalanceSnapshot | null
  diamonds: BalanceSnapshot | null
}

export interface MyXP {
  wealth: BalanceSnapshot | null
  charm: BalanceSnapshot | null
}

/**
 * Transaction amount from current user's perspective.
 */
export interface TransactionAmount {
  value: number // Negative = spent, Positive = gained
  currency: 'coins' | 'diamonds'
  formatted: string // Pre-formatted with sign
}

/**
 * Other party in the transaction (identity only, no balance/XP).
 */
export interface OtherParty {
  id: number
  name: string
  signature: string
  avatar_url: string | null
}

export type TransactionRole = 'initiator' | 'beneficiary'

export type TransactionStatus = 'pending' | 'completed' | 'failed'

export type TransactionType =
  | 'gift'
  | 'room_commission'
  | 'coin_transfer'
  | 'diamond_exchange'
  | 'system_reward'
  | 'system_generation'
  | 'agency_income'
  | 'reward_claim'
  | 'target_refund'
  | 'owner_bonus'
  | 'prop_purchase'
  | 'prop_gift'
  | 'vip_purchase'
  | 'vip_gift'
  | 'store_purchase'
  | 'store_refund'
  | 'game_bet'
  | 'game_win'
  | 'lucky_payout'
  | 'rare_id_entry_fee'
  | 'rare_id_bid_hold'
  | 'rare_id_bid_refund'
  | 'rare_id_entry_refund'
  | 'manual_adjustment'
  | 'diamond_deduction'
  | 'diamond_to_coin_conversion'
  | 'diamond_handover'

/** The four Rare ID auction ledger types (entry fee, bid hold, and their refunds). */
export type RareIdTransactionType = Extract<TransactionType, `rare_id_${string}`>

/**
 * Filter options for transaction history.
 * User-intent buckets (received/sent/purchases/games/diamonds) are resolved
 * server-side; legacy keys stay for older app bundles.
 */
export type TransactionTypeFilter =
  | 'all'
  | 'received'
  | 'sent'
  | 'purchases'
  | 'games'
  | 'diamonds'
  | 'coins'
  | 'gift'
  | 'room_commission'
  | 'agency_income'
  | 'coin_transfer'

/**
 * Money flow from the perspective user's side.
 */
export type TransactionDirection = 'in' | 'out'

/**
 * Room a transaction happened in (gifts, commissions).
 */
export interface TransactionRoom {
  id: number
  name: string
}

export interface TransactionMetadata {
  gift_id?: number
  gift_name?: string
  quantity?: number
  room_id?: number
  room_name?: string
  diamonds_deducted?: number
  coins_received?: number
  exchange_rate?: number
  /** `store_purchase` / `store_refund` only — which app store this ran through. */
  store?: IapStore
  /** `store_purchase` / `store_refund` only — e.g. `iap_apple`, `iap_google`. */
  channel?: string
  /** Rare ID auction rows only — the auction's Rare ID (text, may have leading zeros). */
  rare_id?: string
  [key: string]: unknown
}

/**
 * Single transaction record from API (v2 - perspective-aware).
 */
export interface Transaction {
  id: string
  type: TransactionType
  timestamp: string // ISO 8601
  title: string
  description: string
  thumbnail_url?: string
  status: TransactionStatus
  my_role: TransactionRole
  amount: TransactionAmount
  my_balance: MyBalance | null
  my_xp: MyXP | null
  other_party: OtherParty | null
  /** Optional until the backend deploy that adds them ships. */
  direction?: TransactionDirection
  room?: TransactionRoom | null
  metadata: TransactionMetadata
}

export interface TransactionsByDate {
  date: string // YYYY-MM-DD
  date_formatted: string // e.g., "10 January, 2026"
  transactions: Transaction[]
}

/**
 * Transaction summary statistics (matches backend response shape).
 */
export interface TransactionSummary {
  coins: {
    total_earned: number
    total_spent: number
    transaction_count: number
  }
  diamonds: {
    total_earned: number
    transaction_count: number
  }
  gifts: {
    total_sent: number
    total_received: number
  }
}

export interface GetTransactionsParams {
  type?: TransactionTypeFilter
  page?: number
  per_page?: number
  cursor?: string
  date_from?: string
  date_to?: string
  sort?: 'newest' | 'oldest'
}

export interface TransactionPagination {
  current_page: number
  per_page: number
  total_pages?: number
  total_transactions?: number
  has_more: boolean
  next_cursor?: string
}

export interface TransactionsResponse {
  success: true
  data: {
    transactions_by_date: TransactionsByDate[]
    pagination: TransactionPagination
  }
}

export interface TransactionSummaryResponse {
  success: true
  data: TransactionSummary
}
