import { Controller, type DynamicModule, Get, Module } from '@nestjs/common';
import type { ModelGateway, RateLimiter } from '@nexus-mail/model-gateway';
import {
  AssistantController,
  type AssistantEvent,
  CONFIG,
  EVENTS,
  GATEWAY,
  LIMITER,
  POLICY,
  VERIFIER,
} from './assistant.controller.js';
import type { TokenVerifier } from './auth.js';
import type { AppConfig } from './config.js';
import type { LocalOnlyPolicy } from './policy.js';

@Controller('health')
export class HealthController {
  @Get()
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }
}

export interface AssistantDependencies {
  gateway: ModelGateway;
  limiter: RateLimiter;
  verify: TokenVerifier;
  log: (event: AssistantEvent) => void;
  policy: LocalOnlyPolicy;
}

@Module({})
export class AppModule {
  static register(config: AppConfig, dependencies: AssistantDependencies): DynamicModule {
    return {
      module: AppModule,
      controllers: [AssistantController, HealthController],
      providers: [
        { provide: CONFIG, useValue: config },
        { provide: GATEWAY, useValue: dependencies.gateway },
        { provide: LIMITER, useValue: dependencies.limiter },
        { provide: VERIFIER, useValue: dependencies.verify },
        { provide: EVENTS, useValue: dependencies.log },
        { provide: POLICY, useValue: dependencies.policy },
      ],
    };
  }
}
