import { z } from 'zod';

/** Plan codes of the accounts contract (`KodPlanu`). */
const planCode = z.enum(['free', 'standard', 'premium', 'professional', 'ultra', 'bez_limitu']);

const common = {
  id: z.uuid(),
  sub: z.uuid(),
  czas: z.iso.datetime({ offset: true }),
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
