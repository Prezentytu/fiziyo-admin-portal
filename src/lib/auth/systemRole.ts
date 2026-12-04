/**
 * Global backoffice roles. The backend returns them in SCREAMING_SNAKE_CASE (e.g. `CONTENT_MANAGER`).
 */
export type SystemRole = 'SiteSuperAdmin' | 'SiteAdmin' | 'ContentManager' | 'DemoReviewer';

const SYSTEM_ROLES: Record<string, SystemRole> = {
  sitesuperadmin: 'SiteSuperAdmin',
  siteadmin: 'SiteAdmin',
  contentmanager: 'ContentManager',
  demoreviewer: 'DemoReviewer',
};

export function normalizeSystemRole(rawRole: string | null | undefined): SystemRole | null {
  if (!rawRole) return null;
  return SYSTEM_ROLES[rawRole.toLowerCase().replace(/_/g, '')] ?? null;
}

/** Matches PermissionService in the backend: exercise review for ContentManager and SiteSuperAdmin. */
export function canReviewExercises(role: SystemRole | null): boolean {
  return role === 'SiteSuperAdmin' || role === 'ContentManager';
}

/**
 * Who opens the catalog verification queue: the FiziYo team, plus the demo pool reviewer (an external
 * physiotherapist) who sees and approves only demo pool exercises. The backend narrows the queue and every
 * mutation to that scope; the UI only hides team-only tools.
 */
export function canVerifyCatalog(role: SystemRole | null): boolean {
  return canReviewExercises(role) || role === 'DemoReviewer';
}
