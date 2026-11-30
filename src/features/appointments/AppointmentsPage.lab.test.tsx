// @vitest-environment-options { "url": "http://localhost:3000" }
import { readFileSync } from 'node:fs';
import { ApolloClient, HttpLink, InMemoryCache } from '@apollo/client';
import { ApolloProvider } from '@apollo/client/react';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppointmentsPage } from './AppointmentsPage';

const organization = vi.hoisted(() => ({ organizationId: 'wz-lab-gabinet', role: 'therapist' }));
vi.mock('@/contexts/OrganizationContext', () => ({
  useOrganization: () => ({ currentOrganization: organization, isLoading: false, isSwitching: false }),
}));

// SPEC-077: integracja z lokalnym API z gałęzi backendu (port 5091, zasiew `wizyty_lab.py`). Uruchamiaj z plikiem
// tokenów w APPOINTMENTS_LAB_SESSIONS; bez niego test jest pomijany (CI nie ma lokalnego API).
const sessionsPath = process.env.APPOINTMENTS_LAB_SESSIONS;
const api = process.env.APPOINTMENTS_LAB_API ?? 'http://localhost:5091/graphql';

describe.skipIf(!sessionsPath)('Wizyty na lokalnym API', { timeout: 30_000 }, () => {
  function renderAs(role: 'therapist' | 'owner' | 'outsider' | 'staff') {
    const sessions = JSON.parse(readFileSync(sessionsPath!, 'utf8')) as Record<string, string>;
    organization.organizationId = role === 'outsider' ? 'wz-lab-drugi' : 'wz-lab-gabinet';
    organization.role = role === 'therapist' ? 'therapist' : role === 'staff' ? 'staff' : 'owner';
    const client = new ApolloClient({
      cache: new InMemoryCache(),
      link: new HttpLink({ uri: api, headers: { Authorization: `Bearer ${sessions[role]}` } }),
    });
    return render(
      <ApolloProvider client={client}>
        <AppointmentsPage />
      </ApolloProvider>
    );
  }
  afterEach(cleanup);

  it('prowadzący widzi prośbę i proponuje termin; prośba czeka na pacjenta', async () => {
    const user = userEvent.setup();
    renderAs('therapist');
    const details = await screen.findByTestId('appointments-request-details', {}, { timeout: 8000 });
    expect(within(details).getByText('Jan Nowak')).toBeVisible();
    expect(within(details).getByText('„Najlepiej po 16:30, wcześniej pracuję.”')).toBeVisible();
    expect(screen.getByTestId('appointments-answer-callback')).toBeVisible();
    expect(screen.getByTestId('appointments-answer-redirect')).toBeVisible();

    await user.click(screen.getByTestId('appointments-answer-propose'));
    const dialog = await screen.findByTestId('appointments-slots-dialog');
    await user.type(within(dialog).getByTestId('appointments-slot-time-0'), '16:30');
    await user.click(within(dialog).getByTestId('appointments-slot-submit'));

    // Otwarta lista pokazuje też prośbę czekającą na wybór pacjenta; przyciski odpowiedzi zostają (np. „Oddzwonimy”).
    expect(
      await screen.findByText(
        (text) => text.startsWith('Pacjent wybiera termin'),
        { selector: 'dd' },
        { timeout: 8000 }
      )
    ).toBeVisible();
    expect(screen.queryByTestId('appointments-answer-propose')).toBeNull();
    expect(screen.getByText('Zaproponowane terminy')).toBeVisible();
  });

  it('właściciel ma ustawienia do edycji, recepcja bez odbiorcy nie widzi próśb', async () => {
    const user = userEvent.setup();
    renderAs('owner');
    await user.click(await screen.findByTestId('appointments-tab-settings', {}, { timeout: 8000 }));
    expect(await screen.findByTestId('appointments-settings-save')).toBeVisible();
    expect(screen.getByTestId('appointments-settings-mode-in_app')).toBeChecked();
    cleanup();

    renderAs('staff');
    expect(await screen.findByTestId('appointments-requests-empty', {}, { timeout: 8000 })).toBeVisible();
  });

  it('drugi gabinet nie widzi prośby pierwszego', async () => {
    const user = userEvent.setup();
    renderAs('outsider');
    await user.click(await screen.findByTestId('appointments-requests-scope-all-btn', {}, { timeout: 8000 }));
    expect(await screen.findByText('Brak próśb w ostatnich 30 dniach.', {}, { timeout: 8000 })).toBeVisible();
  });
});
