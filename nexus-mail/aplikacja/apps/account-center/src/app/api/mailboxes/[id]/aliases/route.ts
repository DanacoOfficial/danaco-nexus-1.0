import { aliases } from '../../../../../server/handlers';

export const dynamic = 'force-dynamic';

export async function PUT(request: Request, { params }: { params: Promise<{ id: string }> }) {
  return aliases(request, (await params).id);
}
