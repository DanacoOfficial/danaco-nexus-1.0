// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/discovery/discovery.service.ts
// Responsibility:   Implements discovery.service.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { Inject, Injectable } from '@nestjs/common';
import { mtaStsPolicy } from '@nexus-mail/dns-zone';
import { APP_CONFIG, type AppConfig } from '../config.js';
import { ControlPlaneStore } from '../database/store.js';
import { DomainProblem } from '../problem.js';

const SERVICE_HOST = /^(mta-sts|autoconfig|autodiscover|openpgpkey)\.(.+)$/;
const MTA_STS_MAX_AGE_SECONDS = 604_800;

/** Policy parameters shared by the served policy and the `_mta-sts` DNS record; the id changes with the mode. */
export function mtaStsSettings(config: Pick<AppConfig, 'MTA_STS_MODE'>) {
  return {
    mode: config.MTA_STS_MODE,
    policyId: `${config.MTA_STS_MODE}v1`,
    maxAgeSeconds: MTA_STS_MAX_AGE_SECONDS,
  };
}

function xmlEscape(value: string): string {
  return value.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);
}

/** Host name from a Host header: lower case, no port, no trailing dot. */
export function hostOf(header: string | undefined): string {
  return (header ?? '').toLowerCase().replace(/:\d+$/, '').replace(/\.$/, '');
}

/** MTA-STS policy and client autoconfiguration of hosted domains; the answer depends on the requested host. */
@Injectable()
export class DiscoveryService {
  constructor(
    @Inject(APP_CONFIG) private readonly config: AppConfig,
    private readonly store: ControlPlaneStore,
  ) {}

  /** The verified domain behind a service host name of the given kind, or null. */
  private async domainOf(host: string, kind: string): Promise<string | null> {
    const match = SERVICE_HOST.exec(host);
    if (match?.[1] !== kind || !match[2]) return null;
    const domain = await this.store.domain(match[2]);
    return domain?.verifiedAt ? domain.name : null;
  }

  /** The verified domain behind a service host name of the given kind (`openpgpkey.<domain>`), or null. */
  serviceDomain(host: string, kind: string): Promise<string | null> {
    return this.domainOf(host, kind);
  }

  private async require(host: string, kind: string): Promise<string> {
    const domain = await this.domainOf(host, kind);
    if (!domain) throw new DomainProblem(404, 'domain-not-found', 'Domain not found');
    return domain;
  }

  async mtaStsPolicy(host: string): Promise<string> {
    await this.require(host, 'mta-sts');
    return mtaStsPolicy({ mailHost: this.config.MAIL_HOST, mtaSts: mtaStsSettings(this.config) });
  }

  /** Mozilla autoconfiguration (`/mail/config-v1.1.xml`) for the domain of the requested `autoconfig.` host. */
  async autoconfig(host: string): Promise<string> {
    const domain = xmlEscape(await this.require(host, 'autoconfig'));
    const mailHost = xmlEscape(this.config.MAIL_HOST);
    const server = (
      type: 'incomingServer' | 'outgoingServer',
      protocol: string,
      port: number,
      socket: string,
    ) =>
      `    <${type} type="${protocol}">
      <hostname>${mailHost}</hostname>
      <port>${port}</port>
      <socketType>${socket}</socketType>
      <authentication>password-cleartext</authentication>
      <username>%EMAILADDRESS%</username>
    </${type}>`;
    return [
      '<?xml version="1.0" encoding="UTF-8"?>',
      '<clientConfig version="1.1">',
      `  <emailProvider id="${domain}">`,
      `    <domain>${domain}</domain>`,
      `    <displayName>${domain}</displayName>`,
      `    <displayShortName>${domain}</displayShortName>`,
      server('incomingServer', 'imap', 993, 'SSL'),
      ...(this.config.OFFER_POP3 ? [server('incomingServer', 'pop3', 995, 'SSL')] : []),
      server('outgoingServer', 'smtp', 465, 'SSL'),
      server('outgoingServer', 'smtp', 587, 'STARTTLS'),
      '  </emailProvider>',
      '</clientConfig>',
      '',
    ].join('\n');
  }

  /** Outlook autodiscover (POX) answer for the address in the request body. */
  async autodiscover(host: string, body: string): Promise<string> {
    await this.require(host, 'autodiscover');
    const requested = /<EMailAddress>\s*([^<\s]{3,254})\s*<\/EMailAddress>/i.exec(body)?.[1] ?? '';
    const login = xmlEscape(requested);
    const mailHost = xmlEscape(this.config.MAIL_HOST);
    const protocol = (type: string, port: number) => `      <Protocol>
        <Type>${type}</Type>
        <Server>${mailHost}</Server>
        <Port>${port}</Port>
        <DomainRequired>off</DomainRequired>
        <LoginName>${login}</LoginName>
        <SPA>off</SPA>
        <SSL>on</SSL>
        <AuthRequired>on</AuthRequired>
      </Protocol>`;
    return [
      '<?xml version="1.0" encoding="utf-8"?>',
      '<Autodiscover xmlns="http://schemas.microsoft.com/exchange/autodiscover/responseschema/2006">',
      '  <Response xmlns="http://schemas.microsoft.com/exchange/autodiscover/outlook/responseschema/2006a">',
      '    <Account>',
      '      <AccountType>email</AccountType>',
      '      <Action>settings</Action>',
      protocol('IMAP', 993),
      ...(this.config.OFFER_POP3 ? [protocol('POP3', 995)] : []),
      protocol('SMTP', 465),
      '    </Account>',
      '  </Response>',
      '</Autodiscover>',
      '',
    ].join('\n');
  }

  /**
   * Whether the gateway may obtain a certificate for the host name (Caddy `on_demand_tls` ask): only the three
   * service names of a verified domain, so nobody can make the gateway request certificates for other names.
   */
  async mayIssueCertificate(host: string): Promise<boolean> {
    const match = SERVICE_HOST.exec(host);
    return match?.[1] !== undefined && (await this.domainOf(host, match[1])) !== null;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
