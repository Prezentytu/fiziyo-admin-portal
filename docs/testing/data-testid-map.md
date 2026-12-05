# FiziYo Admin - Mapa data-testid dla testów automatycznych

## Konwencja nazewnictwa

**Format:** `[modul]-[komponent]-[element]-[akcja?]`

**Prefiksy modułów:**

- `auth-` - Autentykacja (login, rejestracja, weryfikacja)
- `nav-` - Nawigacja (sidebar, header, menu)
- `dashboard-` - Panel główny
- `exercise-` - Moduł ćwiczeń
- `set-` - Zestawy ćwiczeń
- `patient-` - Pacjenci
- `assign-` - Przypisywanie zestawów
- `ai-` - Funkcje AI
- `org-` - Organizacja
- `billing-` - Rozliczenia Pay-as-you-go
- `finance-` / `finances-` - Dashboard finansów i konfiguracja wypłat
- `settings-` - Ustawienia
- `verification-` - Weryfikacja ćwiczeń (ContentManager)
- `common-` - Wspólne komponenty

**Sufiksy:**

- `-btn` - Przyciski
- `-input` - Pola tekstowe
- `-select` - Selecty/dropdowny
- `-link` - Linki
- `-card` - Karty
- `-item` - Elementy list

---

## Przykłady użycia w Playwright

### Podstawowe operacje

```typescript
// Logowanie
await page.getByTestId('auth-login-btn').click();

// Wyszukiwanie
await page.getByTestId('exercise-search-input').fill('przysiady');

// Kliknięcie karty
await page.getByTestId('exercise-card-abc123').click();

// Menu kontekstowe
await page.getByTestId('exercise-card-abc123-menu-trigger').click();
await page.getByTestId('exercise-card-abc123-edit-btn').click();
```

### Nawigacja

```typescript
// Przejście do sekcji
await page.getByTestId('nav-link-exercises').click();

// Breadcrumbs
await page.getByTestId('nav-breadcrumb-home').click();
```

### Formularze

```typescript
// Wypełnianie formularza
await page.getByTestId('exercise-form-name-input').fill('Nowe ćwiczenie');
await page.getByTestId('exercise-form-type-select').click();
await page.getByTestId('exercise-form-type-option-reps').click();
await page.getByTestId('exercise-form-submit-btn').click();

// Potwierdzenie usunięcia
await page.getByTestId('common-confirm-dialog-confirm-btn').click();
```

### Helper dla testów (opcjonalny)

```typescript
// tests/helpers/testid.ts
export const byTestId = (testId: string) => `[data-testid="${testId}"]`;

// Użycie z page.locator (alternatywa dla getByTestId)
await page.locator(byTestId('auth-login-btn')).click();
```

### Asercje

```typescript
// Sprawdzenie widoczności
await expect(page.getByTestId('dashboard-greeting')).toBeVisible();

// Sprawdzenie tekstu
await expect(page.getByTestId('patient-card-abc123')).toContainText('Jan Kowalski');

// Sprawdzenie liczby elementów
await expect(page.getByTestId(/^exercise-card-/)).toHaveCount(5);
```

---

## Mapa data-testid według modułów

### 1. Autentykacja (auth-)

| data-testid                            | Element                          | Plik                |
| -------------------------------------- | -------------------------------- | ------------------- |
| `auth-login-btn`                       | Przycisk logowania               | `login/page.tsx`    |
| `auth-register-link-btn`               | Link do rejestracji              | `login/page.tsx`    |
| `auth-register-email-input`            | Email w rejestracji              | `register/page.tsx` |
| `auth-register-password-input`         | Hasło                            | `register/page.tsx` |
| `auth-register-password-confirm-input` | Potwierdzenie hasła              | `register/page.tsx` |
| `auth-register-firstname-input`        | Imię                             | `register/page.tsx` |
| `auth-register-lastname-input`         | Nazwisko                         | `register/page.tsx` |
| `auth-register-phone-input`            | Telefon                          | `register/page.tsx` |
| `auth-register-company-input`          | Nazwa firmy                      | `register/page.tsx` |
| `auth-register-company-edit-btn`       | Edytuj nazwę firmy               | `register/page.tsx` |
| `auth-register-step-indicator`         | Wskaźnik kroków                  | `register/page.tsx` |
| `auth-register-next-btn`               | Przycisk Dalej                   | `register/page.tsx` |
| `auth-register-submit-btn`             | Przycisk Załóż konto             | `register/page.tsx` |
| `auth-register-back-btn`               | Przycisk Wstecz                  | `register/page.tsx` |
| `auth-register-login-link`             | Link do logowania                | `register/page.tsx` |
| `auth-register-error`                  | Komunikat błędu                  | `register/page.tsx` |
| `auth-register-error-fix`              | Zmień hasło / Zmień adres e-mail | `register/page.tsx` |
| `auth-register-email-banner-2`         | Konto dla: adres (krok 2)        | `register/page.tsx` |
| `auth-register-email-banner-2-change`  | zmień (krok 2)                   | `register/page.tsx` |
| `auth-register-email-banner-3`         | Konto dla: adres (krok 3)        | `register/page.tsx` |
| `auth-register-email-banner-3-change`  | zmień (krok 3)                   | `register/page.tsx` |
| `auth-verify-code-input`               | Kod weryfikacyjny                | `verify/page.tsx`   |
| `auth-verify-submit-btn`               | Potwierdź kod                    | `verify/page.tsx`   |
| `auth-verify-resend-btn`               | Wyślij ponownie                  | `verify/page.tsx`   |
| `auth-verify-code-help`                | Podpowiedź: kod nie dochodzi     | `verify/page.tsx`   |
| `auth-verify-code-help-mail`           | Mailto kontakt@fiziyo.pl         | `verify/page.tsx`   |
| `auth-verify-email`                    | Adres, na który poszedł kod      | `verify/page.tsx`   |
| `auth-verify-change-email-btn`         | Zmień adres                      | `verify/page.tsx`   |
| `auth-verify-email-form`               | Poprawka adresu                  | `verify/page.tsx`   |
| `auth-verify-email-input`              | Poprawny adres email             | `verify/page.tsx`   |
| `auth-verify-email-error`              | Błąd poprawki adresu             | `verify/page.tsx`   |
| `auth-verify-email-save-btn`           | Wyślij kod na ten adres          | `verify/page.tsx`   |
| `auth-verify-email-cancel-btn`         | Anuluj poprawkę                  | `verify/page.tsx`   |
| `auth-verify-email-changed`            | Kod na nowy adres                | `verify/page.tsx`   |

### 2. Nawigacja (nav-)

#### Desktop Sidebar

| data-testid              | Element                         | Plik          |
| ------------------------ | ------------------------------- | ------------- |
| `nav-sidebar`            | Główny sidebar                  | `Sidebar.tsx` |
| `nav-logo-link`          | Link logo                       | `Sidebar.tsx` |
| `nav-collapse-btn`       | Zwiń sidebar                    | `Sidebar.tsx` |
| `nav-expand-btn`         | Rozwiń sidebar                  | `Sidebar.tsx` |
| `nav-sidebar-expand-btn` | Rozwiń zwinięte menu z nagłówka | `Header.tsx`  |

#### Linki nawigacyjne (sidebar: tylko codzienna praca)

Konfiguracja menu desktop i mobile jest jedna: `src/components/layout/navigationConfig.ts`.

| data-testid              | Element                                                            | Plik          |
| ------------------------ | ------------------------------------------------------------------ | ------------- |
| `nav-link-dashboard`     | Link: Panel                                                        | `Sidebar.tsx` |
| `nav-link-patients`      | Link: Pacjenci                                                     | `Sidebar.tsx` |
| `nav-link-exercise-sets` | Link: Zestawy                                                      | `Sidebar.tsx` |
| `nav-link-exercises`     | Link: Ćwiczenia                                                    | `Sidebar.tsx` |
| `nav-link-verification`  | Link: Weryfikacja (pierwsza kolejka wg roli, licznik oczekujących) | `Sidebar.tsx` |
| `nav-link-import`        | Link: Import dokumentów (AI)                                       | `Sidebar.tsx` |

#### Menu konta (dół sidebara)

Strony organizacji (tylko owner/admin) są w menu konta, nie w sidebarze. Menu renderuje się w portalu, poza `<aside>`; najpierw kliknij `nav-user-footer-trigger`.

| data-testid                | Element                           | Plik                    |
| -------------------------- | --------------------------------- | ----------------------- |
| `nav-user-footer-trigger`  | Trigger menu konta (dół sidebara) | `UserProfileFooter.tsx` |
| `nav-link-organization`    | Zespół (owner/admin)              | `UserProfileFooter.tsx` |
| `nav-link-finances`        | Finanse (owner/admin)             | `UserProfileFooter.tsx` |
| `nav-user-footer-settings` | Ustawienia (/settings)            | `UserProfileFooter.tsx` |
| `nav-user-footer-org-{id}` | Przełącz do organizacji           | `UserProfileFooter.tsx` |
| `nav-user-footer-help`     | Pomoc / Support                   | `UserProfileFooter.tsx` |
| `nav-user-footer-logout`   | Wyloguj się                       | `UserProfileFooter.tsx` |

#### Header (kontekst "tu i teraz")

| data-testid                             | Element                                                | Plik                    |
| --------------------------------------- | ------------------------------------------------------ | ----------------------- |
| `nav-header`                            | Główny header                                          | `Header.tsx`            |
| `nav-mobile-menu-btn`                   | Menu mobilne                                           | `Header.tsx`            |
| `nav-breadcrumbs`                       | Breadcrumbs                                            | `Header.tsx`            |
| `nav-breadcrumb-home`                   | Home link                                              | `Header.tsx`            |
| `nav-breadcrumb-item-{n}`               | Element breadcrumb                                     | `Header.tsx`            |
| `nav-notifications-btn`                 | Przycisk powiadomień (dzwoneczek)                      | `NotificationsBell.tsx` |
| `nav-notifications-count`               | Licznik zgłoszeń pacjentów i decyzji FiziYo            | `NotificationsBell.tsx` |
| `nav-notifications-panel`               | Powiadomienia: zespół, wersje, wizyty, zgłoszenia      | `NotificationsBell.tsx` |
| `nav-notifications-empty`               | Brak zgłoszeń                                          | `NotificationsBell.tsx` |
| `nav-notifications-unavailable`         | Zgłoszenia się wczytują albo nie dało się wczytać      | `NotificationsBell.tsx` |
| `nav-notifications-item-{patientId}`    | Pacjent ze zgłoszeniem (`-link`, `-reviewed-btn`)      | `NotificationsBell.tsx` |
| `nav-notifications-duplicate-{id}-link` | Decyzja o duplikacie i link do ćwiczenia w organizacji | `NotificationsBell.tsx` |
| `nav-notifications-history`             | Sekcja „Wcześniej”: przeczytane, na szaro              | `NotificationsBell.tsx` |
| `nav-notifications-history-item`        | Jedna linijka przeczytanego powiadomienia z linkiem    | `NotificationsBell.tsx` |

> **Uwaga:** UserMenu został usunięty z Headera. Wszystkie funkcje profilu są teraz w `UserProfileFooter` (lewy dolny róg sidebara) - wzorzec Linear/Slack.

#### Organization Switcher

| data-testid                  | Element                 | Plik                       |
| ---------------------------- | ----------------------- | -------------------------- |
| `nav-org-switcher-trigger`   | Przełącznik organizacji | `OrganizationSwitcher.tsx` |
| `nav-org-switcher-item-{id}` | Organizacja             | `OrganizationSwitcher.tsx` |
| `nav-org-switcher-create`    | Utwórz organizację      | `OrganizationSwitcher.tsx` |

#### Mobile Sidebar

| data-testid                     | Element                          | Plik                |
| ------------------------------- | -------------------------------- | ------------------- |
| `nav-mobile-sidebar`            | Sidebar mobilny                  | `MobileSidebar.tsx` |
| `nav-mobile-link-dashboard`     | Link: Panel (mobile)             | `MobileSidebar.tsx` |
| `nav-mobile-link-patients`      | Link: Pacjenci (mobile)          | `MobileSidebar.tsx` |
| `nav-mobile-link-exercise-sets` | Link: Zestawy (mobile)           | `MobileSidebar.tsx` |
| `nav-mobile-link-exercises`     | Link: Ćwiczenia (mobile)         | `MobileSidebar.tsx` |
| `nav-mobile-link-verification`  | Link: Weryfikacja (mobile)       | `MobileSidebar.tsx` |
| `nav-mobile-link-import`        | Link: Import dokumentów (mobile) | `MobileSidebar.tsx` |
| `nav-mobile-user-profile`       | Ustawienia (mobile, stopka)      | `MobileSidebar.tsx` |
| `nav-mobile-link-organization`  | Zespół (mobile, stopka, admin)   | `MobileSidebar.tsx` |
| `nav-mobile-link-billing`       | Finanse (mobile, stopka, admin)  | `MobileSidebar.tsx` |
| `nav-mobile-switch-org`         | Przełącz organizację (mobile)    | `MobileSidebar.tsx` |
| `nav-mobile-help`               | Pomoc / Support (mobile)         | `MobileSidebar.tsx` |
| `nav-mobile-logout-btn`         | Wyloguj (mobile)                 | `MobileSidebar.tsx` |

### 3. Dashboard (dashboard-)

| data-testid                       | Element                                        | Plik       |
| --------------------------------- | ---------------------------------------------- | ---------- |
| `dashboard-greeting`              | Powitanie                                      | `page.tsx` |
| `dashboard-hero-assign-set-btn`   | Personalizuj i przypisz (główna akcja)         | `page.tsx` |
| `dashboard-create-set-btn`        | Utwórz zestaw                                  | `page.tsx` |
| `dashboard-add-patient-btn`       | Dodaj pacjenta                                 | `page.tsx` |
| `dashboard-activity-section`      | Sekcja "Pacjenci do sprawdzenia"               | `page.tsx` |
| `dashboard-patients-view-all`     | Link: Wszyscy pacjenci                         | `page.tsx` |
| `dashboard-patient-item-{id}`     | Element listy pacjentów z aktywnością          | `page.tsx` |
| `dashboard-sets-section`          | Sekcja "Szybkie przypisanie"                   | `page.tsx` |
| `dashboard-sets-view-all`         | Link: Wszystkie zestawy                        | `page.tsx` |
| `dashboard-set-item-{id}`         | Element listy zestawów                         | `page.tsx` |
| `dashboard-quick-assign-{id}`     | Przycisk szybkiej personalizacji i przypisania | `page.tsx` |
| `dashboard-premium-view-all`      | Link: Wszyscy bez dostępu (kolejka Premium)    | `page.tsx` |
| `dashboard-premium-item-{id}`     | Pacjent bez aktywnego Premium                  | `page.tsx` |
| `dashboard-premium-activate-{id}` | Aktywuj Premium z kolejki                      | `page.tsx` |

### 4. Ćwiczenia (exercise-)

| data-testid                                 | Element                               | Plik                             |
| ------------------------------------------- | ------------------------------------- | -------------------------------- |
| `exercise-page-title`                       | Tytuł strony                          | `exercises/page.tsx`             |
| `exercise-search-input`                     | Wyszukiwarka                          | `exercises/page.tsx`             |
| `exercise-search-clear-btn`                 | Wyczyść wyszukiwanie                  | `exercises/page.tsx`             |
| `exercise-region-filter`                    | Chipy regionu ciała                   | `exercises/page.tsx`             |
| `exercise-region-all`                       | Wszystkie regiony                     | `exercises/page.tsx`             |
| `exercise-region-{slug}`                    | Region (`exerciseBodyRegions.ts`)     | `exercises/page.tsx`             |
| `exercise-view-grid-btn`                    | Widok siatki                          | `exercises/page.tsx`             |
| `exercise-view-list-btn`                    | Widok listy                           | `exercises/page.tsx`             |
| `exercise-create-btn`                       | Dodaj ćwiczenie                       | `exercises/page.tsx`             |
| `exercise-pagination-summary`               | Wyświetlono X z Y                     | `ListPagination.tsx`             |
| `exercise-page-size-select`                 | Liczba na stronie                     | `ListPagination.tsx`             |
| `exercise-pagination-prev`                  | Poprzednia strona                     | `ListPagination.tsx`             |
| `exercise-pagination-indicator`             | Strona X z Y                          | `ListPagination.tsx`             |
| `exercise-pagination-next`                  | Następna strona                       | `ListPagination.tsx`             |
| `exercise-card-{id}`                        | Karta ćwiczenia                       | `ExerciseCard.tsx`               |
| `exercise-card-{id}-menu-trigger`           | Menu kontekstowe                      | `ExerciseCard.tsx`               |
| `exercise-card-{id}-view-btn`               | Podgląd                               | `ExerciseCard.tsx`               |
| `exercise-card-{id}-edit-btn`               | Edytuj                                | `ExerciseCard.tsx`               |
| `exercise-card-{id}-add-to-set-btn`         | Dodaj do zestawu                      | `ExerciseCard.tsx`               |
| `exercise-card-{id}-delete-btn`             | Usuń                                  | `ExerciseCard.tsx`               |
| `exercise-global-withdrawal-notice`         | Powód wycofania zgłoszenia do FiziYo  | `exercises/[id]/page.tsx`        |
| `exercise-dialog-save-btn`                  | Zapisz w dialogu edycji               | `ExerciseDialog.tsx`             |
| `exercise-dialog-cancel-btn`                | Anuluj w dialogu edycji               | `ExerciseDialog.tsx`             |
| `exercise-editor-name-input`                | Nazwa w ExerciseEditor                | `ExerciseEditor.tsx`             |
| `exercise-param-{field}-input`              | Pole parametru (sets, reps, …)        | `ExerciseParametersEditor.tsx`   |
| `exercise-param-side-select`                | Strona ciała                          | `ExerciseParametersEditor.tsx`   |
| `exercise-param-difficulty-select`          | Poziom trudności                      | `ExerciseParametersEditor.tsx`   |
| `exercise-param-computed-time`              | Czas wyliczany (blok)                 | `ExerciseComputedTime.tsx`       |
| `exercise-param-total-time`                 | Czas ćwiczenia (wartość główna)       | `ExerciseComputedTime.tsx`       |
| `exercise-param-series-time`                | Jedna seria (wartość pomocnicza)      | `ExerciseComputedTime.tsx`       |
| `exercise-preview-instruction`              | Instrukcja dla pacjenta w podglądzie  | `ExercisePreviewDialog.tsx`      |
| `exercise-preview-instruction-override`     | Opis pacjenta zmieniony w planie      | `ExercisePreviewDialog.tsx`      |
| `exercise-param-advanced-toggle`            | Zaawansowane (create variant)         | `ExerciseParametersEditor.tsx`   |
| `patient-exercise-override-load-kg-input`   | Obciążenie kg (override)              | `EditExerciseOverrideDialog.tsx` |
| `patient-exercise-override-tempo-input`     | Tempo (override)                      | `EditExerciseOverrideDialog.tsx` |
| `patient-exercise-override-prep-time-input` | Czas przygotowania (override)         | `EditExerciseOverrideDialog.tsx` |
| `patient-exercise-override-rom-input`       | ROM (override)                        | `EditExerciseOverrideDialog.tsx` |
| `exercise-create-ai-image-btn`              | Wygeneruj obraz AI (widoczny od razu) | `CreateExerciseWizard.tsx`       |
| `exercise-create-ai-image-generate-btn`     | Kafelek Generuj AI w siatce mediów    | `CreateExerciseWizard.tsx`       |
| `exercise-create-ai-style-group`            | Wybór stylu obrazu AI                 | `CreateExerciseWizard.tsx`       |
| `exercise-create-ai-image-skeleton`         | Skeleton podczas generowania AI       | `CreateExerciseWizard.tsx`       |
| `exercise-form-media-ai-generate-btn`       | Generuj AI w dialogu edycji           | `ExerciseDialog.tsx`             |
| `exercise-form-media-ai-style-group`        | Wybór stylu w dialogu edycji          | `ExerciseDialog.tsx`             |
| `exercise-form-media-ai-skeleton`           | Skeleton podczas generowania AI       | `ExerciseDialog.tsx`             |
| `exercise-submit-to-org-dialog`             | Dialog: zgłoszenie do weryfikacji org | `SubmitToOrganizationDialog.tsx` |

#### Detal ćwiczenia — strona szczegółów (`exercises/[id]/page.tsx`)

| data-testid                                                                        | Element                                                  | Plik                             |
| ---------------------------------------------------------------------------------- | -------------------------------------------------------- | -------------------------------- |
| `exercise-detail-back-btn`                                                         | Powrót do listy ćwiczeń                                  | `exercises/[id]/page.tsx`        |
| `exercise-detail-menu-trigger`                                                     | Przycisk "Opcje" (menu kontekstowe)                      | `exercises/[id]/page.tsx`        |
| `exercise-detail-duplicate-btn`                                                    | Duplikuj ćwiczenie                                       | `exercises/[id]/page.tsx`        |
| `exercise-detail-submit-global-btn`                                                | Zgłoś do bazy FiziYo                                     | `exercises/[id]/page.tsx`        |
| `exercise-detail-submit-org-btn`                                                   | Zgłoś do weryfikacji organizacyjnej                      | `exercises/[id]/page.tsx`        |
| `exercise-detail-resubmit-btn`                                                     | Zgłoś ponownie do weryfikacji                            | `exercises/[id]/page.tsx`        |
| `exercise-detail-report-hero-btn`                                                  | Zgłoś do poprawki (hero; tylko ćwiczenie FiziYo)         | `exercises/[id]/page.tsx`        |
| `exercise-detail-delete-btn`                                                       | Usuń ćwiczenie                                           | `exercises/[id]/page.tsx`        |
| `exercise-detail-name`                                                             | Tytuł ćwiczenia (h1)                                     | `exercises/[id]/page.tsx`        |
| `exercise-detail-add-to-set-btn`                                                   | Hero: Dodaj do zestawu                                   | `exercises/[id]/page.tsx`        |
| `exercise-detail-edit-btn`                                                         | Hero: Edytuj ćwiczenie / Zapisz (toggler trybu edycji)   | `exercises/[id]/page.tsx`        |
| `exercise-detail-media-player`                                                     | Galeria mediów                                           | `exercises/[id]/page.tsx`        |
| `exercise-detail-media-edit-section`                                               | Sekcja zarządzania zdjęciami                             | `exercises/[id]/page.tsx`        |
| `exercise-detail-upload-image-btn`                                                 | Dodaj zdjęcie                                            | `exercises/[id]/page.tsx`        |
| `exercise-detail-ai-image-btn`                                                     | Generuj zdjęcie AI                                       | `exercises/[id]/page.tsx`        |
| `exercise-detail-ai-style-group`                                                   | Wybór stylu obrazu AI (grupa)                            | `exercises/[id]/page.tsx`        |
| `exercise-detail-ai-style-illustration`                                            | Styl: ilustracja                                         | `exercises/[id]/page.tsx`        |
| `exercise-detail-ai-style-diagram`                                                 | Styl: diagram                                            | `exercises/[id]/page.tsx`        |
| `exercise-detail-ai-style-photo`                                                   | Styl: zdjęcie                                            | `exercises/[id]/page.tsx`        |
| `exercise-detail-ai-image-skeleton`                                                | Skeleton podczas generowania AI                          | `exercises/[id]/page.tsx`        |
| `exercise-detail-image-file-input`                                                 | Hidden file input do uploadu                             | `exercises/[id]/page.tsx`        |
| `exercise-detail-delete-image-btn`                                                 | Usuń zdjęcie (hover overlay)                             | `exercises/[id]/page.tsx`        |
| `exercise-detail-name-input`                                                       | Edycja nazwy ćwiczenia (tryb edycji)                     | `exercises/[id]/page.tsx`        |
| `exercise-detail-patient-description-input`                                        | Edycja opisu dla pacjenta                                | `exercises/[id]/page.tsx`        |
| `exercise-detail-clinical-description-input`                                       | Edycja opisu klinicznego                                 | `exercises/[id]/page.tsx`        |
| `exercise-detail-notes-input`                                                      | Edycja wskazówki fizjoterapeuty (`notes`)                | `exercises/[id]/page.tsx`        |
| `exercise-detail-stop-if-text`                                                     | „Przerwij, gdy…” z liniami jak w aplikacji pacjenta      | `ExerciseDetailSections.tsx`     |
| `exercise-detail-breathing-text`                                                   | Oddech (rekord 3.3, tryb odczytu)                        | `ExerciseDetailSections.tsx`     |
| `exercise-detail-easier-text`                                                      | „Łatwiej” (rekord 3.3, tryb odczytu)                     | `ExerciseDetailSections.tsx`     |
| `exercise-detail-harder-text`                                                      | „Trudniej” (rekord 3.3, tryb odczytu)                    | `ExerciseDetailSections.tsx`     |
| `exercise-detail-safety-contraindications`                                         | Przeciwwskazania w bloku Bezpieczeństwo (rekord 3.3)     | `ExerciseDetailSections.tsx`     |
| `exercise-detail-pain-rule-text`                                                   | Reguła bólu, kod ze słownika (rekord 3.3)                | `ExerciseDetailSections.tsx`     |
| `exercise-detail-safety-precautions`                                               | Ostrożności dla grup szczególnych (rekord 3.3)           | `ExerciseDetailSections.tsx`     |
| `exercise-detail-therapist-note`                                                   | Uwagi kliniczne `therapist.note` (rekord 3.3)            | `ExerciseDetailSections.tsx`     |
| `exercise-detail-checkpoints`                                                      | Punkty kontrolne dla fizjoterapeuty (lista)              | `ExerciseDetailSections.tsx`     |
| `exercise-detail-indications`                                                      | Wskazania (tekst; w 3.3 kody ze słownika)                | `ExerciseDetailSections.tsx`     |
| `exercise-detail-equipment-items`                                                  | Sprzęt z `equipment_items` (rekord 3.3)                  | `ExerciseDetailSections.tsx`     |
| `exercise-detail-equipment-item-{index}`                                           | Pozycja sprzętu: nazwa, liczba, wymagany, zamienniki     | `ExerciseDetailSections.tsx`     |
| `exercise-detail-content-gaps`                                                     | Braki treści według reguł publikacji                     | `exercises/[id]/page.tsx`        |
| `exercise-detail-open-verification-btn`                                            | „Popraw w weryfikacji” (ćwiczenie globalne, weryfikator) | `exercises/[id]/page.tsx`        |
| `exercise-detail-demo-release-btn`                                                 | „Przenieś do zwykłej bazy” (rekord demo, weryfikator)    | `DemoReleaseButton.tsx`          |
| `exercise-editor-saved-load-note`                                                  | Zapisane obciążenie spoza kilogramów                     | `ExerciseEditor.tsx`             |
| `exercise-editor-advanced-json-error`                                              | Błąd panelu JSON (np. brak `schemaVersion`)              | `ExerciseEditor.tsx`             |
| `exercise-detail-easier-input`                                                     | 3.3: jak wykonać łatwiej (`patient.easier`)              | `ExerciseDetailSections.tsx`     |
| `exercise-detail-harder-input`                                                     | 3.3: jak wykonać trudniej (`patient.harder`)             | `ExerciseDetailSections.tsx`     |
| `exercise-detail-breathing-input`                                                  | 3.3: oddech (`breathing.text`)                           | `ExerciseDetailSections.tsx`     |
| `exercise-detail-contraindications-add-btn`                                        | 3.3: dodaj przeciwwskazanie                              | `ExerciseV33Editors.tsx`         |
| `exercise-detail-contraindications-item-{i}`                                       | 3.3: tekst przeciwwskazania                              | `ExerciseV33Editors.tsx`         |
| `exercise-detail-contraindications-remove-{i}`                                     | 3.3: usuń przeciwwskazanie                               | `ExerciseV33Editors.tsx`         |
| `exercise-detail-precautions-add-btn`                                              | 3.3: dodaj ostrożność dla grupy szczególnej              | `ExerciseV33Editors.tsx`         |
| `exercise-detail-precautions-item-{i}`                                             | 3.3: zdanie ostrożności (`safety.precautions[].text`)    | `ExerciseV33Editors.tsx`         |
| `exercise-detail-precautions-remove-{i}`                                           | 3.3: usuń ostrożność                                     | `ExerciseV33Editors.tsx`         |
| `exercise-save-conflict-notice`                                                    | 3.3: komunikat, że ktoś zmienił ćwiczenie przed zapisem  | `ExerciseSaveConflictNotice.tsx` |
| `exercise-save-conflict-load-btn`                                                  | 3.3: wczytaj aktualną wersję, zostaw własne zmiany       | `ExerciseSaveConflictNotice.tsx` |
| `exercise-save-conflict-collision-{path}`                                          | 3.3: kolizja; para list ma jedną pod ścieżką pierwszej   | `ExerciseSaveConflictNotice.tsx` |
| `exercise-save-conflict-keep-mine-{path}-btn`                                      | 3.3: w polu kolizji zostaw wersję z ekranu               | `ExerciseSaveConflictNotice.tsx` |
| `exercise-save-conflict-keep-theirs-{path}-btn`                                    | 3.3: w polu kolizji zostaw wersję zapisaną, odrzuć swoją | `ExerciseSaveConflictNotice.tsx` |
| `exercise-detail-checkpoints-add-btn`                                              | 3.3: dodaj punkt kontrolny                               | `ExerciseV33Editors.tsx`         |
| `exercise-detail-checkpoints-item-{i}`                                             | 3.3: tekst punktu kontrolnego                            | `ExerciseV33Editors.tsx`         |
| `exercise-detail-checkpoints-remove-{i}`                                           | 3.3: usuń punkt kontrolny                                | `ExerciseV33Editors.tsx`         |
| `exercise-detail-therapist-note-input`                                             | 3.3: uwagi kliniczne (`therapist.note`, 600 znaków)      | `ExerciseV33Editors.tsx`         |
| `exercise-detail-therapist-note-counter`                                           | 3.3: licznik znaków uwag klinicznych                     | `ExerciseV33Editors.tsx`         |
| `exercise-detail-equipment-items-add-btn`                                          | 3.3: dodaj sprzęt (`equipment_items`)                    | `ExerciseV33Editors.tsx`         |
| `exercise-detail-equipment-items-row-{i}`                                          | 3.3: wiersz sprzętu                                      | `ExerciseV33Editors.tsx`         |
| `exercise-detail-equipment-items-label-{i}`                                        | 3.3: nazwa sprzętu                                       | `ExerciseV33Editors.tsx`         |
| `exercise-detail-equipment-items-qty-{i}`                                          | 3.3: liczba sztuk                                        | `ExerciseV33Editors.tsx`         |
| `exercise-detail-equipment-items-required-{i}`                                     | 3.3: przełącznik „niezbędny”                             | `ExerciseV33Editors.tsx`         |
| `exercise-detail-equipment-items-remove-{i}`                                       | 3.3: usuń sprzęt                                         | `ExerciseV33Editors.tsx`         |
| `exercise-detail-equipment-subs-{i}-add-btn`                                       | 3.3: dodaj zamiennik sprzętu                             | `ExerciseV33Editors.tsx`         |
| `exercise-detail-equipment-subs-{i}-item-{j}`                                      | 3.3: tekst zamiennika                                    | `ExerciseV33Editors.tsx`         |
| `exercise-detail-equipment-subs-{i}-remove-{j}`                                    | 3.3: usuń zamiennik                                      | `ExerciseV33Editors.tsx`         |
| `exercise-detail-parameters-primary-group`                                         | Wyróżniona sekcja "Podstawowe parametry"                 | `ExerciseParametersPanel.tsx`    |
| `exercise-param-summary-stat`                                                      | Wyróżniony podsumowujący stat (czas trwania)             | `ExerciseParametersPanel.tsx`    |
| `exercise-param-summary-stat-info`                                                 | Info tooltip przy podsumowującym stat                    | `ExerciseParametersPanel.tsx`    |
| `exercise-param-{key}-input`                                                       | Edycja parametru (liczba/tekst)                          | `ExerciseParametersPanel.tsx`    |
| `exercise-param-{key}-select`                                                      | Edycja parametru (select: strona/trudność)               | `ExerciseParametersPanel.tsx`    |
| `exercise-audio-cues`                                                              | Sekcja "Wskazówki"                                       | `ExerciseAudioCues.tsx`          |
| `exercise-audio-cue-main`                                                          | Kontener komendy TTS (widok/edycja)                      | `ExerciseAudioCues.tsx`          |
| `exercise-audio-cue-input`                                                         | Edycja komendy TTS (tryb edycji)                         | `ExerciseAudioCues.tsx`          |
| `exercise-audio-cues-list`                                                         | Lista wskazówek AI (coaching cues, widok)                | `ExerciseAudioCues.tsx`          |
| `exercise-audio-cues-editor-add-btn`                                               | Dodaj wskazówkę AI (tryb edycji)                         | `ExerciseAudioCues.tsx`          |
| `exercise-audio-cues-editor-item-{i}`                                              | Edycja treści wskazówki AI (tryb edycji)                 | `ExerciseAudioCues.tsx`          |
| `exercise-audio-cues-editor-remove-{i}`                                            | Usuń wskazówkę AI (tryb edycji)                          | `ExerciseAudioCues.tsx`          |
| `exercise-audio-cues-editor-length-{i}`                                            | Długość wskazówki względem playera (`data-status`)       | `ExerciseAudioCues.tsx`          |
| `exercise-execution-steps`                                                         | Sekcja "Wykonanie krok po kroku"                         | `ExerciseExecutionSteps.tsx`     |
| `exercise-execution-steps-list`                                                    | Lista kroków (widok)                                     | `ExerciseExecutionSteps.tsx`     |
| `exercise-execution-step-{n}`                                                      | Pojedynczy krok (widok)                                  | `ExerciseExecutionSteps.tsx`     |
| `exercise-execution-step-{n}-image`                                                | Zdjęcie przypięte do kroku (widok)                       | `ExerciseExecutionSteps.tsx`     |
| `exercise-execution-steps-editor-add-btn`                                          | Dodaj krok (tryb edycji)                                 | `ExerciseExecutionSteps.tsx`     |
| `exercise-execution-steps-editor-item-{i}`                                         | Edycja treści kroku (tryb edycji)                        | `ExerciseExecutionSteps.tsx`     |
| `exercise-execution-steps-editor-remove-{i}`                                       | Usuń krok (tryb edycji)                                  | `ExerciseExecutionSteps.tsx`     |
| `exercise-execution-steps-editor-length-{i}`                                       | Długość kroku, limit 200 (`data-status`)                 | `ExerciseExecutionSteps.tsx`     |
| `exercise-audio-cues-from-step-trigger` / `exercise-audio-cues-from-step-step-{n}` | Menu „Dodaj z kroku” w edycji wskazówek                  | `CueFromStepMenu.tsx`            |

### 5. Zestawy ćwiczeń (set-)

| data-testid                                   | Element                                   | Plik                            |
| --------------------------------------------- | ----------------------------------------- | ------------------------------- |
| `set-page-title`                              | Tytuł strony                              | `exercise-sets/page.tsx`        |
| `set-search-input`                            | Wyszukiwarka                              | `exercise-sets/page.tsx`        |
| `set-tag-filter-btn`                          | Dropdown filtra tagów                     | `exercise-sets/page.tsx`        |
| `set-filter-all-templates-btn`                | Filtr: Wszystkie szablony                 | `exercise-sets/page.tsx`        |
| `set-filter-fiziyo-templates-btn`             | Filtr: Szablony FiziYo                    | `exercise-sets/page.tsx`        |
| `set-filter-my-templates-btn`                 | Filtr: Moje szablony                      | `exercise-sets/page.tsx`        |
| `set-filter-patient-plans-btn`                | Filtr: Zestawy spersonalizowane           | `exercise-sets/page.tsx`        |
| `set-create-btn`                              | Utwórz zestaw                             | `exercise-sets/page.tsx`        |
| `set-create-wizard-btn`                       | Kreator zestawu                           | `exercise-sets/page.tsx`        |
| `set-card-{id}`                               | Karta zestawu                             | `SetCard.tsx`                   |
| `set-card-{id}-assign-btn`                    | Personalizuj i przypisz                   | `SetCard.tsx`                   |
| `set-card-{id}-copy-link-btn`                 | Kopiuj link publiczny                     | `SetCard.tsx`                   |
| `set-card-{id}-menu-trigger`                  | Menu kontekstowe (3 kropki)               | `SetCard.tsx`                   |
| `set-card-{id}-edit-btn`                      | Edytuj (w menu)                           | `SetCard.tsx`                   |
| `set-card-{id}-duplicate-btn`                 | Duplikuj (w menu)                         | `SetCard.tsx`                   |
| `set-card-{id}-delete-btn`                    | Usuń (w menu)                             | `SetCard.tsx`                   |
| `set-detail-back-btn`                         | Przycisk wstecz                           | `exercise-sets/[id]/page.tsx`   |
| `set-detail-name`                             | Nazwa zestawu                             | `exercise-sets/[id]/page.tsx`   |
| `set-detail-menu-trigger`                     | Menu akcji                                | `exercise-sets/[id]/page.tsx`   |
| `set-detail-edit-btn`                         | Edytuj zestaw                             | `exercise-sets/[id]/page.tsx`   |
| `set-detail-delete-btn`                       | Usuń zestaw                               | `exercise-sets/[id]/page.tsx`   |
| `set-detail-edit-set-btn`                     | Edytuj zestaw (sekcja ćwiczeń)            | `exercise-sets/[id]/page.tsx`   |
| `set-detail-assign-btn`                       | Personalizuj i przypisz                   | `exercise-sets/[id]/page.tsx`   |
| `set-detail-pdf-btn`                          | Generuj PDF                               | `exercise-sets/[id]/page.tsx`   |
| `set-detail-assignment-{id}-schedule-summary` | Skrót harmonogramu na karcie przypisania  | `exercise-sets/[id]/page.tsx`   |
| `set-exercise-item-{id}`                      | Ćwiczenie w zestawie                      | `exercise-sets/[id]/page.tsx`   |
| `set-exercise-item-{id}-edit-btn`             | Edytuj w zestawie                         | `exercise-sets/[id]/page.tsx`   |
| `set-exercise-item-{id}-remove-btn`           | Usuń z zestawu                            | `exercise-sets/[id]/page.tsx`   |
| `set-form`                                    | Formularz zestawu                         | `SetForm.tsx`                   |
| `set-form-name-input`                         | Nazwa zestawu                             | `SetForm.tsx`                   |
| `set-form-description-input`                  | Opis zestawu                              | `SetForm.tsx`                   |
| `set-form-submit-btn`                         | Zapisz                                    | `SetForm.tsx`                   |
| `set-form-cancel-btn`                         | Anuluj                                    | `SetForm.tsx`                   |
| `set-dialog`                                  | Dialog zestawu                            | `SetDialog.tsx`                 |
| `set-dialog-title`                            | Tytuł dialogu                             | `SetDialog.tsx`                 |
| `set-wizard`                                  | Kreator zestawu                           | `CreateSetWizard.tsx`           |
| `set-wizard-name-input`                       | Nazwa w kreatorze                         | `CreateSetWizard.tsx`           |
| `set-wizard-description-input`                | Opis zestawu                              | `CreateSetWizard.tsx`           |
| `set-wizard-search-input`                     | Wyszukaj ćwiczenia                        | `CreateSetWizard.tsx`           |
| `set-wizard-exercise-{id}`                    | Ćwiczenie do wyboru                       | `CreateSetWizard.tsx`           |
| `set-wizard-selected-{id}`                    | Wybrane ćwiczenie                         | `CreateSetWizard.tsx`           |
| `set-wizard-next-btn`                         | Dalej: Ćwiczenia                          | `CreateSetWizard.tsx`           |
| `set-wizard-back-btn`                         | Wstecz                                    | `CreateSetWizard.tsx`           |
| `set-wizard-create-empty-btn`                 | Utwórz pusty zestaw                       | `CreateSetWizard.tsx`           |
| `set-wizard-create-btn`                       | Utwórz zestaw (z ćwiczeniami)             | `CreateSetWizard.tsx`           |
| `set-create-wizard-create-exercise-btn`       | Utwórz nowe ćwiczenie (fraza z wyszukiw.) | `CreateSetWizard.tsx`           |
| `set-add-exercise-dialog`                     | Dialog dodawania                          | `AddExerciseToSetDialog.tsx`    |
| `set-add-exercise-search`                     | Wyszukaj ćwiczenia                        | `AddExerciseToSetDialog.tsx`    |
| `set-add-exercise-{id}`                       | Ćwiczenie do dodania                      | `AddExerciseToSetDialog.tsx`    |
| `set-add-exercise-submit-btn`                 | Dodaj wybrane                             | `AddExerciseToSetDialog.tsx`    |
| `set-add-exercise-create-exercise-btn`        | Utwórz nowe ćwiczenie                     | `AddExerciseToSetDialog.tsx`    |
| `set-edit-full-create-exercise-btn`           | Utwórz nowe ćwiczenie                     | `EditExerciseSetFullDialog.tsx` |
| `set-edit-exercise-dialog`                    | Dialog edycji                             | `EditExerciseInSetDialog.tsx`   |
| `set-edit-exercise-sets-input`                | Serie                                     | `EditExerciseInSetDialog.tsx`   |
| `set-edit-exercise-reps-input`                | Powtórzenia                               | `EditExerciseInSetDialog.tsx`   |
| `set-edit-exercise-duration-input`            | Czas trwania                              | `EditExerciseInSetDialog.tsx`   |
| `set-edit-exercise-submit-btn`                | Zapisz zmiany                             | `EditExerciseInSetDialog.tsx`   |
| `set-frequency-times-per-day`                 | Razy dziennie                             | `FrequencyPicker.tsx`           |
| `set-frequency-times-per-week`                | Razy tygodniowo                           | `FrequencyPicker.tsx`           |
| `set-frequency-day-{day}`                     | Dzień tygodnia                            | `FrequencyPicker.tsx`           |
| `set-pdf-dialog`                              | Dialog PDF                                | `GeneratePDFDialog.tsx`         |
| `set-pdf-download-btn`                        | Pobierz PDF                               | `GeneratePDFDialog.tsx`         |
| `set-pdf-cancel-btn`                          | Anuluj PDF                                | `GeneratePDFDialog.tsx`         |
| `set-pdf-view-full`                           | Tryb szczegółowy                          | `GeneratePDFDialog.tsx`         |
| `set-pdf-view-compact`                        | Tryb kompaktowy                           | `GeneratePDFDialog.tsx`         |
| `set-pdf-show-images`                         | Checkbox zdjęć                            | `GeneratePDFDialog.tsx`         |
| `set-pdf-show-frequency`                      | Checkbox harmonogramu                     | `GeneratePDFDialog.tsx`         |
| `set-pdf-show-qr`                             | Checkbox QR                               | `GeneratePDFDialog.tsx`         |
| `set-pdf-qr-payload`                          | Ukryty QR; `data-qr-url` = payload        | `GeneratePDFDialog.tsx`         |
| `set-pdf-qr-unavailable`                      | Hint gdy brak patient/org/therapist       | `GeneratePDFDialog.tsx`         |
| `set-pdf-notes`                               | Uwagi dla pacjenta                        | `GeneratePDFDialog.tsx`         |

### 6. Pacjenci (patient-)

| data-testid                                         | Element                                                   | Plik                             |
| --------------------------------------------------- | --------------------------------------------------------- | -------------------------------- |
| `patient-page-title`                                | Tytuł strony                                              | `patients/page.tsx`              |
| `patient-search-input`                              | Wyszukiwarka                                              | `patients/page.tsx`              |
| `patient-sort-select`                               | Sortowanie listy (najdłużej bez treningu / A–Z)           | `patients/page.tsx`              |
| `patient-compact-toggle-btn`                        | Widok zwarty listy                                        | `patients/page.tsx`              |
| `patient-search-clear-btn`                          | Wyczyść wyszukiwanie                                      | `patients/page.tsx`              |
| `patient-expandable-{id}-premium-btn`               | Aktywuj Premium w wierszu                                 | `PatientExpandableCard.tsx`      |
| `patient-expandable-{id}-connect-btn`               | Połącz z aplikacją (pacjent bez konta)                    | `PatientExpandableCard.tsx`      |
| `patient-filter-my-btn`                             | Filtr: Moi (Quick Stats)                                  | `patients/page.tsx`              |
| `patient-filter-all-btn`                            | Filtr: Wszyscy (Quick Stats)                              | `patients/page.tsx`              |
| `patient-filter-unassigned-btn`                     | Filtr: Nieprzypisani (Quick Stats)                        | `patients/page.tsx`              |
| `patient-create-btn`                                | Dodaj pacjenta                                            | `patients/page.tsx`              |
| `patient-card-{id}`                                 | Karta pacjenta                                            | `PatientCard.tsx`                |
| `patient-card-{id}-menu-trigger`                    | Menu kontekstowe                                          | `PatientCard.tsx`                |
| `patient-card-{id}-view-btn`                        | Podgląd                                                   | `PatientCard.tsx`                |
| `patient-card-{id}-edit-btn`                        | Edytuj                                                    | `PatientCard.tsx`                |
| `patient-card-{id}-assign-btn`                      | Personalizuj i przypisz                                   | `PatientCard.tsx`                |
| `patient-card-{id}-delete-btn`                      | Usuń                                                      | `PatientCard.tsx`                |
| `patient-card-therapist-badge`                      | Badge fizjoterapeuty                                      | `TherapistBadge.tsx`             |
| `patient-card-therapist-badge-unassigned`           | Badge nieprzypisany                                       | `TherapistBadge.tsx`             |
| `patient-takeover-btn`                              | Przejmij opiekę (przycisk)                                | `PatientExpandableCard.tsx`      |
| `patient-takeover-dialog`                           | Dialog przejmowania opieki                                | `TakeOverDialog.tsx`             |
| `patient-list-own-only-note`                        | Dopisek: widzisz tylko pacjentów pod swoją opieką         | `patients/page.tsx`              |
| `patient-unified-other-therapist-notice`            | Komunikat po `PATIENT_UNDER_OTHER_THERAPIST`              | `UnifiedPatientInput.tsx`        |
| `patient-detail-other-therapist`                    | Karta z linku: pacjenta prowadzi inny fizjoterapeuta      | `patients/[id]/page.tsx`         |
| `patient-detail-other-therapist-back-btn`           | Wróć do moich pacjentów                                   | `patients/[id]/page.tsx`         |
| `patient-takeover-confirm-btn`                      | Potwierdź przejęcie                                       | `TakeOverDialog.tsx`             |
| `patient-expandable-{id}`                           | Karta rozwijana                                           | `PatientExpandableCard.tsx`      |
| `patient-expandable-{id}-assign-btn`                | Personalizuj i przypisz                                   | `PatientExpandableCard.tsx`      |
| `patient-expandable-{id}-menu-trigger`              | Menu kontekstowe                                          | `PatientExpandableCard.tsx`      |
| `patient-detail-back-btn`                           | Przycisk wstecz                                           | `patients/[id]/page.tsx`         |
| `patient-detail-name`                               | Imię i nazwisko                                           | `patients/[id]/page.tsx`         |
| `patient-detail-menu-trigger`                       | Menu akcji                                                | `patients/[id]/page.tsx`         |
| `patient-detail-assign-btn`                         | Personalizuj i przypisz                                   | `patients/[id]/page.tsx`         |
| `patient-detail-qr-btn`                             | Kod QR                                                    | `patients/[id]/page.tsx`         |
| `patient-detail-edit-btn`                           | Edytuj dane                                               | `patients/[id]/page.tsx`         |
| `patient-form`                                      | Formularz pacjenta                                        | `PatientForm.tsx`                |
| `patient-form-firstname-input`                      | Imię                                                      | `PatientForm.tsx`                |
| `patient-form-lastname-input`                       | Nazwisko                                                  | `PatientForm.tsx`                |
| `patient-form-phone-input`                          | Telefon                                                   | `PatientForm.tsx`                |
| `patient-form-email-input`                          | Email                                                     | `PatientForm.tsx`                |
| `patient-form-context-input`                        | Etykieta kontekstu                                        | `PatientForm.tsx`                |
| `patient-form-submit-btn`                           | Zapisz                                                    | `PatientForm.tsx`                |
| `patient-form-cancel-btn`                           | Anuluj                                                    | `PatientForm.tsx`                |
| `patient-dialog`                                    | Dialog pacjenta                                           | `PatientDialog.tsx`              |
| `patient-dialog-title`                              | Tytuł dialogu                                             | `PatientDialog.tsx`              |
| `patient-unified-invite-step`                       | Krok zaproszenia po `PATIENT_INVITE_REQUIRED`             | `UnifiedPatientInput.tsx`        |
| `patient-unified-invite-back-btn`                   | Wróć / Dodaj kolejnego pacjenta                           | `UnifiedPatientInput.tsx`        |
| `patient-unified-invite-close-btn`                  | Zamknij po utworzeniu zaproszenia                         | `UnifiedPatientInput.tsx`        |
| `patient-invite-panel`                              | Formularz zaproszenia pacjenta                            | `PatientInvitePanel.tsx`         |
| `patient-invite-email-input`                        | Email pacjenta do zaproszenia                             | `PatientInvitePanel.tsx`         |
| `patient-invite-send-btn`                           | Wyślij zaproszenie                                        | `PatientInvitePanel.tsx`         |
| `patient-invite-error`                              | Błąd walidacji lub zaproszenia                            | `PatientInvitePanel.tsx`         |
| `patient-invite-pending`                            | Stan „Zaproszenie czeka na akceptację”                    | `PatientInvitePanel.tsx`         |
| `patient-invitations-section`                       | Lista zaproszeń czekających na akceptację                 | `PendingPatientInvitations.tsx`  |
| `patient-invitation-row`                            | Wiersz zaproszenia                                        | `PendingPatientInvitations.tsx`  |
| `patient-invitation-revoke-btn`                     | Wycofaj zaproszenie                                       | `PendingPatientInvitations.tsx`  |
| `patient-invitations-error`                         | Błąd pobrania zaproszeń                                   | `PendingPatientInvitations.tsx`  |
| `patient-invitations-retry-btn`                     | Ponów pobranie zaproszeń                                  | `PendingPatientInvitations.tsx`  |
| `edit-patient-email-conflict`                       | Komunikat `PATIENT_EMAIL_UNAVAILABLE` z akcją zaproszenia | `EditPatientDialog.tsx`          |
| `patient-assignment-{id}`                           | Karta przypisania                                         | `PatientAssignmentCard.tsx`      |
| `patient-assignment-status-badge-{id}`              | Główny badge statusu przypisania                          | `PatientAssignmentCard.tsx`      |
| `patient-assignment-premium-hint-{id}`              | Dodatkowy sygnał „Brak Premium”                           | `PatientAssignmentCard.tsx`      |
| `patient-assignment-{id}-edit-btn`                  | Edytuj harmonogram                                        | `PatientAssignmentCard.tsx`      |
| `patient-assignment-{id}-remove-btn`                | Usuń przypisanie                                          | `PatientAssignmentCard.tsx`      |
| `patient-assignment-{id}-pdf-btn`                   | Generuj PDF                                               | `PatientAssignmentCard.tsx`      |
| `patient-assignment-{id}-schedule-summary`          | Kompaktowy harmonogram (karta zwinięta)                   | `PatientAssignmentCard.tsx`      |
| `patient-assignment-expanded-{id}-schedule-summary` | Harmonogram szczegółowy (karta rozwinięta)                | `PatientAssignmentCard.tsx`      |
| `patient-qr-dialog`                                 | Dialog QR                                                 | `PatientQRCodeDialog.tsx`        |
| `patient-qr-code`                                   | Kod QR HTTPS; `data-qr-url` = payload                     | `PatientQRCodeDialog.tsx`        |
| `patient-qr-payload`                                | Ukryty canvas QR; `data-qr-url` = payload                 | `PatientQRCodeDialog.tsx`        |
| `patient-qr-unavailable`                            | Hint gdy brak patient/org/therapist                       | `PatientQRCodeDialog.tsx`        |
| `patient-qr-download-btn`                           | Pobierz QR                                                | `PatientQRCodeDialog.tsx`        |
| `patient-qr-copy-btn`                               | Kopiuj link                                               | `PatientQRCodeDialog.tsx`        |
| `patient-qr-share-btn`                              | Udostępnij link (Web Share, bez wsparcia kopiuje)         | `PatientQRCodeDialog.tsx`        |
| `patient-qr-account-status`                         | Stan konta pacjenta (`data-state` waiting/active)         | `PatientQRCodeDialog.tsx`        |
| `patient-qr-preview-btn`                            | Podgląd karty: PDF wybranego planu w nowej karcie         | `PatientQRCodeDialog.tsx`        |
| `patient-qr-plan-inactive`                          | Wybrany plan jest nieaktywny                              | `PatientQRCodeDialog.tsx`        |
| `patient-qr-plan-empty`                             | Plan bez widocznych ćwiczeń (karta wyłączona)             | `PatientQRCodeDialog.tsx`        |
| `patient-override-dialog`                           | Dialog nadpisania                                         | `EditExerciseOverrideDialog.tsx` |
| `patient-override-sets-input`                       | Serie                                                     | `EditExerciseOverrideDialog.tsx` |
| `patient-override-reps-input`                       | Powtórzenia                                               | `EditExerciseOverrideDialog.tsx` |
| `patient-override-submit-btn`                       | Zapisz zmiany                                             | `EditExerciseOverrideDialog.tsx` |
| `patient-context-edit-btn`                          | Edytuj etykietę                                           | `EditContextLabelDialog.tsx`     |
| `patient-context-dialog`                            | Dialog etykiety                                           | `EditContextLabelDialog.tsx`     |
| `patient-context-submit-btn`                        | Zapisz etykietę                                           | `EditContextLabelDialog.tsx`     |
| `patient-premium-badge-{id}`                        | Badge statusu Premium                                     | `PremiumStatusBadge.tsx`         |
| `patient-premium-activate-btn-{id}`                 | Przycisk aktywacji Premium                                | `PremiumStatusBadge.tsx`         |
| `patient-premium-confirm-dialog`                    | Dialog potwierdzenia aktywacji                            | `ActivatePremiumDialog.tsx`      |
| `patient-premium-confirm-dialog-title`              | Tytuł dialogu aktywacji                                   | `ActivatePremiumDialog.tsx`      |
| `patient-premium-confirm-dialog-confirm-btn`        | Przycisk potwierdzenia                                    | `ActivatePremiumDialog.tsx`      |
| `patient-premium-confirm-dialog-cancel-btn`         | Przycisk anulowania                                       | `ActivatePremiumDialog.tsx`      |

### 7. Przypisywanie zestawów (assign-)

| data-testid                             | Element                                   | Plik                          |
| --------------------------------------- | ----------------------------------------- | ----------------------------- |
| `assign-wizard`                         | Kreator przypisywania                     | `AssignmentWizard.tsx`        |
| `assign-wizard-step-indicator`          | Wskaźnik kroków                           | `AssignmentWizard.tsx`        |
| `assign-wizard-close-btn`               | Zamknij kreator                           | `AssignmentWizard.tsx`        |
| `assign-wizard-back-btn`                | Wstecz                                    | `AssignmentWizard.tsx`        |
| `assign-wizard-next-btn`                | Dalej                                     | `AssignmentWizard.tsx`        |
| `assign-select-set-search`              | Wyszukaj zestaw                           | `SelectSetStep.tsx`           |
| `assign-select-set-{id}`                | Zestaw do wyboru                          | `SelectSetStep.tsx`           |
| `assign-select-patients-search`         | Wyszukaj pacjenta                         | `SelectPatientsStep.tsx`      |
| `assign-select-patient-{id}`            | Pacjent do wyboru                         | `SelectPatientsStep.tsx`      |
| `assign-select-all-btn`                 | Zaznacz wszystkich                        | `SelectPatientsStep.tsx`      |
| `assign-customize-exercise-{id}`        | Ćwiczenie do dostosowania                 | `CustomizeExercisesStep.tsx`  |
| `assign-customize-{id}-sets-input`      | Serie                                     | `CustomizeExercisesStep.tsx`  |
| `assign-customize-{id}-reps-input`      | Powtórzenia                               | `CustomizeExercisesStep.tsx`  |
| `assign-schedule-start-date`            | Data rozpoczęcia                          | `ScheduleStep.tsx`            |
| `assign-schedule-end-date`              | Data zakończenia                          | `ScheduleStep.tsx`            |
| `assign-schedule-duration-{n}-weeks`    | Kafelek okresu: 2/4/8 tyg.                | `ScheduleStep.tsx`            |
| `assign-schedule-duration-custom`       | Kafelek okresu: Własny okres              | `ScheduleStep.tsx`            |
| `assign-schedule-duration-custom-panel` | Panel: liczba tygodni (Własny)            | `ScheduleStep.tsx`            |
| `assign-schedule-duration-weeks-dec`    | Liczba tygodni: −                         | `ScheduleStep.tsx`            |
| `assign-schedule-duration-weeks-inc`    | Liczba tygodni: +                         | `ScheduleStep.tsx`            |
| `assign-schedule-duration-length`       | Długość planu (Własny)                    | `ScheduleStep.tsx`            |
| `assign-schedule-note`                  | Notatka dla pacjenta (opcjonalna)         | `ScheduleStep.tsx`            |
| `assign-schedule-*-input`               | Ukryte radio w opcjach harmonogramu       | `ScheduleStep.tsx`            |
| `assign-schedule-summary`               | Stopka podsumowania harmonogramu          | `ScheduleStep.tsx`            |
| `assign-schedule-frequency`             | Częstotliwość                             | `ScheduleStep.tsx`            |
| `assign-schedule-save-template-toggle`  | Kontener: zapisz jako szablon             | `AssignmentWizard.tsx`        |
| `assign-schedule-save-template-switch`  | Przełącznik: zapisz jako szablon          | `AssignmentWizard.tsx`        |
| `assign-schedule-save-template-label`   | Etykieta: zapisz kopię jako szablon       | `AssignmentWizard.tsx`        |
| `assign-edit-restart`                   | Kontener: rozpocznij plan od nowa         | `AssignmentWizard.tsx`        |
| `assign-edit-restart-switch`            | Przełącznik: rozpocznij plan od nowa      | `AssignmentWizard.tsx`        |
| `assign-edit-restart-summary`           | Opis skutku: korekta albo odnowienie      | `AssignmentWizard.tsx`        |
| `assign-summary-save-template-toggle`   | Przełącznik: zapisz jako szablon          | `SummaryStep.tsx`             |
| `assign-summary-save-template-label`    | Etykieta: zapisz kopię planu jako szablon | `SummaryStep.tsx`             |
| `assign-summary`                        | Podsumowanie                              | `SummaryStep.tsx`             |
| `summary-schedule-summary`              | Karta harmonogramu w podsumowaniu         | `SummaryStep.tsx`             |
| `assign-wizard-header-schedule-summary` | Skrót harmonogramu w headerze wizarda     | `AssignmentWizard.tsx`        |
| `assign-success-schedule-summary`       | Karta harmonogramu w dialogu sukcesu      | `AssignmentSuccessDialog.tsx` |
| `assign-success-qr`                     | Kod QR HTTPS; `data-qr-url` = payload     | `AssignmentSuccessDialog.tsx` |
| `assign-success-qr-payload`             | Ukryty canvas QR; `data-qr-url` = payload | `AssignmentSuccessDialog.tsx` |
| `assign-success-qr-unavailable`         | Hint gdy brak patient/org/therapist       | `AssignmentSuccessDialog.tsx` |
| `assign-success-copy-link-btn`          | Kopiuj link obok QR                       | `AssignmentSuccessDialog.tsx` |
| `assign-success-patient-{id}`           | Przełącznik pacjenta przy QR              | `AssignmentSuccessDialog.tsx` |
| `assign-summary-submit-btn`             | Utwórz plan i przypisz                    | `SummaryStep.tsx`             |

### 8. AI Chat (ai-)

| data-testid                     | Element                         | Plik                    |
| ------------------------------- | ------------------------------- | ----------------------- |
| `ai-chat-exercise-card-{name}`  | Karta ćwiczenia w odpowiedzi AI | `chat/ExerciseCard.tsx` |
| `ai-exercise-card-{id}`         | Karta ćwiczenia AI              | `chat/ExerciseCard.tsx` |
| `ai-exercise-card-{id}-add-btn` | Dodaj ćwiczenie                 | `chat/ExerciseCard.tsx` |

### 9. Import dokumentów (import-)

| data-testid                                   | Element                              | Plik                      |
| --------------------------------------------- | ------------------------------------ | ------------------------- |
| `import-page`                                 | Kontener strony                      | `import/page.tsx`         |
| `import-page-title`                           | Tytuł strony                         | `import/page.tsx`         |
| `import-experimental-badge`                   | Badge eksperymentalne                | `import/page.tsx`         |
| `import-experimental-note`                    | Karta informacji eksperymentalnej    | `import/page.tsx`         |
| `import-step-indicator`                       | Wskaźnik kroków                      | `import/page.tsx`         |
| `import-analyze-btn`                          | Analizuj dokument                    | `import/page.tsx`         |
| `import-back-btn`                             | Wstecz                               | `import/page.tsx`         |
| `import-next-btn`                             | Dalej                                | `import/page.tsx`         |
| `import-execute-btn`                          | Importuj                             | `import/page.tsx`         |
| `import-input-mode-tabs`                      | Tabs wyboru wejścia                  | `import/page.tsx`         |
| `import-mode-file-tab`                        | Zakładka: prześlij plik              | `import/page.tsx`         |
| `import-mode-text-tab`                        | Zakładka: wklej tekst                | `import/page.tsx`         |
| `import-dropzone`                             | Strefa upuszczania                   | `DocumentDropzone.tsx`    |
| `import-dropzone-input`                       | Input pliku                          | `DocumentDropzone.tsx`    |
| `import-dropzone-clear-btn`                   | Usuń plik                            | `DocumentDropzone.tsx`    |
| `import-text-panel`                           | Panel wejścia tekstowego             | `TextImportPanel.tsx`     |
| `import-textarea-input`                       | Textarea importu tekstu              | `TextImportPanel.tsx`     |
| `import-text-clipboard-btn`                   | Wklej ze schowka                     | `TextImportPanel.tsx`     |
| `import-text-char-count`                      | Licznik znaków tekstu                | `TextImportPanel.tsx`     |
| `import-uncertain-card-{id}-alternatives-btn` | Przełącznik alternatywnych dopasowań | `UncertainMatchCard.tsx`  |
| `import-set-{id}`                             | Karta zestawu                        | `SetReviewCard.tsx`       |
| `import-set-{id}-create-btn`                  | Utwórz zestaw                        | `SetReviewCard.tsx`       |
| `import-set-{id}-skip-btn`                    | Pomiń zestaw                         | `SetReviewCard.tsx`       |
| `import-note-{id}`                            | Karta notatki                        | `NoteReviewCard.tsx`      |
| `import-note-{id}-create-btn`                 | Utwórz notatkę                       | `NoteReviewCard.tsx`      |
| `import-patient-context`                      | Panel kontekstu                      | `PatientContextPanel.tsx` |
| `import-patient-select`                       | Wybór pacjenta                       | `PatientContextPanel.tsx` |
| `import-summary`                              | Podsumowanie                         | `ImportSummary.tsx`       |
| `import-summary-close-btn`                    | Zamknij                              | `ImportSummary.tsx`       |

### 10. Organizacja (org-)

| data-testid                                                                                                                                  | Element                                  | Plik                            |
| -------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- | ------------------------------- |
| `org-patient-visibility-card`, `org-patient-visibility-switch`, `org-patient-visibility-description`, `org-patient-visibility-readonly-note` | Widoczność pacjentów: przełącznik i opis | `PatientVisibilitySettings.tsx` |
| `org-page-title`                                                                                                                             | Tytuł strony                             | `organization/page.tsx`         |
| `org-tab-team`                                                                                                                               | Zakładka: Zespół                         | `organization/page.tsx`         |
| `org-tab-clinics`                                                                                                                            | Zakładka: Placówki                       | `organization/page.tsx`         |
| `org-tab-invitations`                                                                                                                        | Zakładka: Zaproszenia                    | `organization/page.tsx`         |
| `org-tab-settings`                                                                                                                           | Zakładka: Ustawienia                     | `organization/page.tsx`         |
| `org-team-section`                                                                                                                           | Sekcja zespołu                           | `TeamSection.tsx`               |
| `org-team-invite-btn`                                                                                                                        | Zaproś członka                           | `TeamSection.tsx`               |
| `org-member-{id}`                                                                                                                            | Karta członka                            | `MemberCard.tsx`                |
| `org-member-{id}-menu`                                                                                                                       | Menu członka                             | `MemberCard.tsx`                |
| `org-member-{id}-remove-btn`                                                                                                                 | Usuń członka                             | `MemberCard.tsx`                |
| `org-member-{id}-role-select`                                                                                                                | Zmień rolę                               | `MemberCard.tsx`                |
| `org-clinics-section`                                                                                                                        | Sekcja placówek                          | `ClinicsSection.tsx`            |
| `org-clinics-add-btn`                                                                                                                        | Dodaj placówkę                           | `ClinicsSection.tsx`            |
| `org-clinic-{id}`                                                                                                                            | Karta placówki                           | `ClinicCard.tsx`                |
| `org-clinic-{id}-edit-btn`                                                                                                                   | Edytuj                                   | `ClinicCard.tsx`                |
| `org-clinic-{id}-delete-btn`                                                                                                                 | Usuń                                     | `ClinicCard.tsx`                |
| `org-invite-dialog`                                                                                                                          | Dialog zaproszenia                       | `InviteMemberDialog.tsx`        |
| `org-invite-tab-email`                                                                                                                       | Zakładka: Email                          | `InviteMemberDialog.tsx`        |
| `org-invite-tab-link`                                                                                                                        | Zakładka: Link                           | `InviteMemberDialog.tsx`        |
| `org-invite-email-input`                                                                                                                     | Email                                    | `InviteMemberDialog.tsx`        |
| `org-invite-role-select`                                                                                                                     | Rola                                     | `InviteMemberDialog.tsx`        |
| `org-invite-message-input`                                                                                                                   | Wiadomość                                | `InviteMemberDialog.tsx`        |
| `org-invite-submit-btn`                                                                                                                      | Wyślij zaproszenie                       | `InviteMemberDialog.tsx`        |
| `org-invite-generate-link-btn`                                                                                                               | Generuj link                             | `InviteMemberDialog.tsx`        |
| `org-invite-retry-switch-btn`                                                                                                                | Ponów przełączenie po przyjęciu          | `invite/page.tsx`               |
| `org-share-sheet`                                                                                                                            | Arkusz udostępniania                     | `ShareSheet.tsx`                |
| `org-share-qr`                                                                                                                               | QR zaproszenia personelu                 | `ShareSheet.tsx`                |
| `org-share-url-input`                                                                                                                        | Adres zaproszenia do zaznaczenia         | `ShareSheet.tsx`                |
| `org-share-copy-url-btn`                                                                                                                     | Kopiuj URL z podglądu                    | `ShareSheet.tsx`                |
| `org-clinic-dialog`                                                                                                                          | Dialog placówki                          | `ClinicDialog.tsx`              |
| `org-clinic-name-input`                                                                                                                      | Nazwa placówki                           | `ClinicDialog.tsx`              |
| `org-clinic-address-input`                                                                                                                   | Adres                                    | `ClinicDialog.tsx`              |
| `org-clinic-contact-input`                                                                                                                   | Kontakt                                  | `ClinicDialog.tsx`              |
| `org-clinic-submit-btn`                                                                                                                      | Zapisz placówkę                          | `ClinicDialog.tsx`              |
| `org-create-dialog`                                                                                                                          | Dialog nowej organizacji                 | `CreateOrganizationDialog.tsx`  |
| `org-create-name-input`                                                                                                                      | Nazwa nowej organizacji                  | `CreateOrganizationDialog.tsx`  |
| `org-create-description-input`                                                                                                               | Opis nowej organizacji                   | `CreateOrganizationDialog.tsx`  |
| `org-create-error`                                                                                                                           | Błąd utworzenia org.                     | `CreateOrganizationDialog.tsx`  |
| `org-create-cancel-btn`                                                                                                                      | Anuluj nową organizację                  | `CreateOrganizationDialog.tsx`  |
| `org-create-submit-btn`                                                                                                                      | Utwórz organizację                       | `CreateOrganizationDialog.tsx`  |
| `org-settings-tab`                                                                                                                           | Ustawienia org.                          | `SettingsTab.tsx`               |
| `org-settings-name-input`                                                                                                                    | Nazwa organizacji                        | `SettingsTab.tsx`               |
| `org-settings-submit-btn`                                                                                                                    | Zapisz ustawienia                        | `SettingsTab.tsx`               |
| `org-subscription-card`                                                                                                                      | Karta subskrypcji                        | `SubscriptionCard.tsx`          |
| `org-subscription-plan`                                                                                                                      | Aktualny plan                            | `SubscriptionCard.tsx`          |
| `org-subscription-upgrade-btn`                                                                                                               | Ulepsz plan                              | `SubscriptionCard.tsx`          |

### 11. Rozliczenia Pay-as-you-go (billing-)

| data-testid                      | Element                                            | Plik                        |
| -------------------------------- | -------------------------------------------------- | --------------------------- |
| `dashboard-billing-status-bar`   | Pasek rozliczeń (Dashboard bottom)                 | `BillingStatusBar.tsx`      |
| `dashboard-billing-free-period`  | Etykieta „Okres bezpłatny” w pasku rozliczeń       | `BillingStatusBar.tsx`      |
| `dashboard-billing-plan`         | Próg albo „Abonament zakończony” w pasku rozliczeń | `BillingStatusBar.tsx`      |
| `finances-billing-page`          | Strona Finanse: rozliczenie z FiziYo               | `finances/page.tsx`         |
| `billing-hero-card`              | Status rozliczenia za bieżący miesiąc              | `BillingHeroCard.tsx`       |
| `billing-hero-free-period`       | Komunikat „Korzystasz bezpłatnie”                  | `BillingHeroCard.tsx`       |
| `billing-hero-plan`              | Nagłówek planu ustawionego przez FiziYo (próg)     | `BillingHeroCard.tsx`       |
| `billing-hero-over-limit`        | Komunikat o przekroczonym limicie progu            | `BillingHeroCard.tsx`       |
| `billing-hero-over-limit-link`   | Link „Napisz do nas” do Wsparcia                   | `BillingHeroCard.tsx`       |
| `billing-hero-patients`          | Liczba aktywnych pacjentów                         | `BillingHeroCard.tsx`       |
| `billing-therapist-table`        | Tabela terapeutów                                  | `TherapistBillingTable.tsx` |
| `billing-therapist-search-input` | Wyszukiwarka terapeutów                            | `TherapistBillingTable.tsx` |
| `billing-therapist-row-{id}`     | Wiersz terapeuty                                   | `TherapistBillingTable.tsx` |
| `billing-therapist-invite-btn`   | Zaproś terapeutę (pusta tabela), link do Zespołu   | `TherapistBillingTable.tsx` |

### 11A. Przychody gabinetu przez Stripe (finance-/finances-), tylko przy `STRIPE_CONNECT_ROLLOUT`

| data-testid                             | Element                                        | Plik                                  |
| --------------------------------------- | ---------------------------------------------- | ------------------------------------- |
| `finances-dashboard-page`               | Kontener strony Finanse                        | `finances/(stripe)/earnings/page.tsx` |
| `finances-dashboard-context-panel`      | Panel objaśniający źródła przychodów i poziomy | `finances/(stripe)/earnings/page.tsx` |
| `finances-context-funds-info-btn`       | Tooltip: źródło środków                        | `finances/(stripe)/earnings/page.tsx` |
| `finances-context-tier-info-btn`        | Tooltip: wzrost poziomu partnerskiego          | `finances/(stripe)/earnings/page.tsx` |
| `finances-dashboard-hero-grid`          | Grid hero kart finansowych                     | `finances/(stripe)/earnings/page.tsx` |
| `finances-dashboard-tabs`               | Sekcja zakładek wykres/historia/wypłaty        | `finances/(stripe)/earnings/page.tsx` |
| `finances-tab-chart-trigger`            | Trigger zakładki: Wykres                       | `finances/(stripe)/earnings/page.tsx` |
| `finances-tab-history-trigger`          | Trigger zakładki: Historia                     | `finances/(stripe)/earnings/page.tsx` |
| `finances-tab-payouts-trigger`          | Trigger zakładki: Ustawienia wypłat            | `finances/(stripe)/earnings/page.tsx` |
| `finance-alert-banner`                  | Baner konfiguracji finansów                    | `StripeAlertBanner.tsx`               |
| `finance-alert-step-label`              | Label kroku konfiguracji (1/2 lub 2/2)         | `StripeAlertBanner.tsx`               |
| `finance-alert-info-btn`                | Tooltip: szczegóły kroku konfiguracji          | `StripeAlertBanner.tsx`               |
| `finance-alert-configure-btn`           | CTA uruchamiające konfigurację                 | `StripeAlertBanner.tsx`               |
| `finance-alert-dismiss-btn`             | Zamknięcie banera konfiguracji                 | `StripeAlertBanner.tsx`               |
| `finances-wallet-card`                  | Karta środków i statusu wypłat                 | `WalletCard.tsx`                      |
| `finances-wallet-helper-copy`           | Mikrocopy wyjaśniający źródło środków          | `WalletCard.tsx`                      |
| `finances-partner-progress-card`        | Karta progresu poziomu partnerskiego           | `GamificationProgress.tsx`            |
| `finances-partner-progress-helper-copy` | Mikrocopy opisujący wpływ liczby pacjentów     | `GamificationProgress.tsx`            |
| `finances-partner-level-card`           | Karta poziomu PARTNER (stan maksymalny)        | `GamificationProgress.tsx`            |
| `finances-growth-action-bar`            | Pasek CTA zapraszania pacjentów                | `GrowthActionBar.tsx`                 |
| `finances-growth-action-btn`            | Przycisk CTA: Zaproś pacjenta                  | `GrowthActionBar.tsx`                 |
| `invite-dialog`                         | Dialog zaproszenia pacjenta                    | `PatientInviteDialog.tsx`             |
| `invite-qr-code`                        | QR HTTPS `/start?token=`; `data-qr-url`        | `PatientInviteDialog.tsx`             |
| `invite-qr-unavailable`                 | Hint gdy mutacja bez tokenu/URL                | `PatientInviteDialog.tsx`             |
| `invite-qr-copy-btn`                    | Kopiuj link obok QR zaproszenia                | `PatientInviteDialog.tsx`             |
| `invite-cancel-btn`                     | Anuluj w tabie wysyłki                         | `PatientInviteDialog.tsx`             |

### 12. Ustawienia (settings-)

| data-testid                        | Element                   | Plik                         |
| ---------------------------------- | ------------------------- | ---------------------------- |
| `settings-page-title`              | Tytuł strony              | `settings/page.tsx`          |
| `settings-tab-profile`             | Zakładka: Profil          | `settings/page.tsx`          |
| `settings-tab-organizations`       | Zakładka: Organizacje     | `settings/page.tsx`          |
| `settings-tab-display`             | Zakładka: Wygląd          | `settings/page.tsx`          |
| `settings-tab-organization`        | Zakładka: Org. ustawienia | `settings/page.tsx`          |
| `settings-profile-form`            | Formularz profilu         | `ProfileForm.tsx`            |
| `settings-profile-firstname`       | Imię                      | `ProfileForm.tsx`            |
| `settings-profile-lastname`        | Nazwisko                  | `ProfileForm.tsx`            |
| `settings-profile-phone`           | Telefon                   | `ProfileForm.tsx`            |
| `settings-profile-submit-btn`      | Zapisz profil             | `ProfileForm.tsx`            |
| `settings-orgs-list`               | Lista organizacji         | `OrganizationsList.tsx`      |
| `settings-orgs-create-btn`         | Utwórz organizację        | `OrganizationsList.tsx`      |
| `settings-orgs-join-hero-btn`      | Wklej link zaproszenia    | `OrganizationsList.tsx`      |
| `settings-join-org-token-input`    | Pole na link zaproszenia  | `JoinOrganizationDialog.tsx` |
| `settings-org-{id}`                | Organizacja               | `OrganizationsList.tsx`      |
| `settings-org-{id}-switch-btn`     | Przełącz                  | `OrganizationsList.tsx`      |
| `settings-accessibility`           | Ustawienia dostępności    | `AccessibilitySettings.tsx`  |
| `settings-accessibility-font-size` | Rozmiar czcionki          | `AccessibilitySettings.tsx`  |
| `settings-ai-credits`              | Panel kredytów AI         | `AICreditsPanel.tsx`         |
| `settings-ai-credits-balance`      | Saldo kredytów            | `AICreditsPanel.tsx`         |
| `settings-ai-credits-buy-btn`      | Kup kredyty               | `AICreditsPanel.tsx`         |

### 13. Onboarding (onboarding-)

| data-testid                            | Element           | Plik                     |
| -------------------------------------- | ----------------- | ------------------------ |
| `onboarding-getting-started-card`      | Karta rozpoczęcia | `GettingStartedCard.tsx` |
| `onboarding-getting-started-step-{id}` | Krok w karcie     | `GettingStartedCard.tsx` |
| `onboarding-dismiss-btn`               | Ukryj kartę       | `GettingStartedCard.tsx` |
| `onboarding-chat-tour`                 | Dialog samouczka  | `ChatFirstRunTour.tsx`   |
| `onboarding-chat-tour-spotlight`       | Podświetlenie     | `ChatFirstRunTour.tsx`   |
| `onboarding-chat-tour-skip-btn`        | Pomiń samouczek   | `ChatFirstRunTour.tsx`   |
| `onboarding-chat-tour-back-btn`        | Poprzedni krok    | `ChatFirstRunTour.tsx`   |
| `onboarding-chat-tour-next-btn`        | Dalej lub Gotowe  | `ChatFirstRunTour.tsx`   |

### 14. Moduł kliniczny (clinical-) - na ten moment beta funkcjonalność, na demo chcemy zebrać feedback i rozwijać/usunąć ten element

| data-testid                        | Element                    | Plik                           |
| ---------------------------------- | -------------------------- | ------------------------------ |
| `clinical-editor`                  | Edytor notatki             | `ClinicalNoteEditor.tsx`       |
| `clinical-editor-title-input`      | Tytuł wizyty               | `ClinicalNoteEditor.tsx`       |
| `clinical-editor-type-select`      | Typ wizyty                 | `ClinicalNoteEditor.tsx`       |
| `clinical-editor-save-btn`         | Zapisz                     | `ClinicalNoteEditor.tsx`       |
| `clinical-editor-sign-btn`         | Podpisz                    | `ClinicalNoteEditor.tsx`       |
| `clinical-notes-list`              | Lista notatek              | `ClinicalNotesList.tsx`        |
| `clinical-note-{id}`               | Notatka                    | `ClinicalNotesList.tsx`        |
| `clinical-note-{id}-edit-btn`      | Edytuj                     | `ClinicalNotesList.tsx`        |
| `clinical-note-{id}-view-btn`      | Podgląd                    | `ClinicalNotesList.tsx`        |
| `clinical-note-editor`             | Kontener edytora           | `ClinicalNoteEditor.tsx`       |
| `clinical-note-title`              | Tytuł (Nowa wizyta/Edytuj) | `ClinicalNoteEditor.tsx`       |
| `clinical-note-visit-type-select`  | Select typu wizyty         | `ClinicalNoteEditor.tsx`       |
| `clinical-note-visit-date-input`   | Data wizyty                | `ClinicalNoteEditor.tsx`       |
| `clinical-note-title-input`        | Tytuł wizyty               | `ClinicalNoteEditor.tsx`       |
| `clinical-note-copy-from-last-btn` | Kopiuj z poprzedniej       | `ClinicalNoteEditor.tsx`       |
| `clinical-note-back-btn`           | Wstecz                     | `StepperFooter.tsx`            |
| `clinical-note-next-btn`           | Dalej                      | `StepperFooter.tsx`            |
| `clinical-note-save-draft-btn`     | Zapisz wersję roboczą      | `StepperFooter.tsx`            |
| `clinical-note-sign-btn`           | Podpisz i zakończ          | `StepperFooter.tsx`            |
| `clinical-interview-section`       | Sekcja wywiadu             | `InterviewSectionForm.tsx`     |
| `clinical-examination-section`     | Sekcja badania             | `ExaminationSectionForm.tsx`   |
| `clinical-diagnosis-section`       | Sekcja diagnozy            | `DiagnosisSectionForm.tsx`     |
| `clinical-treatment-section`       | Sekcja leczenia            | `TreatmentPlanSectionForm.tsx` |

### 15. Weryfikacja ćwiczeń (verification-)

#### Ekran powitalny (Intro)

| data-testid                      | Element                                        | Plik                       |
| -------------------------------- | ---------------------------------------------- | -------------------------- |
| `verification-intro-container`   | Kontener ekranu powitalnego                    | `VerificationIntro.tsx`    |
| `verification-intro-hero-icon`   | Ikona hero                                     | `VerificationIntro.tsx`    |
| `verification-intro-status-card` | Karta statusu (wynik scan)                     | `VerificationIntro.tsx`    |
| `verification-intro-load-btn`    | Przycisk "Załaduj ćwiczenia"                   | `VerificationIntro.tsx`    |
| `reviewer-achievements-card`     | Karta osiągnięć recenzenta (wariant full)      | `ReviewerAchievements.tsx` |
| `reviewer-achievements-compact`  | Kompaktowy element osiągnięć (wariant compact) | `ReviewerAchievements.tsx` |

#### Widok pełny (z zadaniami)

| data-testid                                | Element                                                                      | Plik                         |
| ------------------------------------------ | ---------------------------------------------------------------------------- | ---------------------------- |
| `verification-scope-tabs`                  | Pasek kolejek (gdy rola ma ≥2)                                               | `VerificationScopeTabs.tsx`  |
| `nav-link-organization-verification`       | Zakładka: nazwa organizacji (fallback „Moja organizacja”)                    | `VerificationScopeTabs.tsx`  |
| `{zakładka}-count`                         | Licznik oczekujących przy zakładce, np. `nav-link-verification-global-count` | `VerificationScopeTabs.tsx`  |
| `verification-scope-tabs-moderation-label` | Podpis grupy „Moderacja FiziYo”                                              | `VerificationScopeTabs.tsx`  |
| `nav-link-verification-global`             | Zakładka: Katalog FiziYo                                                     | `VerificationScopeTabs.tsx`  |
| `nav-link-verification-organizations`      | Zakładka: Organizacje klientów                                               | `VerificationScopeTabs.tsx`  |
| `verification-search-input`                | Wyszukiwarka ćwiczeń                                                         | `verification/page.tsx`      |
| `verification-stats-pending`               | Status (przełącznik): Oczekujące                                             | `VerificationStatsCards.tsx` |
| `verification-stats-changes`               | Status (przełącznik): Do poprawy                                             | `VerificationStatsCards.tsx` |
| `verification-stats-approved`              | Status (przełącznik): Zatwierdzone                                           | `VerificationStatsCards.tsx` |
| `verification-stats-published`             | Status (przełącznik): Opublikowane                                           | `VerificationStatsCards.tsx` |
| `verification-card-{id}`                   | Karta zadania weryfikacji                                                    | `VerificationTaskCard.tsx`   |
| `verification-card-{id}-start-btn`         | Przycisk rozpoczęcia weryfikacji                                             | `VerificationTaskCard.tsx`   |
| `verification-card-{id}-status-badge`      | Status na karcie (w kolejkach organizacji: status organizacyjny)             | `VerificationTaskCard.tsx`   |

#### Etapy weryfikacji globalnej (`verification/[id]`, SPEC-030)

Ekran globalny publikuje z paska, a jedyne wyjście bez publikacji to „To duplikat”; osobnych dialogów zatwierdzenia i odrzucenia już nie ma.

| data-testid                                                                                                                                                                                                                                                                        | Element                                                                                                                                                                                                                                                                       | Plik                                               |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| `verification-workspace`                                                                                                                                                                                                                                                           | Arkusz ekranu weryfikacji                                                                                                                                                                                                                                                     | `VerificationWorkspace.tsx`                        |
| `verification-back-btn`                                                                                                                                                                                                                                                            | Powrót do listy (ikona, nazwa „Lista ćwiczeń”)                                                                                                                                                                                                                                | `VerificationWorkspace.tsx`                        |
| `verification-destination-badge`                                                                                                                                                                                                                                                   | Gdzie trafi ćwiczenie (Katalog FiziYo / Ćwiczenia gabinetu)                                                                                                                                                                                                                   | `VerificationWorkspace.tsx`                        |
| `verification-skip-btn`                                                                                                                                                                                                                                                            | Odłóż na później                                                                                                                                                                                                                                                              | `VerificationWorkspace.tsx`                        |
| `verification-report-banner` / `-report-go-btn`                                                                                                                                                                                                                                    | Baner zgłoszenia / przejście do etapu                                                                                                                                                                                                                                         | `VerificationWorkspace.tsx`                        |
| `verification-stage-nav`                                                                                                                                                                                                                                                           | Nawigacja etapów                                                                                                                                                                                                                                                              | `VerificationStageNav.tsx`                         |
| `verification-stage-{material\|parameters\|instruction\|safety\|decision}-btn`                                                                                                                                                                                                     | Przejście do etapu                                                                                                                                                                                                                                                            | `VerificationStageNav.tsx`                         |
| `verification-stage-{key}`                                                                                                                                                                                                                                                         | Kontener etapu                                                                                                                                                                                                                                                                | `stages/*Stage.tsx`                                |
| `verification-floating-bar`                                                                                                                                                                                                                                                        | Pływający pasek akcji                                                                                                                                                                                                                                                         | `VerificationFloatingBar.tsx`                      |
| `verification-bar-primary-btn`                                                                                                                                                                                                                                                     | „… gotowe, dalej” / „Zatwierdź i opublikuj”                                                                                                                                                                                                                                   | `VerificationFloatingBar.tsx`                      |
| `verification-bar-duplicate-btn`                                                                                                                                                                                                                                                   | „To duplikat”                                                                                                                                                                                                                                                                 | `VerificationFloatingBar.tsx`                      |
| `verification-media-panel`                                                                                                                                                                                                                                                         | Panel nagrania i zdjęć                                                                                                                                                                                                                                                        | `VerificationWorkspace.tsx`                        |
| `verification-reading-focus`                                                                                                                                                                                                                                                       | Tekst czytanego kroku pod panelem                                                                                                                                                                                                                                             | `VerificationWorkspace.tsx`                        |
| `verification-media-stage-{image\|video}`                                                                                                                                                                                                                                          | Duże zdjęcie / nagranie w panelu                                                                                                                                                                                                                                              | `MediaGallery.tsx`                                 |
| `verification-reading-focus-flag-btn`                                                                                                                                                                                                                                              | Zdjęcie nie pasuje do opisu                                                                                                                                                                                                                                                   | `VerificationWorkspace.tsx`                        |
| `verification-material-photo-{n}-{replace\|delete\|accept\|retry\|discard}-btn`                                                                                                                                                                                                    | Akcje zdjęcia n                                                                                                                                                                                                                                                               | `MaterialStage.tsx`                                |
| `verification-material-photo-{n}-preview-btn`                                                                                                                                                                                                                                      | Zdjęcie n w dużym rozmiarze w panelu                                                                                                                                                                                                                                          | `MaterialStage.tsx`                                |
| `verification-material-photo-add-btn`                                                                                                                                                                                                                                              | Wgraj zdjęcie z dysku                                                                                                                                                                                                                                                         | `MaterialStage.tsx`                                |
| `verification-material-photo-generate-btn`                                                                                                                                                                                                                                         | Wygeneruj nowe zdjęcie                                                                                                                                                                                                                                                        | `MaterialStage.tsx`                                |
| `verification-material-video-edit-btn` / `-video-url-input`                                                                                                                                                                                                                        | Dodaj / zmień nagrania; lista filmów (`ExerciseVideosField`): kolejne pola `-video-url-input-{n}`, przyciski `-video-url-input-add-btn`, `-up-btn-{n}`, `-down-btn-{n}`, `-remove-btn-{n}`; to samo pod `exercise-detail-video-url-input` i `exercise-create-video-url-input` | `MaterialStage.tsx`                                |
| `verification-photo-replace-dialog`                                                                                                                                                                                                                                                | Dialog nowego zdjęcia                                                                                                                                                                                                                                                         | `PhotoReplaceDialog.tsx`                           |
| `verification-photo-replace-{generate\|upload\|cancel}-btn`                                                                                                                                                                                                                        | Akcje dialogu nowego zdjęcia                                                                                                                                                                                                                                                  | `PhotoReplaceDialog.tsx`                           |
| `verification-param-{sets\|reps\|repTime\|hold\|rest}-input`                                                                                                                                                                                                                       | Pole parametru                                                                                                                                                                                                                                                                | `ParametersStage.tsx`                              |
| `verification-param-{sets\|reps\|repTime\|hold\|rest}-slider`                                                                                                                                                                                                                      | Suwak parametru (zmienia pole)                                                                                                                                                                                                                                                | `ParametersStage.tsx`                              |
| `verification-param-{key}-fix-btn` / `-ack-btn`                                                                                                                                                                                                                                    | „Ustaw X” / „OK” pod polem                                                                                                                                                                                                                                                    | `ParametersStage.tsx`                              |
| `verification-param-{key}-info-btn`, `-tempo\|load\|rom-info-btn`                                                                                                                                                                                                                  | (i) z wyjaśnieniem pola                                                                                                                                                                                                                                                       | `ParametersStage.tsx`                              |
| `verification-param-timer`                                                                                                                                                                                                                                                         | Czas ćwiczenia w rogu karty                                                                                                                                                                                                                                                   | `ParametersStage.tsx`                              |
| `verification-param-session-note` / `-session-ack-btn`                                                                                                                                                                                                                             | Uwaga o czasie ćwiczenia / „OK”                                                                                                                                                                                                                                               | `ParametersStage.tsx`                              |
| `verification-param-details`                                                                                                                                                                                                                                                       | Tempo, obciążenie, zakres, przerwy (zawsze otwarte)                                                                                                                                                                                                                           | `ParametersStage.tsx`                              |
| `verification-param-{restReps\|preparationTime}-input` / `-info-btn`                                                                                                                                                                                                               | Przerwa między powtórzeniami, czas przygotowania                                                                                                                                                                                                                              | `ParametersStage.tsx`                              |
| `verification-param-side-select`                                                                                                                                                                                                                                                   | Strona ciała                                                                                                                                                                                                                                                                  | `ParametersStage.tsx`                              |
| `verification-param-description-fix-btn`                                                                                                                                                                                                                                           | Zamiana liczby w opisie                                                                                                                                                                                                                                                       | `ParametersStage.tsx`                              |
| `verification-instruction-description-input`                                                                                                                                                                                                                                       | Opis ćwiczenia (pacjent)                                                                                                                                                                                                                                                      | `InstructionStage.tsx`                             |
| `verification-step-{n}-{input\|remove-btn}`                                                                                                                                                                                                                                        | Krok n                                                                                                                                                                                                                                                                        | `InstructionStage.tsx`                             |
| `verification-step-{n}-player-length` / `verification-cue-{n}-player-length`                                                                                                                                                                                                       | Długość kroku (limit 200) / wskazówki w playerze (limit 60), `data-status`, `data-kind`                                                                                                                                                                                       | `InstructionStage.tsx`                             |
| `verification-cue-from-step-trigger` / `verification-cue-from-step-step-{n}`                                                                                                                                                                                                       | Menu „Dodaj z kroku”: kopia kroku jako wskazówka przygotowania                                                                                                                                                                                                                | `CueFromStepMenu.tsx`                              |
| `verification-cue-{n}-phase-{preparation\|work\|rest}-btn`                                                                                                                                                                                                                         | Faza wskazówki głosowej                                                                                                                                                                                                                                                       | `InstructionStage.tsx`                             |
| `verification-proposal-{request\|insert\|dismiss}-btn`                                                                                                                                                                                                                             | Propozycja agenta                                                                                                                                                                                                                                                             | `InstructionStage.tsx`                             |
| `verification-safety-stop-if-input`                                                                                                                                                                                                                                                | Przerwij, gdy… (tekst z liniami)                                                                                                                                                                                                                                              | `SafetyStage.tsx`                                  |
| `verification-param-saved-load-note`                                                                                                                                                                                                                                               | Zapisane obciążenie spoza kilogramów                                                                                                                                                                                                                                          | `ParametersStage.tsx`                              |
| `verification-safety-contraindications-section`                                                                                                                                                                                                                                    | Karta przeciwwskazań z nadzorem                                                                                                                                                                                                                                               | `SafetyStage.tsx`                                  |
| `verification-safety-therapist-description-input`                                                                                                                                                                                                                                  | Opis dla fizjoterapeuty                                                                                                                                                                                                                                                       | `SafetyStage.tsx`                                  |
| `verification-safety-supervision-checkbox`                                                                                                                                                                                                                                         | Tylko pod nadzorem                                                                                                                                                                                                                                                            | `SafetyStage.tsx`                                  |
| `verification-safety-precautions-section`, `verification-safety-therapist-section`, `verification-safety-{precautions\|checkpoints}-{add-btn\|item-{n}\|remove-{n}}`                                                                                                               | v3.3: ostrożności dla pacjenta, punkty kontrolne (edytory z formularza ćwiczenia; uwagi kliniczne: `exercise-detail-therapist-note-input`)                                                                                                                                    | `SafetyStage.tsx`                                  |
| `verification-decision-{key}-go-btn`                                                                                                                                                                                                                                               | Zmień / Popraw w podsumowaniu                                                                                                                                                                                                                                                 | `DecisionStage.tsx`                                |
| `verification-extra-content` / `-content-count`                                                                                                                                                                                                                                    | Pozostałe treści karty ćwiczenia w etapie Decyzja                                                                                                                                                                                                                             | `ExtraContentSection.tsx`                          |
| `verification-extra-{patient\|therapist\|search\|variants}`                                                                                                                                                                                                                        | Grupa pozostałych treści                                                                                                                                                                                                                                                      | `ExtraContentSection.tsx`                          |
| `verification-extra-{field}-input`, `verification-extra-{field}-{list\|add-btn\|remove-{n}-btn}`                                                                                                                                                                                   | Pole tekstowe / lista (`field` z `utils/extraContent.ts`)                                                                                                                                                                                                                     | `ExtraContentSection.tsx`                          |
| `verification-fact-{id}`                                                                                                                                                                                                                                                           | Fakt kontraktu v3.3 tylko do odczytu (`id` z `utils/verificationFacts.ts`)                                                                                                                                                                                                    | `ContractFacts.tsx`                                |
| `verification-instruction-facts`, `verification-safety-facts`, `verification-safety-therapist-facts`, `verification-material-facts`, `verification-contract-facts`                                                                                                                 | Grupy faktów v3.3 w etapach (ostatnia: „Pochodzenie i klasyfikacja” w Decyzji)                                                                                                                                                                                                | `ContractFacts.tsx`                                |
| `verification-param-per-side-note`, `verification-param-side-mismatch-note`                                                                                                                                                                                                        | v3.3: dawka podana na stronę; kolumna strony inna niż `side.mode`                                                                                                                                                                                                             | `ParametersStage.tsx`                              |
| `verification-param-side-sync-btn`                                                                                                                                                                                                                                                 | v3.3: zapisuje w `side.mode` stronę wybraną w kafelku                                                                                                                                                                                                                         | `ParametersStage.tsx`                              |
| `verification-param-suggestions-bar`, `verification-param-accept-all-btn`                                                                                                                                                                                                          | Sugestie parametrów i ich akceptacja naraz                                                                                                                                                                                                                                    | `ParametersStage.tsx`                              |
| `verification-decision-{etap}-accept-btn`, `verification-bar-accept-suggestions-btn`                                                                                                                                                                                               | Akceptacja sugestii w Decyzji i na pasku                                                                                                                                                                                                                                      | `DecisionStage.tsx`, `VerificationFloatingBar.tsx` |
| `verification-param-content`, `verification-param-goal-select`, `verification-param-equipment-items-*`, `verification-param-range-{klucz}-{min\|max}-input`, `verification-param-{progression\|regression}-criterion-input`, `verification-param-{progression\|regression}-next-*` | v3.3: cel, sprzęt, zakresy dawki, progresja i regresja                                                                                                                                                                                                                        | `V33ParameterContent.tsx`                          |
| `verification-duplicate-dialog` / `-confirm-btn`                                                                                                                                                                                                                                   | Oznacz weryfikowane ćwiczenie jako duplikat                                                                                                                                                                                                                                   | `DuplicateDialog.tsx`                              |
| `verification-duplicate-preview-btn` / `verification-duplicate-original-preview-dialog`                                                                                                                                                                                            | Przycisk podglądu i okno oryginału                                                                                                                                                                                                                                            | `DuplicateDialog.tsx`                              |

Tor organizacji (`/organization/verification/[id]`) i moderacja cross-org (`/verification/organizations/[id]`) używają tego samego `VerificationWorkspace` z propem `organizationDecision`; stary trójkolumnowy detal (`VerdictPanel`, `MasterVideoPlayer`, `CollapsibleMediaPanel`) usunięty.

| data-testid                                                                | Element                                                                                                  | Plik                                      |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| `org-verification-workspace`                                               | Arkusz weryfikacji w gabinecie                                                                           | `organization/verification/[id]/page.tsx` |
| `org-verification-back-btn`                                                | Powrót do kolejki gabinetu                                                                               | `VerificationWorkspace.tsx`               |
| `org-verification-archive-btn`                                             | Archiwizuj (ćwiczenie zweryfikowane)                                                                     | `VerificationWorkspace.tsx`               |
| `org-verification-bar-request-changes-btn`                                 | „Odeślij do autora” w pasku, od razu, bez modala; nieaktywny bez uwagi `AUTHOR` (`-hint` z podpowiedzią) | `VerificationFloatingBar.tsx`             |
| `verification-bar-send-author-btn` / `verification-bar-internal-fixes-btn` | Tor katalogu: „Odeślij do autora” i „Do poprawek wewnętrznych” w pasku (BW-FZ-125)                       | `VerificationWorkspace.tsx`               |
| `review-notes-panel` / `-filter-{all\|notes\|events}`                      | Log pracy z ćwiczeniem: uwagi i zdarzenia, filtr nad wątkiem                                             | `ReviewNotesPanel.tsx`                    |
| `review-notes-visibility-btn` / `-option-{ZAKRES}`                         | Zakres nowej uwagi przy polu wpisywania                                                                  | `ReviewNotesPanel.tsx`                    |
| `review-note-visibility-{id}` / `review-note-narrow-{id}-{ZAKRES}`         | Znacznik zakresu uwagi; zawężenie (tylko na węższy)                                                      | `ReviewNotesPanel.tsx`                    |
| `review-note-marker-{KIND}` / `review-note-event-{id}`                     | Zdarzenie w logu (runda, decyzja, „Zmieniono: …”)                                                        | `ReviewNotesPanel.tsx`                    |

#### Cross-org verification (SiteSuperAdmin)

| data-testid                           | Element                     | Plik                                       |
| ------------------------------------- | --------------------------- | ------------------------------------------ |
| `cross-org-verification-page`         | Lista cross-org kolejki org | `verification/organizations/page.tsx`      |
| `cross-org-verification-search-input` | Wyszukiwarka cross-org      | `verification/organizations/page.tsx`      |
| `cross-org-verification-detail-page`  | Detal ćwiczenia w cross-org | `verification/organizations/[id]/page.tsx` |
| `cross-org-verification-back-btn`     | Powrót z detalu cross-org   | `verification/organizations/[id]/page.tsx` |

#### Inline Editing Components (NEW)

| data-testid                            | Element                     | Plik                       |
| -------------------------------------- | --------------------------- | -------------------------- |
| `verification-details-panel`           | Panel szczegółów ćwiczenia  | `ExerciseDetailsPanel.tsx` |
| `verification-details-name`            | Inline edit: Nazwa          | `ExerciseDetailsPanel.tsx` |
| `verification-details-type`            | Inline select: Typ          | `ExerciseDetailsPanel.tsx` |
| `verification-details-side`            | Inline select: Strona       | `ExerciseDetailsPanel.tsx` |
| `verification-details-sets`            | Clickable stat: Serie       | `ExerciseDetailsPanel.tsx` |
| `verification-details-reps`            | Clickable stat: Powtórzenia | `ExerciseDetailsPanel.tsx` |
| `verification-details-duration`        | Clickable stat: Czas        | `ExerciseDetailsPanel.tsx` |
| `verification-details-rest`            | Inline edit: Przerwa        | `ExerciseDetailsPanel.tsx` |
| `verification-details-tempo`           | Inline edit: Tempo          | `ExerciseDetailsPanel.tsx` |
| `verification-details-audiocue`        | Inline edit: Audio cue      | `ExerciseDetailsPanel.tsx` |
| `verification-details-media-toggle`    | Toggle: Media               | `ExerciseDetailsPanel.tsx` |
| `verification-details-advanced-toggle` | Toggle: Zaawansowane        | `ExerciseDetailsPanel.tsx` |

### 16. Smart Validation (common-completion-, ghost-field-, smart-accordion-)

#### Completion Bar

| data-testid                     | Element                              | Plik                |
| ------------------------------- | ------------------------------------ | ------------------- |
| `common-completion-bar`         | Pasek postępu wypełnienia formularza | `CompletionBar.tsx` |
| `common-completion-bar-tooltip` | Tooltip z listą brakujących pól      | `CompletionBar.tsx` |

#### Ghost Fields (AI Trigger)

| data-testid                          | Element                                 | Plik                       |
| ------------------------------------ | --------------------------------------- | -------------------------- |
| `ghost-field-description`            | GhostField dla opisu                    | `GhostField.tsx`           |
| `ghost-field-description-manual-btn` | Przycisk ręcznego dodania opisu         | `GhostField.tsx`           |
| `ghost-field-media`                  | GhostField dla mediów                   | `GhostField.tsx`           |
| `ghost-field-media-manual-btn`       | Przycisk ręcznego dodania mediów        | `GhostField.tsx`           |
| `ghost-field-tags`                   | GhostField dla tagów                    | `GhostField.tsx`           |
| `ghost-field-tags-manual-btn`        | Przycisk ręcznego dodania tagów         | `GhostField.tsx`           |
| `exercise-ghost-description`         | GhostField opisu w CreateExerciseWizard | `CreateExerciseWizard.tsx` |
| `exercise-ghost-tags`                | GhostField tagów w CreateExerciseWizard | `CreateExerciseWizard.tsx` |

#### Smart Accordion (No-Noise Policy)

| data-testid                               | Element                    | Plik                       |
| ----------------------------------------- | -------------------------- | -------------------------- |
| `exercise-create-media-accordion`         | SmartAccordion dla mediów  | `CreateExerciseWizard.tsx` |
| `exercise-create-media-accordion-trigger` | Trigger akordeon mediów    | `CreateExerciseWizard.tsx` |
| `exercise-create-media-accordion-badge`   | Badge braków mediów        | `CreateExerciseWizard.tsx` |
| `exercise-create-notes-accordion`         | SmartAccordion dla notatek | `CreateExerciseWizard.tsx` |
| `exercise-create-notes-accordion-trigger` | Trigger akordeon notatek   | `CreateExerciseWizard.tsx` |
| `exercise-create-notes-accordion-badge`   | Badge braków notatek       | `CreateExerciseWizard.tsx` |

#### Footer Buttons (Draft vs Publish)

| data-testid                      | Element                     | Plik                       |
| -------------------------------- | --------------------------- | -------------------------- |
| `exercise-create-cancel-btn`     | Przycisk anulowania         | `CreateExerciseWizard.tsx` |
| `exercise-create-save-draft-btn` | Zapisz szkic (aktywny 40%+) | `CreateExerciseWizard.tsx` |
| `exercise-create-publish-btn`    | Opublikuj (aktywny 100%)    | `CreateExerciseWizard.tsx` |

### 17. Wspólne komponenty (common-)

| data-testid                         | Element                | Plik                     |
| ----------------------------------- | ---------------------- | ------------------------ |
| `common-confirm-dialog`             | Dialog potwierdzenia   | `ConfirmDialog.tsx`      |
| `common-confirm-dialog-title`       | Tytuł dialogu          | `ConfirmDialog.tsx`      |
| `common-confirm-dialog-confirm-btn` | Przycisk potwierdzenia | `ConfirmDialog.tsx`      |
| `common-confirm-dialog-cancel-btn`  | Przycisk anulowania    | `ConfirmDialog.tsx`      |
| `common-search-input`               | Pole wyszukiwania      | `SearchInput.tsx`        |
| `common-search-clear-btn`           | Wyczyść wyszukiwanie   | `SearchInput.tsx`        |
| `common-empty-state`                | Stan pusty             | `EmptyState.tsx`         |
| `common-empty-state-action-btn`     | Akcja stanu pustego    | `EmptyState.tsx`         |
| `common-file-upload`                | Upload pliku           | `FileUpload.tsx`         |
| `common-file-upload-input`          | Input pliku            | `FileUpload.tsx`         |
| `common-feedback-btn`               | Przycisk opinii        | `FeedbackButton.tsx`     |
| `common-feedback-dialog`            | Dialog opinii          | `FeedbackDialog.tsx`     |
| `common-feedback-input`             | Treść opinii           | `FeedbackDialog.tsx`     |
| `common-feedback-submit-btn`        | Wyślij opinię          | `FeedbackDialog.tsx`     |
| `common-limit-warning`              | Ostrzeżenie limitu     | `LimitWarning.tsx`       |
| `common-limit-reached-dialog`       | Dialog limitu          | `LimitReachedDialog.tsx` |
| `common-limit-reached-upgrade-btn`  | Ulepsz plan            | `LimitReachedDialog.tsx` |
| `common-stats-{type}`               | Karta statystyk        | `StatsCard.tsx`          |
| `common-loading-state`              | Stan ładowania         | `LoadingState.tsx`       |

---

## Usuwanie data-testid w produkcji

Atrybuty `data-testid` są automatycznie usuwane z buildu produkcyjnego dzięki konfiguracji w `next.config.ts`:

```typescript
const nextConfig: NextConfig = {
  compiler: {
    reactRemoveProperties: process.env.NODE_ENV === 'production' ? { properties: ['^data-testid$'] } : false,
  },
};
```

---

## Dobre praktyki

1. **Dynamiczne ID** - Dla elementów list używaj wzorca `{prefix}-{id}`:

   ```tsx
   data-testid={`exercise-card-${exercise.id}`}
   ```

2. **Hierarchia** - Menu items powinny mieć prefix rodzica:

   ```tsx
   data-testid={`exercise-card-${id}-edit-btn`}
   ```

3. **Unikaj duplikatów** - Każdy `data-testid` powinien być unikalny na stronie

4. **Stabilność** - Używaj stabilnych identyfikatorów (ID z bazy), nie indeksów tablicy

---

## Rozszerzanie mapy

Przy dodawaniu nowych komponentów:

1. Użyj odpowiedniego prefiksu modułu
2. Dodaj `data-testid` do interaktywnych elementów
3. Zaktualizuj tę dokumentację
4. Sprawdź unikalność identyfikatorów

| `patient-detail-premium-btn` | Aktywuj Premium w nagłówku karty | `patients/[id]/page.tsx` |
| `patient-detail-remove-from-list-btn` | Odepnij ode mnie (menu) | `patients/[id]/page.tsx` |

### Design system v4 (SPEC-029) — nowe identyfikatory

| data-testid                                                                                      | Element                                     | Plik                                               |
| ------------------------------------------------------------------------------------------------ | ------------------------------------------- | -------------------------------------------------- |
| `set-search-clear-btn`, `set-filter-reset-btn`, `set-tags-clear-btn`, `set-tag-filter-clear-btn` | Czyszczenie wyszukiwania i filtrów zestawów | `exercise-sets/page.tsx`                           |
| `exercise-tags-add-btn`, `exercise-tags-tab-tags`, `exercise-tags-tab-categories`                | Tagi i kategorie                            | `exercises/tags/page.tsx`                          |
| `appointments-notify-btn`                                                                        | Powiadom mnie (wizyty)                      | `features/appointments/AppointmentsComingSoon.tsx` |
| `finances-invite-now-btn`, `finances-payouts-back-btn`                                           | Finanse                                     | `finances/**`                                      |
| `import-step-{id}-btn`, `import-back-btn`                                                        | Kroki i powrót importu                      | `import/page.tsx`                                  |
| `patient-detail-not-found-back-btn`, `patient-detail-email-link`, `patient-detail-phone-link`    | Karta pacjenta                              | `patients/[id]/page.tsx`                           |
| `clinical-notes-editor-close-btn`                                                                | Zamknij edytor notatki                      | `ClinicalNotesList.tsx`                            |
