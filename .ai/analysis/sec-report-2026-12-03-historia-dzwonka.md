# Security review: historia dzwonka w localStorage i czyszczenie przy zmianie osoby

## Scope

PR #433 (`feat/powiadomienia-historia`). Zmiana w `src/lib/auth/userBrowserState.ts`: `clearUserBrowserState` czyści
też prefiksy `fiziyo:notifications-history:` i `fiziyo:seen-duplicate-submissions:`. Stałe prefiksów żyją w tym
pliku, a `notificationsHistory.ts` i `NotificationsBell.tsx` je importują. Przy okazji: `mergeNotificationsHistory`
nie zmienia wpisów źródła, które jeszcze się nie wczytało.

Bez zmian: token backendu, `tokenCache`, `src/proxy.ts`, `OrganizationGuard`, kontrakt GraphQL.

## Findings and mitigation

- P1 (naprawione w tym PR, test `src/lib/auth/__tests__/useAppSignOut.test.tsx`): historia dzwonka trzyma do 30 dni
  `patient:<uuid>` z etykietą sygnału (np. `Ból 8/10`) i nazwy prywatnych ćwiczeń organizacji. Przed poprawką klucz
  przeżywał wylogowanie i zmianę osoby, więc na wspólnym komputerze gabinetu dane zostawały w przeglądarce.
  Teraz czyści go `clearUserBrowserState`, wołane z `useAppSignOut` i z `ApolloWrapper` przy zmianie `userId`.
- P2 (sprzed PR, naprawione tym samym warunkiem): `fiziyo:seen-duplicate-submissions:` trzymał id zgłoszeń ćwiczeń
  organizacji. Mniej wrażliwe (same id), ta sama klasa.
- Informational: wyścig zapisu po wylogowaniu. Zamontowany dzwonek może zapisać historię między
  `clearUserBrowserState` w `useAppSignOut` a przekierowaniem, jeśli w tym oknie przyjdzie odpytanie. Zmiana
  `userId` w Clerku woła `clearUserBrowserState` drugi raz (`src/lib/apollo/provider.tsx`), a dzwonek ma
  `key={[clerkId, orgId]}`, więc nowa osoba montuje pusty stan.
- Informational: izolacja między organizacjami bez zmian. Klucz `[clerkId, orgId]`, wpis pacjenta pokazuje się tylko
  dla id z listy pacjentów bieżącej organizacji, `href` z localStorage przechodzi filtr ścieżek portalu.

Must-check list: pacjent na ścieżkach admina bez zmian; token w cache bez zmian; `organizationId` bez zmian;
logi bez nowych danych.

## Next steps — go deeper

- Reguła „nowy klucz localStorage z danymi gabinetu dopisz do `userBrowserState.ts`” złamana drugi raz (builder w
  audycie z 2026-11-20, teraz dzwonek). Zamknąć ją testem, który wylicza zapisy `localStorage.setItem` w `src/` i
  wymaga dla każdego klucza albo czyszczenia w `clearUserBrowserState`, albo wpisu na liście kluczy bez danych.

## Similar hotspots

- Klucze per użytkownik bez danych gabinetu (zostają świadomie): `telemetryConsentStorageKey`, `useChatFirstRun`,
  `CHAT_MODE_STORAGE_KEY`, `useSidebarState`, `fiziyo-accessibility`, `EXAMPLE_SETS_IMPORTED_KEY`.
- Klucze czatu i pomysłów AI czyści `clearStoredConversations` (`src/features/ai-view/utils/conversationStore.ts`).
