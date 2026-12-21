/**
 * Legacy Firebase Admin SDK removed in favor of offline-first local SQLite authentication.
 * This placeholder prevents accidental runtime imports from pulling cloud credentials.
 */
export function isFirebaseAdminEnabled(): boolean {
  return false;
}
