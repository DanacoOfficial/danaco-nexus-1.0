import { groupRoute } from '../../../../server/handlers';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function PUT(request: Request, { params }: Context) {
  return groupRoute(request, (await params).id);
}

export async function DELETE(request: Request, { params }: Context) {
  return groupRoute(request, (await params).id);
}
