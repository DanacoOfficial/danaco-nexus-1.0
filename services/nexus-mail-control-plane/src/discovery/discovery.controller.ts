// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/discovery/discovery.controller.ts
// Responsibility:   Implements discovery.controller.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Body, Controller, Get, Headers, HttpCode, Post, Query, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { Response } from 'express';
import { DomainProblem } from '../problem.js';
import { DiscoveryService, hostOf } from './discovery.service.js';

const CACHE = 'public, max-age=3600';

/**
 * Public documents that mail programs and other mail servers fetch from a domain's own host names. The
 * gateway forwards only these paths; the answer is chosen by the Host header the client asked for.
 */
@ApiExcludeController()
@Controller()
export class DiscoveryController {
  constructor(private readonly discovery: DiscoveryService) {}

  @Get('.well-known/mta-sts.txt')
  async mtaSts(@Headers('host') host: string | undefined, @Res({ passthrough: true }) response: Response) {
    const policy = await this.discovery.mtaStsPolicy(hostOf(host));
    response.type('text/plain').setHeader('cache-control', CACHE);
    return policy;
  }

  @Get('mail/config-v1.1.xml')
  async autoconfig(
    @Headers('host') host: string | undefined,
    @Res({ passthrough: true }) response: Response,
  ) {
    const xml = await this.discovery.autoconfig(hostOf(host));
    response.type('application/xml').setHeader('cache-control', CACHE);
    return xml;
  }

  @Post('autodiscover/autodiscover.xml')
  @HttpCode(200)
  async autodiscover(
    @Headers('host') host: string | undefined,
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const xml = await this.discovery.autodiscover(hostOf(host), typeof body === 'string' ? body : '');
    response.type('application/xml');
    return xml;
  }

  /** Certificate permission asked by the gateway; reachable on the internal network only. */
  @Get('internal/tls-ask')
  async tlsAsk(@Query('domain') domain: string | undefined): Promise<{ allowed: true }> {
    if (!domain || !(await this.discovery.mayIssueCertificate(hostOf(domain)))) {
      throw new DomainProblem(404, 'domain-not-found', 'Domain not found');
    }
    return { allowed: true };
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
