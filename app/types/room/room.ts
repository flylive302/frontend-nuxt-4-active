import type { User } from '../user/auth';
import type {BootstrapRoom, MinimalUser} from '../user/bootstrap';

/**
 * Room type alias for BootstrapRoom.
 * Use BootstrapRoom directly for new code.
 */
export type Room = BootstrapRoom;

export interface CreateRoomPayload {
  name: string;
  country: string;
  type: 'public' | 'private';
  password?: string;
  /**
   * @deprecated Use logo_url and logo_file_id instead (ImageKit CDN upload)
   */
  logo?: File;
  /** ImageKit CDN URL for the room logo */
  logo_url?: string;
  /** ImageKit file ID for cleanup */
  logo_file_id?: string;
}

export interface RoomResponse {
    status: string;
    message: string;
    data: BootstrapRoom;
}

export interface RoomsResponse {
  status: string;
  message: string;
  data: BootstrapRoom[];
  meta: {
    pagination: {
      current_page: number;
      last_page: number;
      per_page: number;
      total: number;
    };
    active_countries: string[];
  }
}

export type RoomMemberRole = 'owner' | 'admin' | 'moderator' | 'member'

export type RoomMemberStatus = 'active' | 'muted' | 'banned'

export interface RoomMember {
  id: number
  room_id: number
  user_id: number
  user: User
  role: RoomMemberRole
  status: RoomMemberStatus
  joined_at: string // ISO 8601
  contribution?: string // Total coins contributed
}

export type RoomJoinRequestStatus = 'pending' | 'approved' | 'rejected'

export interface RoomJoinRequest {
  id: number
  room_id: number
  room?: BootstrapRoom
  user_id: number
  user: MinimalUser
  status: RoomJoinRequestStatus
  message?: string
  created_at: string
  reviewed_at?: string
  reviewed_by?: User
}

export type RoomInvitationStatus = 'pending' | 'accepted' | 'declined' | 'expired'

export interface RoomInvitation {
  id: number
  room_id: number
  room?: BootstrapRoom
  inviter_id: number
  inviter: User
  invitee_id: number
  invitee: User
  status: RoomInvitationStatus
  message?: string
  expires_at?: string
  created_at: string
}

export interface RoomLevel {
  level: number
  name: string
  required_coins: string
  rewards: string[]
}

export interface RoomLevelProgress {
  current_level: number
  current_coins: string
  next_level: RoomLevel | null
  coins_to_next_level: string
  progress_percentage: number
}

export interface GetRoomMembersParams {
  role?: RoomMemberRole
  per_page?: number
  cursor?: string
}

export interface JoinRoomRequest {
  message?: string
}

export interface InviteToRoomRequest {
  user_id: number
  message?: string
}

export interface RoomMemberPagination {
  has_more: boolean
  next_cursor?: string
}

export interface RoomMembersResponse {
  success: true
  data: {
    members: RoomMember[]
    pagination: RoomMemberPagination
  }
}

export interface RoomJoinRequestsResponse {
  success: true
  data: {
    requests: RoomJoinRequest[]
    pagination: RoomMemberPagination
  }
}

export interface RoomInvitationsResponse {
  success: true
  data: {
    invitations: RoomInvitation[]
    pagination: RoomMemberPagination
  }
}

export interface RoomLevelProgressResponse {
  success: true
  data: RoomLevelProgress
}

export interface RoomBlock {
  id: number
  /** Blocked user's minimal profile (backend MinimalUserResource shape). */
  user: MinimalUser
  reason: string | null
  banned_until: string | null // ISO 8601 or null for permanent
  is_permanent: boolean
  blocked_at: string
}

export interface BlockUserRequest {
  user_id: number
  reason?: string
  duration: '15m' | '30m' | '1h' | '8h' | '24h' | 'permanent'
}

export interface UpdateMemberRoleRequest {
  role: 'admin' | 'member'
}

// User Membership State (for smart button)

/**
 * Current user's membership state for a room.
 */
export type RoomMembershipState = 
  | 'none'           // Not a member, no requests
  | 'pending_request' // Has submitted join request
  | 'has_invitation' // Has received invitation
  | 'member'         // Is a member
  | 'blocked'        // Is blocked from room
