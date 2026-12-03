import { ApolloClient, ApolloLink } from '@apollo/client';
import { Observable } from '@apollo/client/utilities';
import { describe, expect, it } from 'vitest';

import {
  GET_APPOINTMENT_SETTINGS_PHONE_QUERY,
  GET_APPOINTMENT_SETTINGS_QUERY,
} from '@/graphql/queries/appointments.queries';
import { createApolloCache } from '@/lib/apollo/cache';

const settings = {
  __typename: 'AppointmentSettingsView',
  mode: 'PHONE',
  bookingUrl: null,
  bookingLabel: null,
  reminderHours: 24,
  recipients: ['LEAD_THERAPIST'],
  canEdit: true,
  contactPhone: '22 123 45 67',
  patientPhone: '22 123 45 67',
};

describe('cache ustawień wizyt', () => {
  it('dwa zapytania o appointmentSettings nie nadpisują się nawzajem', async () => {
    let calls = 0;
    const link = new ApolloLink(() => {
      calls += 1;
      return new Observable((observer) => {
        observer.next({ data: { appointmentSettings: settings } });
        observer.complete();
      });
    });
    const client = new ApolloClient({ link, cache: createApolloCache() });
    const subs = [GET_APPOINTMENT_SETTINGS_QUERY, GET_APPOINTMENT_SETTINGS_PHONE_QUERY].map((query) =>
      client.watchQuery({ query, fetchPolicy: 'cache-and-network' }).subscribe(() => {})
    );
    await new Promise((resolve) => setTimeout(resolve, 200));
    subs.forEach((sub) => sub.unsubscribe());
    expect(calls).toBeLessThanOrEqual(2);
    expect(client.readQuery({ query: GET_APPOINTMENT_SETTINGS_QUERY })?.appointmentSettings?.mode).toBe('PHONE');
    expect(client.readQuery({ query: GET_APPOINTMENT_SETTINGS_PHONE_QUERY })?.appointmentSettings?.contactPhone).toBe(
      '22 123 45 67'
    );
  });
});
