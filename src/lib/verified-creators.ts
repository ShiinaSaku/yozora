const CREATOR_HANDLE = "desu"
export const CREATOR_PROFILE_PATH = `/u/${CREATOR_HANDLE}`

/** Public creator attribution is reserved for the canonical profile. */
export function isVerifiedCreatorHandle(handle?: string | null): boolean {
  return handle?.trim().replace(/^@/, "").toLowerCase() === CREATOR_HANDLE
}
