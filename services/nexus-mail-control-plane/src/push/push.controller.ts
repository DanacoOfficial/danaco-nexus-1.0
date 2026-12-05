// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/push/push.controller.ts
// Responsibility:   Implements push.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { BodySchema } from '../http.js';
import { DomainProblem } from '../problem.js';
import { ServiceTokenGuard, SessionId, Subject, UserTokenGuard } from '../service-auth.js';
import { PushService, type RegisteredDevice } from './push.service.js';
import { PushMessageSchema, RegisterDeviceSchema } from './schemas.js';

/** Notification devices of the signed-in person. The owner is always the subject of the Home token. */
@ApiTags('push')
@ApiBearerAuth()
@UseGuards(UserTokenGuard)
@Controller('v1/me/push-devices')
export class MyPushDevicesController {
  constructor(private readonly push: PushService) {}

  @Post()
  @HttpCode(201)
  @BodySchema(RegisterDeviceSchema)
  register(
    @Subject() subject: string,
    @SessionId() sessionId: string | null,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<RegisteredDevice> {
    response.setHeader('cache-control', 'no-store');
    return this.push.register(subject, sessionId, body);
  }

  @Get(':id/verification')
  async verification(
    @Subject() subject: string,
    @Param('id', new ParseUUIDPipe()) id: string,
    @Res({ passthrough: true }) response: Response,
  ): Promise<{ code: string }> {
    response.setHeader('cache-control', 'no-store');
    const code = await this.push.verificationCode(subject, id);
    // The code has not arrived yet: the app asks again (the same answer as for an unknown device).
    if (code === null) throw new DomainProblem(404, 'not-found', 'Verification code not received yet');
    return { code };
  }

  @Delete(':id')
  @HttpCode(204)
  async unregister(@Subject() subject: string, @Param('id', new ParseUUIDPipe()) id: string): Promise<void> {
    await this.push.unregister(subject, id);
  }
}

/** Scheduled job (maintenance.sh, every minute): sends the notifications held back by the interval between pushes. */
@ApiTags('push')
@ApiBearerAuth()
@UseGuards(ServiceTokenGuard)
@Controller('v1/push/maintenance')
export class PushMaintenanceController {
  constructor(private readonly push: PushService) {}

  @Post('flush')
  @HttpCode(200)
  flush(): Promise<{ due: number }> {
    return this.push.flushPending();
  }
}

/**
 * Where the mail server delivers JMAP push messages (RFC 8620 §7.2). The address in the path is the credential,
 * as the server cannot present a token; it answers 204 and, for a StateChange, notifies the device.
 */
@ApiTags('push')
@Controller('v1/push/receive')
export class PushReceiveController {
  constructor(private readonly push: PushService) {}

  @Post(':key')
  @HttpCode(204)
  @BodySchema(PushMessageSchema)
  async receive(@Param('key') key: string, @Body() body: unknown): Promise<void> {
    await this.push.receive(key, body);
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
