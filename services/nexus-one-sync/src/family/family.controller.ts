// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-one-sync/src/family/family.controller.ts
// Responsibility:   Implements family.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Controller, Delete, Get, Post, Put } from '@nestjs/common';
import { ApiBearerAuth, ApiParam, ApiTags } from '@nestjs/swagger';
import { ApiProblems, ApiZodResponse, GoneError, RequireScopes } from '@nexus/service-kit';
import { z } from 'zod';

const emptyListSchema = z.object({ items: z.array(z.never()) });

const FAMILY_MOVED_DETAIL =
  'Families are managed at Nexus (ADR-0059); the content filter reaches the browser as Chromium policies';

const familyMoved = () => new GoneError('family_moved', FAMILY_MOVED_DETAIL);

/**
 * Former parent panel API (ADR-0033). Families and their filters live in Nexus (ADR-0059): writes
 * answer 410, reads answer an empty state. Rows of the old tables stay until the owner decides
 * their removal; nothing reads them any more.
 */
@ApiTags('family')
@ApiBearerAuth('bearer')
@RequireScopes('nexus.account')
@Controller('v1/me/family')
export class FamilyController {
  @Post('invites')
  @ApiProblems(401, 410)
  invite(): never {
    throw familyMoved();
  }

  @Post('accept')
  @ApiProblems(401, 410)
  accept(): never {
    throw familyMoved();
  }

  @Get('children')
  @ApiZodResponse(200, emptyListSchema, 'Always empty; families are managed at Nexus')
  @ApiProblems(401)
  children() {
    return { items: [] };
  }

  @Get('parents')
  @ApiZodResponse(200, emptyListSchema, 'Always empty; families are managed at Nexus')
  @ApiProblems(401)
  parents() {
    return { items: [] };
  }

  @Put('children/:childId/filter')
  @ApiParam({ name: 'childId', type: String })
  @ApiProblems(401, 410)
  setFilter(): never {
    throw familyMoved();
  }

  @Delete('children/:childId')
  @ApiParam({ name: 'childId', type: String })
  @ApiProblems(401, 410)
  remove(): never {
    throw familyMoved();
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
