import type { NextConfig } from "next";
import bundleAnalyzer from "@next/bundle-analyzer";
import { buildAppVersionLabel, buildReleaseHeaders } from "./src/lib/release/build-identity";
import { buildIndexingHeaders } from "./src/lib/seo/indexing";
import packageJson from "./package.json";

const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
});

const nextConfig: NextConfig = {
  // Per-deployment id: an open tab reloads on the next navigation after a deploy instead of running old code.
  deploymentId: process.env.VERCEL_DEPLOYMENT_ID || undefined,
  env: {
    // Zgłoszenia podają ten tekst w „Wersja:” (src/services/feedbackService.ts).
    NEXT_PUBLIC_APP_VERSION: buildAppVersionLabel(process.env, packageJson.version),
  },
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.fiziyo.com", pathname: "/**" },
      { protocol: "https", hostname: "**.blob.core.windows.net", pathname: "/**" },
      { protocol: "https", hostname: "**.web.core.windows.net", pathname: "/**" },
      { protocol: "https", hostname: "**.azurefd.net", pathname: "/**" },
      { protocol: "https", hostname: "img.clerk.com", pathname: "/**" },
      { protocol: "https", hostname: "img.youtube.com", pathname: "/**" },
      { protocol: "https", hostname: "i.vimeocdn.com", pathname: "/video/**" },
      { protocol: "http", hostname: "localhost", pathname: "/**" },
    ],
  },
  compiler: {
    reactRemoveProperties:
      process.env.NODE_ENV === "production"
        ? { properties: ["^data-testid$"] }
        : false,
  },
  async headers() {
    return [
      ...buildReleaseHeaders(process.env),
      // Panel poza indeksem wyszukiwarek i AI; tylko logowanie i rejestracja na PROD.
      ...buildIndexingHeaders(),
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "X-XSS-Protection",
            value: "0",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(self), geolocation=()",
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/terms",
        destination: "https://fiziyo.pl/terms",
        permanent: true,
      },
      {
        source: "/privacy",
        destination: "https://fiziyo.pl/privacy",
        permanent: true,
      },
      {
        source: "/support",
        destination: "https://fiziyo.pl/support",
        permanent: true,
      },
    ];
  },
};

export default withBundleAnalyzer(nextConfig);
