import { assistant } from '../../../../server/handlers';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ task: string }> },
): Promise<Response> {
  return assistant(request, (await params).task);
}
