import { domainRoute } from '../../../../server/handlers';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ name: string }> };

export async function GET(request: Request, { params }: Context) {
  return domainRoute(request, (await params).name);
}

export async function DELETE(request: Request, { params }: Context) {
  return domainRoute(request, (await params).name);
}
