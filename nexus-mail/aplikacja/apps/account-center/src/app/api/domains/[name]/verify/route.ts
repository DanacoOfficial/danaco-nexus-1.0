import { domainRoute } from '../../../../../server/handlers';

export const dynamic = 'force-dynamic';

export async function POST(request: Request, { params }: { params: Promise<{ name: string }> }) {
  return domainRoute(request, (await params).name, true);
}
