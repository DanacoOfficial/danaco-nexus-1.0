import { randomUUID } from 'node:crypto';
import { Body, Controller, HttpCode, Post, Req, Res } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { z } from 'zod';
import { EmailChangeConfirmSchema, EmailChangeService } from '../account/email-change.service.js';
import { PasswordService, ResetCompleteSchema, ResetRequestSchema } from '../account/password.service.js';
import { Context, type RequestContext } from '../common/request-context.js';
import { ZodBody, ZodPipe, ZodResponse } from '../common/zod-api.js';
import {
  RegistrationRequestSchema,
  RegistrationService,
  VerifyEmailSchema,
} from '../registration/registration.service.js';

const DEVICE_COOKIE = 'nx_device';

/** Device identifier for per-device sign-up limits: a random, long-lived, HTTP-only cookie. */
function deviceId(request: Request, response: Response): string {
  const cookie = request.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${DEVICE_COOKIE}=`));
  const value = cookie?.slice(DEVICE_COOKIE.length + 1);
  if (value && /^[0-9a-f-]{36}$/.test(value)) return value;
  const created = randomUUID();
  response.cookie(DEVICE_COOKIE, created, {
    httpOnly: true,
    sameSite: 'lax',
    secure: request.secure,
    maxAge: 365 * 86_400_000,
    path: '/v1',
  });
  return created;
}

@ApiTags('public')
@Controller('v1')
export class PublicController {
  constructor(
    private readonly registration: RegistrationService,
    private readonly passwords: PasswordService,
    private readonly emailChange: EmailChangeService,
  ) {}

  @Post('registrations')
  @HttpCode(202)
  @ZodBody(RegistrationRequestSchema)
  @ZodResponse(202, 'Accepted. A verification link (or, for a registered address, a notice) was sent.')
  async register(
    @Body(new ZodPipe(RegistrationRequestSchema)) body: z.output<typeof RegistrationRequestSchema>,
    @Context() context: RequestContext,
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ status: 'accepted' }> {
    await this.registration.register(body, context, deviceId(request, response));
    return { status: 'accepted' };
  }

  @Post('registrations/verify')
  @HttpCode(200)
  @ZodBody(VerifyEmailSchema)
  @ZodResponse(200, 'The e-mail address is verified and the account active.', z.object({ userId: z.uuid() }))
  async verify(
    @Body(new ZodPipe(VerifyEmailSchema)) body: z.output<typeof VerifyEmailSchema>,
    @Context() context: RequestContext,
  ): Promise<{ userId: string }> {
    return this.registration.verifyEmail(body, context);
  }

  @Post('password-resets')
  @HttpCode(202)
  @ZodBody(ResetRequestSchema)
  @ZodResponse(202, 'Accepted regardless of whether the address is registered.')
  async requestReset(
    @Body(new ZodPipe(ResetRequestSchema)) body: z.output<typeof ResetRequestSchema>,
    @Context() context: RequestContext,
  ): Promise<{ status: 'accepted' }> {
    await this.passwords.requestReset(body, context);
    return { status: 'accepted' };
  }

  @Post('password-resets/complete')
  @HttpCode(204)
  @ZodBody(ResetCompleteSchema)
  @ZodResponse(204, 'The password was changed and every session ended.')
  async completeReset(
    @Body(new ZodPipe(ResetCompleteSchema)) body: z.output<typeof ResetCompleteSchema>,
    @Context() context: RequestContext,
  ): Promise<void> {
    await this.passwords.completeReset(body, context);
  }

  @Post('email-changes/confirm')
  @HttpCode(204)
  @ZodBody(EmailChangeConfirmSchema)
  @ZodResponse(204, 'The contact address was changed.')
  async confirmEmailChange(
    @Body(new ZodPipe(EmailChangeConfirmSchema)) body: z.output<typeof EmailChangeConfirmSchema>,
    @Context() context: RequestContext,
  ): Promise<void> {
    await this.emailChange.confirm(body, context);
  }
}
