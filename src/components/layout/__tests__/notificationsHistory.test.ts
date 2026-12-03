import { describe, expect, it } from 'vitest';

import {
  mergeNotificationsHistory,
  NOTIFICATIONS_HISTORY_LIMIT,
  NOTIFICATIONS_HISTORY_MAX_AGE_MS,
  parseNotificationsHistory,
  readNotifications,
  sameNotificationsHistory,
  type NotificationHistoryEntry,
} from '../notificationsHistory';

const DAY = 24 * 60 * 60 * 1000;
const NOW = Date.UTC(2026, 11, 3, 12);

function entry(key: string, at: number, text = key, active = false): NotificationHistoryEntry {
  return { key, text, href: '/wsparcie', at, active };
}

describe('notificationsHistory', () => {
  it('keeps a notification after it stops being active, so the bell can show it greyed out', () => {
    const active = [{ key: 'support', text: 'Wiadomość od zespołu FiziYo', href: '/wsparcie' }];
    const history = mergeNotificationsHistory([], active, NOW);
    expect(readNotifications(history)).toEqual([]);

    const later = mergeNotificationsHistory(history, [], NOW + 1000);
    expect(readNotifications(later)).toEqual([{ ...active[0], at: NOW, active: false }]);
  });

  it('keeps one line per notification: same text keeps its arrival time, new text is a new arrival', () => {
    const stored = [entry('release:1', NOW - DAY, 'stary', true)];
    expect(mergeNotificationsHistory(stored, [{ key: 'release:1', text: 'stary', href: '/wsparcie' }], NOW)).toEqual(
      stored
    );
    expect(mergeNotificationsHistory(stored, [{ key: 'release:1', text: 'nowy', href: '/settings' }], NOW)).toEqual([
      { key: 'release:1', text: 'nowy', href: '/settings', at: NOW, active: true },
    ]);
  });

  it('gives a new time to a notification that comes back after being read, e.g. another team reply', () => {
    const read = [entry('support', NOW - DAY, 'Wiadomość od zespołu FiziYo')];
    const again = mergeNotificationsHistory(read, [{ key: 'support', text: read[0].text, href: read[0].href }], NOW);
    expect(again).toEqual([{ ...read[0], at: NOW, active: true }]);
  });

  it('never prunes a notification that is still active', () => {
    const old = entry('patient:1', NOW - NOTIFICATIONS_HISTORY_MAX_AGE_MS - DAY, 'patient:1', true);
    const active = [{ key: old.key, text: old.text, href: old.href }];
    expect(mergeNotificationsHistory([old], active, NOW)).toEqual([old]);
  });

  it('drops entries older than the retention window and caps the list, newest first', () => {
    const old = entry('old', NOW - NOTIFICATIONS_HISTORY_MAX_AGE_MS - 1);
    const many = Array.from({ length: NOTIFICATIONS_HISTORY_LIMIT + 5 }, (_, i) => entry(`k${i}`, NOW - i * 1000));
    const history = mergeNotificationsHistory([old, ...many], [], NOW);

    expect(history).toHaveLength(NOTIFICATIONS_HISTORY_LIMIT);
    expect(history[0].key).toBe('k0');
    expect(history.some((e) => e.key === 'old')).toBe(false);
  });

  it('ignores broken storage and links that would leave the portal', () => {
    expect(parseNotificationsHistory('nie json')).toEqual([]);
    expect(
      parseNotificationsHistory(
        JSON.stringify([
          entry('ok', NOW),
          { ...entry('ext', NOW), href: 'https://example.com' },
          { ...entry('proto', NOW), href: '//example.com' },
          { key: 'bez-czasu', text: 'x', href: '/x' },
        ])
      ).map((e) => e.key)
    ).toEqual(['ok']);
  });

  it('detects when nothing changed, so storage is not rewritten on every poll', () => {
    const a = [entry('a', NOW)];
    expect(sameNotificationsHistory(a, [entry('a', NOW)])).toBe(true);
    expect(sameNotificationsHistory(a, [entry('a', NOW, 'inny tekst')])).toBe(false);
  });
});
