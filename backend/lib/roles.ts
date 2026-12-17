/**
 * Pure role helpers. No Sails dependency so they can be unit-tested in isolation.
 */

export interface RoleClaims {
  roles?: unknown;
  groups?: unknown;
  [claim: string]: unknown;
}

function toStringList(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }
  return value
    .filter((entry): entry is string => typeof entry === 'string')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}

/**
 * Deduplicated union of the `roles` (app roles) and `groups` (group object IDs) claims.
 * Non-array claims and non-string entries are ignored.
 */
export function normaliseRoles(claims: RoleClaims | null | undefined): string[] {
  if (!claims || typeof claims !== 'object') {
    return [];
  }
  return Array.from(new Set([...toStringList(claims.roles), ...toStringList(claims.groups)]));
}

/**
 * Any-of match after trimming. An undefined or empty requirement always passes.
 */
export function hasAnyRequiredRole(
  userRoles: readonly string[] | undefined,
  required: readonly string[] | undefined,
): boolean {
  const requiredRoles = toStringList(required);
  if (requiredRoles.length === 0) {
    return true;
  }
  const held = new Set(toStringList(userRoles));
  return requiredRoles.some((role) => held.has(role));
}
