import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { z } from 'zod';
import { BodySchema, parse } from '../http.js';
import { Subject, UserTokenGuard } from '../service-auth.js';
import { type AssistantPolicy, AssistantPolicyService } from './assistant-policy.service.js';

export const AssistantPolicyBodySchema = z.object({ localOnly: z.boolean() });

/** The assistant policy that applies to the signed-in person; read by the assistant service before every request. */
@ApiTags('assistant-policy')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/assistant-policy')
export class MyAssistantPolicyController {
  constructor(private readonly policy: AssistantPolicyService) {}

  @Get()
  get(@Subject() subject: string): Promise<AssistantPolicy> {
    return this.policy.effective(subject);
  }

  @Put()
  @BodySchema(AssistantPolicyBodySchema)
  set(@Subject() subject: string, @Body() body: unknown): Promise<AssistantPolicy> {
    return this.policy.setUser(subject, parse(AssistantPolicyBodySchema, body).localOnly);
  }
}
