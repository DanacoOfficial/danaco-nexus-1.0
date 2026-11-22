// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
import { domainRoute } from '../../../../server/handlers';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ name: string }> };

export async function GET(request: Request, { params }: Context) {
  return domainRoute(request, (await params).name);
}

export async function DELETE(request: Request, { params }: Context) {
  return domainRoute(request, (await params).name);
}
