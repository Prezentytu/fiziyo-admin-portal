/**
 * Historia dzwonka: aktywne powiadomienie zapisujemy w przeglądarce, żeby po przeczytaniu nie znikało,
 * tylko zostawało na szaro w sekcji „Wcześniej” (jedna linijka, link do miejsca, którego dotyczyło).
 */

export interface NotificationEntry {
  /** Stały klucz źródła, np. `release:<id>`, `patient:<id>`; to samo powiadomienie nadpisuje swój wpis. */
  key: string;
  text: string;
  href: string;
}

export interface NotificationHistoryEntry extends NotificationEntry {
  /** Kiedy powiadomienie pojawiło się (ms od epoki). */
  at: number;
  /** Czy przy ostatnim zapisie było aktywne; powrót po przeczytaniu to nowe powiadomienie z nowym czasem. */
  active: boolean;
}

export const NOTIFICATIONS_HISTORY_LIMIT = 10;
export const NOTIFICATIONS_HISTORY_MAX_AGE_MS = 30 * 24 * 60 * 60 * 1000;

export function notificationsHistoryStorageKey(scope: string): string {
  return `fiziyo:notifications-history:${scope}`;
}

function isHistoryEntry(value: unknown): value is NotificationHistoryEntry {
  if (typeof value !== 'object' || value === null) return false;
  const entry = value as Record<string, unknown>;
  return (
    typeof entry.key === 'string' &&
    typeof entry.text === 'string' &&
    typeof entry.href === 'string' &&
    // Tylko ścieżki portalu: wpis z localStorage nigdy nie staje się linkiem na zewnątrz.
    entry.href.startsWith('/') &&
    !entry.href.startsWith('//') &&
    typeof entry.at === 'number' &&
    Number.isFinite(entry.at) &&
    typeof entry.active === 'boolean'
  );
}

export function parseNotificationsHistory(raw: string | null): NotificationHistoryEntry[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isHistoryEntry) : [];
  } catch {
    return [];
  }
}

/**
 * Dopisuje nowe aktywne powiadomienia, usuwa stare i przycina do limitu; najnowsze pierwsze.
 * Wpis zachowuje czas pojawienia się, dopóki jest aktywny z tą samą treścią; nowa treść albo powrót
 * po przeczytaniu (np. kolejna odpowiedź zespołu) dostaje nowy czas.
 * Wpisy nieaktywne zostają bez zmian, więc chwilowy brak danych z API niczego nie kasuje.
 */
export function mergeNotificationsHistory(
  stored: readonly NotificationHistoryEntry[],
  active: readonly NotificationEntry[],
  now: number
): NotificationHistoryEntry[] {
  const byKey = new Map(stored.map((entry) => [entry.key, { ...entry, active: false }]));
  const activeKeys = new Set<string>();
  for (const entry of active) {
    activeKeys.add(entry.key);
    const previous = stored.find((item) => item.key === entry.key);
    const continues = previous?.active === true && previous.text === entry.text;
    byKey.set(entry.key, { ...entry, at: continues ? previous.at : now, active: true });
  }
  return [...byKey.values()]
    .filter((entry) => activeKeys.has(entry.key) || now - entry.at <= NOTIFICATIONS_HISTORY_MAX_AGE_MS)
    .sort((a, b) => b.at - a.at)
    .slice(0, NOTIFICATIONS_HISTORY_LIMIT + activeKeys.size);
}

/** Przeczytane = w historii, ale już nieaktywne; pokazujemy co najwyżej limit. */
export function readNotifications(history: readonly NotificationHistoryEntry[]): NotificationHistoryEntry[] {
  return history.filter((entry) => !entry.active).slice(0, NOTIFICATIONS_HISTORY_LIMIT);
}

/** Zapis tylko przy zmianie — bez tego każdy odczyt API pisałby do localStorage. */
export function sameNotificationsHistory(
  a: readonly NotificationHistoryEntry[],
  b: readonly NotificationHistoryEntry[]
): boolean {
  return (
    a.length === b.length &&
    a.every(
      (entry, i) =>
        entry.key === b[i].key &&
        entry.text === b[i].text &&
        entry.href === b[i].href &&
        entry.at === b[i].at &&
        entry.active === b[i].active
    )
  );
}

const SHORT_DATE = new Intl.DateTimeFormat('pl-PL', { day: 'numeric', month: 'short', timeZone: 'Europe/Warsaw' });
const TIME = new Intl.DateTimeFormat('pl-PL', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Warsaw' });

/** „14:05” dla dzisiejszych, „2 gru” dla starszych. */
export function formatNotificationTime(at: number, now: number): string {
  const sameDay = SHORT_DATE.format(at) === SHORT_DATE.format(now);
  return sameDay ? TIME.format(at) : SHORT_DATE.format(at);
}
