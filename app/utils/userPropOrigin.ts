// Shared by MyPropCard and MyPropDetailModal (My Props).
// the user's original Signature is a permanent prop that is the
// fallback every other Signature switches back to — it can be equipped but
// never unequipped (the server answers 422 `original_signature_locked`).

import type { UserProp } from '~/types/mall/prop'

type UserPropOrigin = Pick<UserProp, 'origin'>

/** Backend `error_code` for an unequip attempt on the original Signature. */
export const ORIGINAL_SIGNATURE_LOCKED_CODE = 'original_signature_locked'

export const ORIGINAL_SIGNATURE_LOCKED_MESSAGE =
  'Your original signature can\'t be unequipped. Equip another signature to switch.'

export function isOriginalSignature(userProp: UserPropOrigin): boolean {
  return userProp.origin === 'original_signature'
}

/** Whether this row is a Rare ID (a temporary Signature, never a Pretty ID). */
export function isRareId(userProp: UserPropOrigin): boolean {
  return userProp.origin === 'rare_id'
}

export function canUnequipUserProp(userProp: UserPropOrigin & Pick<UserProp, 'is_equipped'>): boolean {
  return userProp.is_equipped && !isOriginalSignature(userProp)
}
