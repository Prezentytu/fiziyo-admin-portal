import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { fetchVimeoPosterUrl, resetVimeoPosterCache, useVimeoPosterUrl } from './useVimeoPosterUrl';

const POSTER = 'https://i.vimeocdn.com/video/2218642626-abc-d_640?region=us';
const fetchMock = vi.fn();

function okResponse(body: unknown) {
  return { ok: true, json: async () => body } as Response;
}

describe('useVimeoPosterUrl', () => {
  beforeEach(() => {
    resetVimeoPosterCache();
    fetchMock.mockReset();
    vi.stubGlobal('fetch', fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('pyta oEmbed o klatkę 640 px dla linku Vimeo', async () => {
    fetchMock.mockResolvedValue(okResponse({ thumbnail_url: POSTER }));

    const { result } = renderHook(() => useVimeoPosterUrl('https://vimeo.com/1240770958', true));

    await waitFor(() => expect(result.current).toBe(POSTER));
    const requested = new URL(fetchMock.mock.calls[0][0] as string);
    expect(requested.origin + requested.pathname).toBe('https://vimeo.com/api/oembed.json');
    expect(requested.searchParams.get('url')).toBe('https://vimeo.com/1240770958');
    expect(requested.searchParams.get('width')).toBe('640');
  });

  it('film z ograniczeniem domen (403) zostaje bez klatki', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 403 } as Response);

    await expect(fetchVimeoPosterUrl('https://vimeo.com/1235998603')).resolves.toBeNull();
  });

  it('nie przyjmuje klatki spoza https', async () => {
    fetchMock.mockResolvedValue(okResponse({ thumbnail_url: 'javascript:alert(1)' }));

    await expect(fetchVimeoPosterUrl('https://vimeo.com/1')).resolves.toBeNull();
  });

  it('ten sam film pyta Vimeo raz na sesję', async () => {
    fetchMock.mockResolvedValue(okResponse({ thumbnail_url: POSTER }));

    await Promise.all([fetchVimeoPosterUrl('https://vimeo.com/2'), fetchVimeoPosterUrl('https://vimeo.com/2')]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('nie pyta, gdy karta ma zdjęcie albo film nie jest z Vimeo', () => {
    renderHook(() => useVimeoPosterUrl('https://vimeo.com/3', false));
    renderHook(() => useVimeoPosterUrl('https://www.youtube.com/watch?v=7rnlAVhAK-8', true));
    renderHook(() => useVimeoPosterUrl(undefined, true));

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
