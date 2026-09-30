import { Controller, Get, HttpCode, Post, Req } from '@nestjs/common';
import type { RawBodyRequest } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import {
  ApiProblems,
  ApiZodBody,
  ApiZodResponse,
  CurrentPrincipal,
  Public,
  RequireScopes,
  ZodBody,
  type Principal,
} from '@nexus/service-kit';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { BillingService } from './billing.service.js';

const checkoutSchema = z.object({ plan: z.enum(['plus', 'pro', 'business']) });
const planId = z.enum(['free', 'plus', 'pro', 'business']);
const limitsSchema = z.object({
  cloudQuotaBytes: z.number(),
  maxUploadBytes: z.number(),
  fileVersions: z.number().int(),
  trashRetentionDays: z.number().int(),
  assistantMonthlyTokens: z.number().int(),
  assistantRequestsPerMinute: z.number().int(),
  devices: z.number().int(),
  sso: z.boolean(),
});
const plansSchema = z.object({
  provider: z.string(),
  plans: z.array(
    z.object({
      id: planId,
      name: z.string(),
      monthlyPriceEurCents: z.number().int(),
      limits: limitsSchema,
    }),
  ),
});
const subscriptionSchema = z.object({
  plan: planId,
  status: z.enum(['active', 'past_due', 'canceled']),
  currentPeriodEnd: z.iso.datetime().nullable(),
  manageable: z.boolean(),
  limits: limitsSchema,
});
const redirectSchema = z.object({ url: z.url() });

@ApiTags('billing')
@Controller()
export class BillingController {
  constructor(private readonly billing: BillingService) {}

  @Public()
  @Get('v1/plans')
  @ApiZodResponse(200, plansSchema, 'Plans with prices and limits')
  plans() {
    return this.billing.plans();
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Get('v1/me/subscription')
  @ApiZodResponse(200, subscriptionSchema, 'Current subscription')
  subscription(@CurrentPrincipal() principal: Principal) {
    return this.billing.subscription(principal.accountId);
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Post('v1/me/subscription/checkout')
  @ApiZodBody(checkoutSchema)
  @ApiZodResponse(201, redirectSchema, 'Payment provider checkout page')
  @ApiProblems(401, 409, 422, 503)
  checkout(
    @CurrentPrincipal() principal: Principal,
    @ZodBody(checkoutSchema) body: z.infer<typeof checkoutSchema>,
  ) {
    return this.billing.checkout(principal.accountId, body.plan);
  }

  @ApiBearerAuth('bearer')
  @RequireScopes('nexus.account')
  @Post('v1/me/subscription/portal')
  @ApiZodResponse(201, redirectSchema, 'Payment provider self-service page')
  @ApiProblems(401, 409, 503)
  portal(@CurrentPrincipal() principal: Principal) {
    return this.billing.portal(principal.accountId);
  }

  /** Provider webhook; authenticity comes from the provider signature, not a bearer token. */
  @Public()
  @Post('v1/billing/webhooks/stripe')
  @HttpCode(200)
  @ApiProblems(401, 503)
  async stripeWebhook(@Req() request: RawBodyRequest<FastifyRequest>) {
    await this.billing.handleWebhook(request.rawBody ?? Buffer.alloc(0), request.headers);
    return { received: true };
  }
}
