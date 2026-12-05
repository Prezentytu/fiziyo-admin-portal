import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { CHECK_INTERVAL_MS, MIN_CHECK_GAP_MS, useNewDeploymentAvailable } from '../useNewDeploymentAvailable';

const fetchMock = vi.fn();
let visibility: DocumentVisibilityState = 'visible';

function answer(deploymentId: string | null) {
  return Promise.resolve(new Response(JSON.stringify({ deploymentId }), { status: 200 }));
}

function setVisibility(state: DocumentVisibilityState) {
  visibility = state;
  document.dispatchEvent(new Event('visibilitychange'));
}

async function flush() {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(0);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  visibility = 'visible';
  vi.spyOn(document, 'visibilityState', 'get').mockImplementation(() => visibility);
  vi.stubGlobal('fetch', fetchMock);
  fetchMock.mockReset();
  document.documentElement.dataset.dplId = 'dpl_old';
});

afterEach(() => {
  delete document.documentElement.dataset.dplId;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('useNewDeploymentAvailable', () => {
  it('does nothing without a deployment id on <html> (local dev)', async () => {
    delete document.documentElement.dataset.dplId;
    const addListener = vi.spyOn(document, 'addEventListener');
    renderHook(() => useNewDeploymentAvailable());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS * 3);
    });

    expect(fetchMock).not.toHaveBeenCalled();
    expect(addListener).not.toHaveBeenCalledWith('visibilitychange', expect.any(Function));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('checks once per interval and keeps a single timer while the deployment is the same', async () => {
    fetchMock.mockImplementation(() => answer('dpl_old'));
    const { result } = renderHook(() => useNewDeploymentAvailable());
    expect(fetchMock).not.toHaveBeenCalled();

    for (let round = 1; round <= 3; round++) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS);
      });
      expect(fetchMock).toHaveBeenCalledTimes(round);
      expect(vi.getTimerCount()).toBe(1);
    }
    expect(result.current).toBe(false);
  });

  it('does not check while the tab is hidden and checks on return after the gap', async () => {
    fetchMock.mockImplementation(() => answer('dpl_old'));
    renderHook(() => useNewDeploymentAvailable());

    act(() => setVisibility('hidden'));
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS * 4);
    });
    expect(fetchMock).not.toHaveBeenCalled();

    act(() => setVisibility('visible'));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('does not check on a quick return to the tab', async () => {
    fetchMock.mockImplementation(() => answer('dpl_old'));
    renderHook(() => useNewDeploymentAvailable());

    act(() => setVisibility('hidden'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MIN_CHECK_GAP_MS / 2);
    });
    act(() => setVisibility('visible'));
    await flush();

    expect(fetchMock).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(1);
  });

  it('never runs two requests at once', async () => {
    let release: (value: Response) => void = () => undefined;
    fetchMock.mockImplementation(() => new Promise<Response>((resolve) => (release = resolve)));
    renderHook(() => useNewDeploymentAvailable());

    act(() => setVisibility('hidden'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MIN_CHECK_GAP_MS);
    });
    act(() => setVisibility('visible'));
    act(() => setVisibility('hidden'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(MIN_CHECK_GAP_MS);
    });
    act(() => setVisibility('visible'));
    await flush();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    await act(async () => {
      release(new Response(JSON.stringify({ deploymentId: 'dpl_old' }), { status: 200 }));
      await vi.advanceTimersByTimeAsync(0);
    });
    expect(vi.getTimerCount()).toBe(1);
  });

  it('reports a new deployment once and then stops checking for good', async () => {
    fetchMock.mockImplementation(() => answer('dpl_new'));
    const removeListener = vi.spyOn(document, 'removeEventListener');
    const { result } = renderHook(() => useNewDeploymentAvailable());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS);
    });

    expect(result.current).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(removeListener).toHaveBeenCalledWith('visibilitychange', expect.any(Function));

    act(() => setVisibility('hidden'));
    act(() => setVisibility('visible'));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS * 3);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('keeps checking after a failed request', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('offline')).mockImplementation(() => answer('dpl_new'));
    const { result } = renderHook(() => useNewDeploymentAvailable());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS);
    });
    expect(result.current).toBe(false);
    expect(vi.getTimerCount()).toBe(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS);
    });
    expect(result.current).toBe(true);
  });

  it('cleans up on unmount: aborts the request, drops the timer and the listener', async () => {
    let signal: AbortSignal | undefined;
    fetchMock.mockImplementation((_url: string, init: RequestInit) => {
      signal = init.signal ?? undefined;
      return new Promise<Response>(() => undefined);
    });
    const removeListener = vi.spyOn(document, 'removeEventListener');
    const { unmount } = renderHook(() => useNewDeploymentAvailable());

    await act(async () => {
      await vi.advanceTimersByTimeAsync(CHECK_INTERVAL_MS);
    });
    unmount();

    expect(signal?.aborted).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(removeListener).toHaveBeenCalledWith('visibilitychange', expect.any(Function));
  });
});
