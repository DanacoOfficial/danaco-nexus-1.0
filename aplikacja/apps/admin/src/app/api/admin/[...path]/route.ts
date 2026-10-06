import { admin } from '../../../../server/handlers';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };

async function handle(request: Request, { params }: Context): Promise<Response> {
  return admin(request, (await params).path.join('/'));
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
