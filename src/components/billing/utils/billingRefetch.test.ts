import { describe, expect, it } from 'vitest';
import { GET_CURRENT_BILLING_STATUS_QUERY } from '@/graphql/queries/billing.queries';
import { billingRefetchQueries } from './billingRefetch';

describe('billingRefetchQueries', () => {
  it('refetches the billing status for owner and admin', () => {
    expect(billingRefetchQueries(true, 'org-1')).toEqual([
      { query: GET_CURRENT_BILLING_STATUS_QUERY, variables: { organizationId: 'org-1' } },
    ]);
  });

  it('skips it for roles the backend rejects and without an organization', () => {
    expect(billingRefetchQueries(false, 'org-1')).toEqual([]);
    expect(billingRefetchQueries(true, '')).toEqual([]);
  });
});
