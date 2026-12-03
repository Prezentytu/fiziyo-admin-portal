import type { LucideIcon } from 'lucide-react';

import type { NavigationItem } from '@/components/layout/navigationConfig';

export interface ChatNavRow {
  label: string;
  href: string;
  matchHrefs?: readonly string[];
  icon: LucideIcon;
  testId: string;
  badge?: number;
}

/**
 * Wiersze menu asystenta: stałe miejsca pracy, potem te same dodatkowe pozycje co w menu klasycznym i w tej samej
 * kolejności (Wizyty, Weryfikacja). Dodatkowe pozycje pochodzą z `navigationConfig`, żeby oba menu się nie rozjechały.
 */
export function chatNavRows(
  base: readonly ChatNavRow[],
  extras: { appointments: NavigationItem | null; verification: NavigationItem | null }
): readonly ChatNavRow[] {
  const rows = [...base];
  if (extras.appointments) rows.push(fromNavigationItem(extras.appointments, 'nav-chat-appointments-link'));
  if (extras.verification) rows.push(fromNavigationItem(extras.verification, 'nav-chat-verification-link'));
  return rows;
}

function fromNavigationItem(item: NavigationItem, testId: string): ChatNavRow {
  return {
    label: item.name,
    href: item.href,
    matchHrefs: item.matchHrefs,
    icon: item.icon,
    testId,
    badge: item.badge,
  };
}
