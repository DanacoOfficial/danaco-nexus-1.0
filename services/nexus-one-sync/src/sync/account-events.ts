// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/sync/account-events.ts
// Responsibility:   Implements account-events.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { z } from 'zod';

/** Plan codes of the accounts contract (`KodPlanu`). */
const planCode = z.enum(['free', 'standard', 'premium', 'professional', 'ultra', 'bez_limitu']);

const common = {
  id: z.uuid(),
  sub: z.uuid(),
  // Not interpreted here, so not checked for its format: Home treats 422 as a permanent refusal and stops
  // retrying, and an account whose data must go cannot depend on how Home writes a timestamp.
  czas: z.string().min(1),
};

/**
 * Event of an account that Nexus Home sends to an application (`ZdarzenieKonta` of the accounts contract,
 * `POST /wewnetrzne/zdarzenia-konta`): the account was deleted, or 30 days without payment passed and the
 * data beyond the free plan are to be deleted. The second event carries the target plan and its limits.
 */
export const accountEventSchema = z.discriminatedUnion('zdarzenie', [
  z.object({ ...common, zdarzenie: z.literal('konto_usuniete') }),
  z.object({
    ...common,
    zdarzenie: z.literal('dane_ponad_plan_do_usuniecia'),
    plan_docelowy: planCode,
    limity: z.object({
      przestrzen_mb: z.number().int().min(0),
      zadania_rownolegle: z.number().int().min(0),
    }),
  }),
]);

export type AccountEvent = z.infer<typeof accountEventSchema>;

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
