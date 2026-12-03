import { InMemoryCache } from '@apollo/client';

/**
 * Cache klienta Apollo. Typy bez `id` czytane kilkoma zapytaniami o różne pola scalamy,
 * inaczej każde zapytanie wypycha pola drugiego i oba refetchują się nawzajem.
 */
export function createApolloCache(): InMemoryCache {
  return new InMemoryCache({
    typePolicies: {
      // Ustawienia wizyt gabinetu: GetAppointmentSettings i GetAppointmentSettingsPhone czytają różne pola.
      AppointmentSettingsView: { merge: true },
    },
  });
}
