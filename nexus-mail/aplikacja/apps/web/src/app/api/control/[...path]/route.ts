import { control } from '../../../../server/handlers';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };

async function handle(request: Request, context: Context): Promise<Response> {
  return control(request, (await context.params).path.join('/'));
}

export const GET = handle;
export const POST = handle;
export const PUT = handle;
export const DELETE = handle;
