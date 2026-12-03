import { Users } from 'lucide-react';
import { describe, expect, it } from 'vitest';

import { appointmentsItem, verificationItem } from '@/components/layout/navigationConfig';
import { getVerificationScopes } from '@/features/verification/utils/verificationScopes';
import { chatNavRows } from '../chatNavRows';

const base = [{ label: 'Pacjenci', href: '/patients', icon: Users, testId: 'nav-chat-patients-link' }];
const scopes = getVerificationScopes({
  canManageOrganization: true,
  canReviewExercises: false,
  isSiteSuperAdmin: false,
});

describe('chatNavRows', () => {
  it('bez flagi wizyt i weryfikacji zostają stałe wiersze', () => {
    expect(chatNavRows(base, { appointments: null, verification: null }).map((row) => row.href)).toEqual(['/patients']);
  });

  it('menu asystenta ma Wizyty z licznikiem próśb, przed Weryfikacją jak menu klasyczne', () => {
    const rows = chatNavRows(base, {
      appointments: appointmentsItem(3),
      verification: verificationItem(scopes, 5),
    });
    expect(rows.map((row) => row.href)).toEqual(['/patients', '/appointments', '/organization/verification']);
    expect(rows[1]).toMatchObject({ label: 'Wizyty', badge: 3, testId: 'nav-chat-appointments-link' });
    expect(rows[2]).toMatchObject({ testId: 'nav-chat-verification-link', badge: 5 });
  });
});
