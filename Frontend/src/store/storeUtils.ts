/**
 * Per-user storage key generator.
 * Each user gets their own isolated localStorage namespace.
 * e.g. user "yaggodl" → key "storm-fantasy:yaggodl"
 */
export function userKey(storeName: string, userId: string): string {
  return `${storeName}:${userId.toLowerCase()}`
}