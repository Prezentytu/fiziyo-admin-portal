import { NOTIFICATIONS_HISTORY_KEY_PREFIX } from '@/lib/auth/userBrowserState';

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
  return `${NOTIFICATIONS_HISTORY_KEY_PREFIX}${scope}`;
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

/** Źródło wpisu to część klucza przed pierwszym dwukropkiem: `release`, `support`, `appointments`, `duplicate`, `patient`. */
export function notificationSource(key: string): string {
  return key.split(':', 1)[0];
}

/**
 * Dopisuje nowe aktywne powiadomienia, usuwa stare i przycina przeczytane do limitu; najnowsze pierwsze.
 * Wpis zachowuje czas pojawienia się, dopóki jest aktywny z tą samą treścią; nowa treść albo powrót
 * po przeczytaniu (np. kolejna odpowiedź zespołu) dostaje nowy czas.
 * Wpis źródła spoza `loadedSources` (jeszcze się ładuje albo zapytanie padło) zostaje bez zmian,
 * więc chwilowy brak danych z API niczego nie oznacza jako przeczytane. Bez `loadedSources` wszystkie są wczytane.
 * Aktywnych nie przycinamy ani wiekiem, ani limitem.
 */
export function mergeNotificationsHistory(
  stored: readonly NotificationHistoryEntry[],
  active: readonly NotificationEntry[],
  now: number,
  loadedSources?: ReadonlySet<string>
): NotificationHistoryEntry[] {
  const isLoaded = (key: string) => !loadedSources || loadedSources.has(notificationSource(key));
  const byKey = new Map(stored.map((entry) => [entry.key, isLoaded(entry.key) ? { ...entry, active: false } : entry]));
  for (const entry of active) {
    const previous = stored.find((item) => item.key === entry.key);
    const continues = previous?.active === true && previous.text === entry.text;
    byKey.set(entry.key, { ...entry, at: continues ? previous.at : now, active: true });
  }
  let readLeft = NOTIFICATIONS_HISTORY_LIMIT;
  return [...byKey.values()]
    .filter((entry) => entry.active || now - entry.at <= NOTIFICATIONS_HISTORY_MAX_AGE_MS)
    .sort((a, b) => b.at - a.at)
    .filter((entry) => entry.active || readLeft-- > 0);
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
