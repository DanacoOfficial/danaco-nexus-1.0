import { groupRoute } from '../../../server/handlers';

export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  return groupRoute(request);
}

export function POST(request: Request) {
  return groupRoute(request);
}
