// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           apps/nexus-mail-web/src/app/book/[slug]/page.tsx
// Responsibility:   Implements page.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { headers } from 'next/headers';
import { BookingPage } from '../../../components/booking/booking-page';
import { localeFromLanguage } from '../../../i18n/messages';

export const dynamic = 'force-dynamic';

export default async function Booking({ params }: { params: Promise<{ slug: string }> }) {
  const locale = localeFromLanguage((await headers()).get('accept-language'));
  return <BookingPage slug={(await params).slug} locale={locale} />;
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
