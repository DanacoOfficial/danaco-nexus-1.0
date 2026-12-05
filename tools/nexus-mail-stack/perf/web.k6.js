// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           tools/nexus-mail-stack/perf/web.k6.js
// Responsibility:   Implements web.k6.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
// k6: latency of the public entry points under load (no session): webmail and Account Center sign-in
// pages, the admin portal, and the discovery and JWKS documents of the mail-token issuer (control plane).
// docker run --rm --network host -v "$PWD/perf:/perf" grafana/k6 run /perf/web.k6.js
import http from 'k6/http';
import { check } from 'k6';

const base = {
  web: __ENV.WEB_URL || 'http://127.0.0.1:13100',
  center: __ENV.CENTER_URL || 'http://127.0.0.1:13101',
  admin: __ENV.ADMIN_URL || 'http://127.0.0.1:13102',
  issuer: __ENV.MAIL_TOKEN_ISSUER || 'http://127.0.0.1:13002/mail-tokens',
};

export const options = {
  scenarios: {
    steady: { executor: 'constant-vus', vus: Number(__ENV.VUS || 20), duration: __ENV.DURATION || '30s' },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    'http_req_duration{endpoint:discovery}': ['p(95)<200'],
    'http_req_duration{endpoint:signed-out}': ['p(95)<500'],
  },
  summaryTrendStats: ['med', 'p(95)', 'max'],
};

export default function () {
  const responses = http.batch([
    ['GET', `${base.web}/signed-out`, null, { tags: { endpoint: 'signed-out' } }],
    ['GET', `${base.center}/signed-out`, null, { tags: { endpoint: 'signed-out' } }],
    ['GET', `${base.admin}/signed-out`, null, { tags: { endpoint: 'signed-out' } }],
    ['GET', `${base.issuer}/.well-known/openid-configuration`, null, { tags: { endpoint: 'discovery' } }],
    ['GET', `${base.issuer}/jwks`, null, { tags: { endpoint: 'discovery' } }],
  ]);
  for (const response of responses) check(response, { 'status 200': (r) => r.status === 200 });
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
