/**
 * Exchange rate information response.
 * GET /api/v1/user/exchange
 */
export interface ExchangeInfo {
  /** Exchange rate: 1 diamond = X coins */
  coins_per_diamond: number
  is_enabled: boolean
  user_coins_balance: string
  user_diamonds_balance: number
}

/**
 * Exchange request payload.
 * POST /api/v1/user/exchange
 */
export interface ExchangeRequest {
  /** Number of diamonds to exchange (positive integer ≥1) */
  diamond_amount: number
}

/**
 * Exchange result response.
 * POST /api/v1/user/exchange success response
 */
export interface ExchangeResult {
  diamonds_deducted: number
  coins_received: number
  new_coin_balance: string
  new_diamond_balance: number
  exchange_rate: number
}
