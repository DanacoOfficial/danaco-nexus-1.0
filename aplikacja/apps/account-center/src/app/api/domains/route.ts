import { domainRoute } from '../../../server/handlers';

export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  return domainRoute(request);
}

export function POST(request: Request) {
  return domainRoute(request);
}
