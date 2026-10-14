import { headers } from 'next/headers';
import { BookingPage } from '../../../components/booking/booking-page';
import { localeFromLanguage } from '../../../i18n/messages';

export const dynamic = 'force-dynamic';

export default async function Booking({ params }: { params: Promise<{ slug: string }> }) {
  const locale = localeFromLanguage((await headers()).get('accept-language'));
  return <BookingPage slug={(await params).slug} locale={locale} />;
}
