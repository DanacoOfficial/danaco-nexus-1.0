// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-dns-zone/src/wire.ts
// Responsibility:   Implements wire.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import dgram from 'node:dgram';
import net from 'node:net';
import dnsPacket from 'dns-packet';
import type { DnsRecord, DnsRecordType } from './records.js';
import { splitTxt } from './records.js';

type Answer = dnsPacket.Answer;

function stripDot(name: string): string {
  return name.endsWith('.') ? name.slice(0, -1) : name;
}

function withDot(name: string): string {
  return name === '.' || name === '' ? '.' : `${stripDot(name)}.`;
}

/** Converts a zone record into a dns-packet answer. */
export function toAnswer(record: DnsRecord): Answer {
  const base = { name: stripDot(record.name), ttl: record.ttl, class: 'IN' as const };
  switch (record.type) {
    case 'A':
    case 'AAAA':
      return { ...base, type: record.type, data: record.address };
    case 'CNAME':
      return { ...base, type: 'CNAME', data: stripDot(record.target) };
    case 'MX':
      return {
        ...base,
        type: 'MX',
        data: { preference: record.priority, exchange: stripDot(record.exchange) },
      };
    case 'TXT':
      return { ...base, type: 'TXT', data: splitTxt(record.text).map((chunk) => Buffer.from(chunk, 'utf8')) };
    case 'SRV':
      return {
        ...base,
        type: 'SRV',
        data: {
          priority: record.priority,
          weight: record.weight,
          port: record.port,
          target: record.target === '.' ? '.' : stripDot(record.target),
        },
      };
    case 'CAA':
      return {
        ...base,
        type: 'CAA',
        data: { flags: record.flags, tag: record.tag, value: record.value, issuerCritical: false },
      };
    case 'TLSA':
      return {
        ...base,
        type: 'TLSA',
        data: {
          usage: record.usage,
          selector: record.selector,
          matchingType: record.matchingType,
          certificate: Buffer.from(record.certificateHex, 'hex'),
        },
      } as unknown as Answer;
  }
}

function text(part: string | Buffer): string {
  return typeof part === 'string' ? part : part.toString('utf8');
}

/** Converts a dns-packet answer back into a zone record; unsupported types yield `null`. */
export function fromAnswer(answer: Answer): DnsRecord | null {
  if (answer.type === 'OPT') return null;
  const name = withDot(answer.name);
  const ttl = answer.ttl ?? 0;
  switch (answer.type) {
    case 'A':
    case 'AAAA':
      return { type: answer.type, name, ttl, address: answer.data };
    case 'CNAME':
      return { type: 'CNAME', name, ttl, target: withDot(answer.data) };
    case 'MX':
      return {
        type: 'MX',
        name,
        ttl,
        priority: answer.data.preference ?? 0,
        exchange: withDot(answer.data.exchange),
      };
    case 'TXT': {
      const parts = Array.isArray(answer.data) ? answer.data : [answer.data];
      return { type: 'TXT', name, ttl, text: parts.map(text).join('') };
    }
    case 'SRV':
      return {
        type: 'SRV',
        name,
        ttl,
        priority: answer.data.priority ?? 0,
        weight: answer.data.weight ?? 0,
        port: answer.data.port,
        target: withDot(answer.data.target),
      };
    case 'CAA':
      return {
        type: 'CAA',
        name,
        ttl,
        flags: answer.data.flags ?? 0,
        tag: answer.data.tag,
        value: answer.data.value,
      };
    case 'TLSA': {
      const data = answer.data;
      return {
        type: 'TLSA',
        name,
        ttl,
        usage: data.usage,
        selector: data.selector,
        matchingType: data.matchingType,
        certificateHex: data.certificate.toString('hex'),
      };
    }
    default:
      return null;
  }
}

export interface DnsServerAddress {
  host: string;
  port: number;
}

const RCODE_NAMES: Record<number, string> = { 1: 'FORMERR', 2: 'SERVFAIL', 4: 'NOTIMP', 5: 'REFUSED' };

let nextQueryId = 1;

function decodeResponse(buffer: Buffer): DnsRecord[] {
  const packet = dnsPacket.decode(buffer);
  // RCODE is the low four bits of the flags word: 0 NOERROR, 3 NXDOMAIN (an empty answer), others are failures.
  const rcode = (packet.flags ?? 0) & 0x0f;
  if (rcode !== 0 && rcode !== 3) {
    throw new Error(`DNS server answered ${RCODE_NAMES[rcode] ?? `RCODE ${rcode}`}`);
  }
  return (packet.answers ?? []).map(fromAnswer).filter((record): record is DnsRecord => record !== null);
}

function queryTcp(server: DnsServerAddress, query: Buffer, timeoutMs: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const socket = net.connect(server.port, server.host);
    const chunks: Buffer[] = [];
    const timer = setTimeout(() => {
      socket.destroy();
      reject(new Error('DNS TCP query timed out'));
    }, timeoutMs);
    socket.on('connect', () => socket.write(dnsPacket.streamEncode(dnsPacket.decode(query))));
    socket.on('data', (chunk: Buffer) => {
      chunks.push(chunk);
      const buffer = Buffer.concat(chunks);
      if (buffer.length >= 2 && buffer.length >= 2 + buffer.readUInt16BE(0)) {
        clearTimeout(timer);
        socket.end();
        resolve(buffer.subarray(2, 2 + buffer.readUInt16BE(0)));
      }
    });
    socket.on('error', (error) => {
      clearTimeout(timer);
      reject(error);
    });
  });
}

/** Queries one DNS server directly (UDP, retried over TCP when the answer is truncated). */
export async function queryDns(
  server: DnsServerAddress,
  name: string,
  type: DnsRecordType,
  timeoutMs = 3000,
): Promise<DnsRecord[]> {
  const id = nextQueryId++ % 65_536;
  const query = dnsPacket.encode({
    type: 'query',
    id,
    flags: dnsPacket.RECURSION_DESIRED,
    questions: [{ type, name: stripDot(name), class: 'IN' }],
  });
  const response = await new Promise<Buffer>((resolve, reject) => {
    const socket = dgram.createSocket(server.host.includes(':') ? 'udp6' : 'udp4');
    const timer = setTimeout(() => {
      socket.close();
      reject(new Error(`DNS query for ${name} ${type} timed out`));
    }, timeoutMs);
    socket.on('message', (message: Buffer) => {
      clearTimeout(timer);
      socket.close();
      resolve(message);
    });
    socket.on('error', (error) => {
      clearTimeout(timer);
      socket.close();
      reject(error);
    });
    socket.send(query, server.port, server.host);
  });
  const truncated = (dnsPacket.decode(response).flags ?? 0) & dnsPacket.TRUNCATED_RESPONSE;
  const full = truncated ? await queryTcp(server, query, timeoutMs) : response;
  return decodeResponse(full).filter((record) => record.type === type);
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
