'use client';

import { useEffect, useState } from 'react';

import { isVimeoUrl } from '@/utils/videoEmbed';

const VIMEO_OEMBED_URL = 'https://vimeo.com/api/oembed.json';
const POSTER_WIDTH = 640;

// Jedna prośba na film na całą sesję: ta sama karta wraca przy stronicowaniu i odświeżaniu listy.
const posterCache = new Map<string, Promise<string | null>>();

/**
 * Klatka z filmu Vimeo przez oEmbed (CORS otwarty, bez klucza). Film z ograniczeniem domen, które nie obejmuje
 * portalu, oddaje 403: wtedy null i karta zostaje przy ikonie filmu.
 */
export function fetchVimeoPosterUrl(videoUrl: string): Promise<string | null> {
  const cached = posterCache.get(videoUrl);
  if (cached) return cached;

  const params = new URLSearchParams({ url: videoUrl, width: String(POSTER_WIDTH) });
  const request = fetch(`${VIMEO_OEMBED_URL}?${params.toString()}`)
    .then((response) => (response.ok ? response.json() : null))
    .then((data: { thumbnail_url?: unknown } | null) =>
      typeof data?.thumbnail_url === 'string' && data.thumbnail_url.startsWith('https://')
        ? data.thumbnail_url
        : null
    )
    .catch(() => null);

  posterCache.set(videoUrl, request);
  return request;
}

/** Tylko dla testów: czyści pamięć klatek między przypadkami. */
export function resetVimeoPosterCache() {
  posterCache.clear();
}

/** Klatka z Vimeo, gdy karta nie ma zdjęcia; `undefined`, dopóki nie przyjdzie albo gdy film to nie Vimeo. */
export function useVimeoPosterUrl(videoUrl: string | null | undefined, enabled: boolean): string | undefined {
  const target = enabled && videoUrl && isVimeoUrl(videoUrl) ? videoUrl : null;
  const [poster, setPoster] = useState<{ url: string; poster: string | null } | null>(null);

  useEffect(() => {
    if (!target) return;
    let cancelled = false;
    void fetchVimeoPosterUrl(target).then((posterUrl) => {
      if (!cancelled) setPoster({ url: target, poster: posterUrl });
    });
    return () => {
      cancelled = true;
    };
  }, [target]);

  return target && poster?.url === target ? (poster.poster ?? undefined) : undefined;
}
