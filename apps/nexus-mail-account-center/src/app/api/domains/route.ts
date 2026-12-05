// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import { domainRoute } from '../../../server/handlers';

export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  return domainRoute(request);
}

export function POST(request: Request) {
  return domainRoute(request);
}
