import { describe, expect, it } from 'vitest';

import { isNewDeployment, parseDeploymentId, readClientDeploymentId } from '../deploymentCheck';

describe('parseDeploymentId', () => {
  it('reads the id from the version answer', () => {
    expect(parseDeploymentId({ deploymentId: 'dpl_new' })).toBe('dpl_new');
  });

  it.each([null, {}, { deploymentId: null }, { deploymentId: '' }, { deploymentId: 42 }, 'dpl_new'])(
    'gives null for an unusable answer %#',
    (body) => {
      expect(parseDeploymentId(body)).toBeNull();
    }
  );
});

describe('isNewDeployment', () => {
  it('is true only when both ids are known and differ', () => {
    expect(isNewDeployment('dpl_old', 'dpl_new')).toBe(true);
    expect(isNewDeployment('dpl_old', 'dpl_old')).toBe(false);
    expect(isNewDeployment(null, 'dpl_new')).toBe(false);
    expect(isNewDeployment('dpl_old', null)).toBe(false);
  });
});

describe('readClientDeploymentId', () => {
  it('reads data-dpl-id from <html>', () => {
    const root = document.createElement('html');
    root.dataset.dplId = 'dpl_old';
    expect(readClientDeploymentId(root)).toBe('dpl_old');
  });

  it('is null without the attribute (local dev)', () => {
    expect(readClientDeploymentId(document.createElement('html'))).toBeNull();
  });
});
