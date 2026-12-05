import { describe, expect, it } from 'vitest';
import { canReviewExercises, canVerifyCatalog, normalizeSystemRole } from '../systemRole';

describe('systemRole', () => {
  it('reads the demo pool reviewer from the backend enum', () => {
    expect(normalizeSystemRole('DEMO_REVIEWER')).toBe('DemoReviewer');
  });

  it('lets the demo pool reviewer into the catalog queue without team review rights', () => {
    expect(canVerifyCatalog('DemoReviewer')).toBe(true);
    expect(canReviewExercises('DemoReviewer')).toBe(false);
  });

  it('keeps the team in the catalog queue and everyone else out', () => {
    expect(canVerifyCatalog('ContentManager')).toBe(true);
    expect(canVerifyCatalog('SiteSuperAdmin')).toBe(true);
    expect(canVerifyCatalog('SiteAdmin')).toBe(false);
    expect(canVerifyCatalog(null)).toBe(false);
  });
});
