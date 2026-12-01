'use client';

import { useState } from 'react';

/**
 * Release item screenshot. When the image cannot be loaded (e.g. Ops entered the URL before the portal
 * deploy that serves the file), the screenshot is hidden instead of showing a broken image.
 */
export function ReleaseNoteScreenshot({ url, alt, testId }: Readonly<{ url: string; alt: string; testId: string }>) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  if (failedUrl === url) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element -- Ops may point at any https host, outside next/image remotePatterns
    <img
      src={url}
      alt={alt}
      loading="lazy"
      onError={() => setFailedUrl(url)}
      className="mt-1 w-full max-w-2xl rounded-xl border border-separator"
      data-testid={testId}
    />
  );
}
