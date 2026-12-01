export type PropType = 'frame' | 'signature' | 'room_theme' | 'chat_bubble' | 'entry_animation' | 'data_card' | 'mice_wave' | 'slides'

export type PropStatus = 'active' | 'expired'

export type PropSourceType = 'purchase' | 'gift' | 'reward' | 'system'

/**
 * Where a prop comes from. Only `mall` props are sold in the mall; `pretty_id`
 * rows are claimed numbers; `original_signature` is the user's own original
 * Signature, kept as a permanent prop; `rare_id` is a temporary
 * Signature (always has `expires_at`, 1-8 characters (A–Z, 0–9), leading zeros significant —
 * keep `signature_value` a string) won in a Pretty ID event (step 2).
 */
export type PropOrigin = 'mall' | 'pretty_id' | 'original_signature' | 'rare_id'

/**
 * Prop type category with count.
 * Note: API returns 'label' not 'name'. Icon is derived from PROP_TYPE_ICONS.
 */
export interface PropTypeInfo {
  type: PropType
  label: string
  count: number
}

/**
 * Prop from catalog (GET /api/v1/props).
 */
export interface Prop {
  id: number
  name: string
  description: string | null
  type: PropType
  thumbnail_url: string
  asset_url: string
  price: number
  duration_days: number | null
  is_purchasable: boolean
  is_giftable: boolean
  is_available: boolean
  inventory_count: number | null
  vip_level_required: number
  signature_value: string | null
  metadata: Record<string, unknown> | null
}

/**
 * User's owned prop (GET /api/v1/user/props).
 */
export interface UserProp {
  id: number
  prop_id: number
  type: PropType
  name: string
  thumbnail_url: string
  asset_url: string
  purchased_at: string
  expires_at: string | null
  is_equipped: boolean
  source_type: PropSourceType
  days_remaining: number | null
  is_valid: boolean
  /** The Signature number — non-null only for `signature` rows. */
  signature_value: string | null
  origin: PropOrigin
}

/**
 * Equipped prop info (from GET /api/v1/user/props/equipped).
 */
export interface EquippedProp {
  id: number
  prop_id: number
  name: string
  asset_url: string
}

export interface EquippedPropsMap {
  frame: EquippedProp | null
  signature: EquippedProp | null
  room_theme: EquippedProp | null
  chat_bubble: EquippedProp | null
  entry_animation: EquippedProp | null
  data_card: EquippedProp | null
  mice_wave: EquippedProp | null
  slides: EquippedProp | null
}

export interface PropPagination {
  next_cursor: string | null
  prev_cursor: string | null
  has_more: boolean
  per_page: number
}

export interface GetPropsParams {
  type?: PropType
  per_page?: number
  cursor?: string
}

export interface GetUserPropsParams {
  type?: PropType
  status?: PropStatus | 'all'
  per_page?: number
  cursor?: string
}

export interface PropListResponse {
  status: 'success'
  message: string
  data: {
    props: Prop[]
    pagination: PropPagination
  }
}

export interface PropTypesResponse {
  status: 'success'
  message: string
  data: {
    types: PropTypeInfo[]
  }
}

export interface PropShowResponse {
  status: 'success'
  message: string
  data: {
    prop: Prop
  }
}

export interface UserPropsResponse {
  status: 'success'
  message: string
  data: {
    props: UserProp[]
    pagination: PropPagination
  }
}

export interface EquippedPropsResponse {
  status: 'success'
  message: string
  data: {
    equipped: EquippedPropsMap
  }
}

export interface PropPurchaseResponse {
  status: 'success'
  message: string
  data: {
    user_prop_id: number
    transaction_id: number
    balance: {
      coins_before: number
      coins_after: number
    }
  }
}

export interface PropEquipResponse {
  status: 'success'
  message: string
  data: {
    equipped_prop_id: number
    type: PropType
    /** The user's Signature after the equip — non-null when `type` is `signature`. */
    signature: string | null
  }
}

export interface PropUnequipResponse {
  status: 'success'
  message: string
  data: {
    type: PropType
    prop_id: number
    /**
     * The user-prop now equipped for this type. For a signature this is the
     * user's original-signature row (unequip switches back to the original);
     * null for every other type.
     */
    equipped_prop_id: number | null
    /** The user's Signature after the unequip — non-null when `type` is `signature`. */
    signature: string | null
  }
}

export interface CatalogState {
  items: Prop[]
  loading: boolean
  error: string | null
  hasMore: boolean
  cursor: string | null
}

export interface UserPropsState {
  items: UserProp[]
  loading: boolean
  error: string | null
  hasMore: boolean
  cursor: string | null
}
