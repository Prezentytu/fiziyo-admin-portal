import { afterEach, describe, expect, it, vi } from 'vitest';

import { GET } from '../route';

afterEach(() => {
  vi.unstubAllEnvs();
});

describe('GET /api/version', () => {
  it('returns the serving deployment without caching', async () => {
    vi.stubEnv('VERCEL_DEPLOYMENT_ID', 'dpl_current');
    const response = GET();

    expect(await response.json()).toEqual({ deploymentId: 'dpl_current' });
    expect(response.headers.get('Cache-Control')).toBe('no-store');
  });

  it('returns null outside Vercel', async () => {
    vi.stubEnv('VERCEL_DEPLOYMENT_ID', undefined);
    expect(await GET().json()).toEqual({ deploymentId: null });
  });
});
