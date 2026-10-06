import { securityRoute } from '../../../../../server/handlers';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function DELETE(request: Request, { params }: Context) {
  return securityRoute(request, (await params).id);
}
