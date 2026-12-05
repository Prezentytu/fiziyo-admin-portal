'use client';

import { useEffect, useState } from 'react';

import { isNewDeployment, parseDeploymentId, readClientDeploymentId } from './utils/deploymentCheck';

export const VERSION_URL = '/api/version';
export const CHECK_INTERVAL_MS = 5 * 60_000;
export const MIN_CHECK_GAP_MS = 60_000;

/**
 * True once the portal has a newer deployment than this tab. Client-side navigation already reloads on a
 * mismatch (`deploymentId` in next.config.ts); this covers a tab that stays on one screen, e.g. the chat.
 *
 * Holds at most one timer, one listener and one request; checks only while the tab is visible and stops
 * for good after the first positive answer.
 */
export function useNewDeploymentAvailable(): boolean {
  const [available, setAvailable] = useState(false);

  useEffect(() => {
    const clientId = readClientDeploymentId();
    if (!clientId) return;

    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | null = null;
    let lastCheckAt = Date.now();

    const clearTimer = () => {
      clearTimeout(timer);
      timer = undefined;
    };

    const stop = () => {
      stopped = true;
      clearTimer();
      controller?.abort();
      controller = null;
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };

    const schedule = () => {
      clearTimer();
      if (!stopped && document.visibilityState === 'visible') {
        timer = setTimeout(() => void check(), CHECK_INTERVAL_MS);
      }
    };

    const check = async () => {
      timer = undefined;
      if (stopped || controller) return;
      const current = new AbortController();
      controller = current;
      lastCheckAt = Date.now();
      let serverId: string | null = null;
      try {
        const response = await fetch(VERSION_URL, { cache: 'no-store', signal: current.signal });
        if (response.ok) {
          serverId = parseDeploymentId(await response.json());
        } else {
          await response.body?.cancel();
        }
      } catch {
        // Offline, aborted or not JSON: try again at the next interval.
      } finally {
        if (controller === current) controller = null;
      }
      if (stopped) return;
      if (isNewDeployment(clientId, serverId)) {
        stop();
        setAvailable(true);
        return;
      }
      schedule();
    };

    function onVisibilityChange() {
      if (document.visibilityState !== 'visible') {
        clearTimer();
        return;
      }
      if (Date.now() - lastCheckAt >= MIN_CHECK_GAP_MS) {
        void check();
      } else {
        schedule();
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange);
    schedule();
    return stop;
  }, []);

  return available;
}
