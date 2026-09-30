import type { NextConfig } from 'next';

const config: NextConfig = {
  poweredByHeader: false,
  reactStrictMode: true,
  // JMAP URLs from the session (`/jmap/`, `/jmap/eventsource/`) are proxied as they are.
  skipTrailingSlashRedirect: true,
  transpilePackages: [
    '@nexus-mail/design-system',
    '@nexus-mail/domain',
    '@nexus-mail/jmap-client',
    '@nexus-mail/sync',
  ],
  serverExternalPackages: ['jsdom', 'ioredis'],
  headers() {
    return Promise.resolve([
      {
        source: '/:path*',
        headers: [
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
        ],
      },
    ]);
  },
};

export default config;
