export type NotificationType =
  | 'agency_invitation'
  | 'invitation_accepted'
  | 'invitation_declined'
  | 'invitation_expired'
  | 'invitation_cancelled'
  | 'join_request_received'
  | 'join_request_approved'
  | 'join_request_rejected'
  | 'join_request_cancelled'
  | 'member_joined'
  | 'member_left'
  | 'member_removed'
  | 'member_promoted'
  | 'member_demoted'
  | 'agency_approved'
  | 'agency_rejected'
  | 'agency_dissolved'
  | 'system'

export interface Notification {
  id: string
  type: NotificationType
  title: string
  body: string
  data: NotificationData
  read_at: string | null
  created_at: string
  action_url?: string
}

/**
 * Contains IDs and references needed for deep linking and display.
 */
export interface NotificationData {
  agency_id?: number
  agency_name?: string
  agency_logo?: string | null
  
  user_id?: number
  user_name?: string
  user_avatar?: string | null
  
  invitation_id?: number
  
  join_request_id?: number
  
  member_id?: number
  
  [key: string]: unknown
}

export interface NotificationListResponse {
  data: Notification[]
  links: {
    first: string | null
    last: string | null
    prev: string | null
    next: string | null
  }
  meta: {
    path: string
    per_page: number
    next_cursor: string | null
    prev_cursor: string | null
    unread_count: number
  }
}

export interface UnreadCountResponse {
  data: {
    count: number
  }
}

export interface NotificationState {
  items: Notification[]
  unreadCount: number
  loading: boolean
  hasMore: boolean
  cursor: string | null
  lastFetched: number | null
}

export type NotificationColor = 'primary' | 'success' | 'warning' | 'error' | 'info' | 'neutral'

export interface NotificationTypeConfig {
  icon: string
  color: NotificationColor
}

/**
 * Literal class strings so Tailwind v4 can extract them. A template literal
 * (`bg-${color}/15`) produces no candidate and the utility is never generated —
 * the element silently renders unstyled.
 * Typed against NotificationColor so a new colour is a typecheck failure, not
 * another missing style.
 */
export const NOTIFICATION_TINT_CLASS: Record<NotificationColor, string> = {
  primary: 'bg-primary/15',
  success: 'bg-success/15',
  warning: 'bg-warning/15',
  error: 'bg-error/15',
  info: 'bg-info/15',
  // `neutral` is a palette, not a single colour — `bg-neutral/15` is not a
  // utility Tailwind emits. Use the theme's muted surface token instead.
  neutral: 'bg-muted',
}

export const NOTIFICATION_ICON_CLASS: Record<NotificationColor, string> = {
  primary: 'text-primary',
  success: 'text-success',
  warning: 'text-warning',
  error: 'text-error',
  info: 'text-info',
  neutral: 'text-muted',
}

export const NOTIFICATION_TYPE_CONFIG: Record<NotificationType, NotificationTypeConfig> = {
  agency_invitation: { icon: 'i-lucide-mail', color: 'primary' },
  invitation_accepted: { icon: 'i-lucide-user-check', color: 'success' },
  invitation_declined: { icon: 'i-lucide-user-x', color: 'warning' },
  invitation_expired: { icon: 'i-lucide-clock', color: 'neutral' },
  invitation_cancelled: { icon: 'i-lucide-x', color: 'neutral' },
  
  join_request_received: { icon: 'i-lucide-user-plus', color: 'info' },
  join_request_approved: { icon: 'i-lucide-check', color: 'success' },
  join_request_rejected: { icon: 'i-lucide-x', color: 'error' },
  join_request_cancelled: { icon: 'i-lucide-x', color: 'neutral' },
  
  member_joined: { icon: 'i-lucide-users', color: 'success' },
  member_left: { icon: 'i-lucide-user-minus', color: 'warning' },
  member_removed: { icon: 'i-lucide-ban', color: 'error' },
  member_promoted: { icon: 'i-lucide-arrow-up', color: 'success' },
  member_demoted: { icon: 'i-lucide-arrow-down', color: 'warning' },
  
  agency_approved: { icon: 'i-lucide-check-circle', color: 'success' },
  agency_rejected: { icon: 'i-lucide-x-circle', color: 'error' },
  agency_dissolved: { icon: 'i-lucide-archive', color: 'error' },
  
  system: { icon: 'i-lucide-bell', color: 'neutral' },
}

/**
 * Will be replaced with WebSocket when backend is ready.
 */
export const NOTIFICATION_POLLING_CONFIG = {
  /** Interval for fetching new notifications (ms) */
  FETCH_INTERVAL: 30_000, // 30 seconds
  
  /** Interval for updating unread count (ms) */
  COUNT_INTERVAL: 15_000, // 15 seconds
  
  /** Maximum items to fetch per request */
  PAGE_SIZE: 20,
  
  /** Cache duration before refetch (ms) */
  CACHE_DURATION: 60_000, // 1 minute
} as const
