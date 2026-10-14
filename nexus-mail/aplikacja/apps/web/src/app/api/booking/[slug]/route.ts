import { bookingBook, bookingSlotsOf } from '../../../../server/handlers';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return bookingSlotsOf(request, (await params).slug);
}

export async function POST(
  request: Request,
  { params }: { params: Promise<{ slug: string }> },
): Promise<Response> {
  return bookingBook(request, (await params).slug);
}
