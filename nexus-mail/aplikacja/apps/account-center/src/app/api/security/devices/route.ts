import { securityRoute } from '../../../../server/handlers';

export const dynamic = 'force-dynamic';

export function GET(request: Request) {
  return securityRoute(request, '');
}
