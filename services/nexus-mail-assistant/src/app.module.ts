// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-assistant/src/app.module.ts
// Responsibility:   Implements app.module.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, type DynamicModule, Get, Module } from '@nestjs/common';
import {
  AssistantController,
  type AssistantEvent,
  ASSISTANT,
  CONFIG,
  EVENTS,
  LIMITER,
  VERIFIER,
} from './assistant.controller.js';
import type { TokenVerifier } from './auth.js';
import type { AppConfig } from './config.js';
import type { NexusAssistant } from './nexus-assistant.js';
import type { RateLimiter } from './rate-limit.js';

@Controller('health')
export class HealthController {
  @Get()
  health(): { status: 'ok' } {
    return { status: 'ok' };
  }
}

export interface AssistantDependencies {
  assistant: NexusAssistant;
  limiter: RateLimiter;
  verify: TokenVerifier;
  log: (event: AssistantEvent) => void;
}

@Module({})
export class AppModule {
  static register(config: AppConfig, dependencies: AssistantDependencies): DynamicModule {
    return {
      module: AppModule,
      controllers: [AssistantController, HealthController],
      providers: [
        { provide: CONFIG, useValue: config },
        { provide: ASSISTANT, useValue: dependencies.assistant },
        { provide: LIMITER, useValue: dependencies.limiter },
        { provide: VERIFIER, useValue: dependencies.verify },
        { provide: EVENTS, useValue: dependencies.log },
      ],
    };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
