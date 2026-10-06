import { z } from 'zod';
import { passwordSchema } from './password.js';

const email = z
  .email()
  .max(254)
  .transform((value) => value.trim().toLowerCase());

export const registerSchema = z.object({
  email,
  password: passwordSchema,
  displayName: z.string().trim().min(1).max(100),
  locale: z.enum(['pl', 'en']).default('en'),
});

export const loginSchema = z.object({ email, password: z.string().min(1).max(256) });
export const tokenSchema = z.object({ token: z.string().min(20).max(200) });
export const forgotSchema = z.object({ email });
export const resetSchema = z.object({
  token: z.string().min(20).max(200),
  password: passwordSchema,
});
export const mfaCodeSchema = z.object({
  challengeId: z.string().min(10),
  method: z.enum(['totp', 'backup_code']),
  code: z.string().min(6).max(20),
});
export const mfaPasskeyOptionsSchema = z.object({ challengeId: z.string().min(10) });
export const webauthnResponseSchema = z.looseObject({
  id: z.string(),
  rawId: z.string(),
  type: z.literal('public-key'),
  response: z.looseObject({}),
  clientExtensionResults: z.looseObject({}),
});
export const mfaPasskeySchema = z.object({
  challengeId: z.string().min(10),
  handle: z.string().min(10),
  response: webauthnResponseSchema,
});
export const passkeyLoginSchema = z.object({
  handle: z.string().min(10),
  response: webauthnResponseSchema,
});

export const authenticatedSchema = z.object({
  status: z.literal('authenticated'),
  accessToken: z.string(),
  expiresIn: z.number().int(),
  csrfToken: z.string(),
  accountId: z.uuid(),
});
export const mfaRequiredSchema = z.object({
  status: z.literal('mfa_required'),
  challengeId: z.string(),
  methods: z.array(z.enum(['totp', 'backup_code', 'passkey'])),
});
/** WebAuthn ceremony options (PublicKeyCredential*OptionsJSON) and the handle of the stored challenge. */
export const webauthnOptionsSchema = z.object({
  handle: z.string(),
  options: z.looseObject({ challenge: z.string() }),
});
export const serviceTokenSchema = z.object({ audience: z.enum(['cloud', 'assistant']) });
export const serviceTokenResponseSchema = z.object({
  accessToken: z.string(),
  expiresIn: z.number().int(),
  audience: z.enum(['cloud', 'assistant']),
});
export const loginResponseSchema = z.union([authenticatedSchema, mfaRequiredSchema]);
