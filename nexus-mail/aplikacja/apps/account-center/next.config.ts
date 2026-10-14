import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';
import { BASE_PATH } from './src/base-path';

const config: NextConfig = {
  // Container images build a self-contained server (`NEXT_OUTPUT=standalone`); `next start` otherwise.
  ...(process.env['NEXT_OUTPUT'] === 'standalone' ? { output: 'standalone' as const } : {}),
  outputFileTracingRoot: fileURLToPath(new URL('../../', import.meta.url)),
  basePath: BASE_PATH,
  poweredByHeader: false,
  reactStrictMode: true,
  transpilePackages: ['@nexus-mail/design-system', '@nexus-mail/i18n', '@nexus-mail/bff'],
  serverExternalPackages: ['ioredis'],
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
