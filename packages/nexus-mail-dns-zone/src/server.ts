// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           packages/nexus-mail-dns-zone/src/server.ts
// Responsibility:   Implements server.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import dgram from 'node:dgram';
import net from 'node:net';
import dnsPacket from 'dns-packet';
import type { DnsRecord } from './records.js';
import { toAnswer } from './wire.js';

const RCODE_NXDOMAIN = 3;

function normalize(name: string): string {
  return (name.endsWith('.') ? name.slice(0, -1) : name).toLowerCase();
}

/**
 * Authoritative DNS server for development and integration tests. It answers only from the records it
 * holds (no recursion), which lets the local mail stack resolve MX, SPF, DKIM and DMARC of test domains
 * without touching the public DNS.
 */
export class DevDnsServer {
  private records: DnsRecord[] = [];
  private udp: dgram.Socket | null = null;
  private tcp: net.Server | null = null;

  constructor(records: readonly DnsRecord[] = []) {
    this.setRecords(records);
  }

  setRecords(records: readonly DnsRecord[]): void {
    this.records = [...records];
  }

  answer(query: Buffer): Buffer {
    return this.respond(query).response;
  }

  /**
   * Builds the response and the largest size the client accepts over UDP: 512 octets, or the payload size
   * of its EDNS(0) OPT record (RFC 6891), in which case the response carries an OPT record too.
   */
  respond(query: Buffer): { response: Buffer; udpLimit: number } {
    const request = dnsPacket.decode(query);
    const question = request.questions?.[0];
    const answers: dnsPacket.Answer[] = [];
    let known = false;
    if (question) {
      const name = normalize(question.name);
      for (const record of this.records) {
        if (normalize(record.name) !== name) continue;
        known = true;
        if (record.type === question.type || (record.type === 'CNAME' && question.type !== 'CNAME')) {
          answers.push(toAnswer(record));
        }
      }
    }
    const opt = (request.additionals ?? []).find((record) => record.type === 'OPT');
    const udpLimit = opt ? Math.max(512, Math.min(opt.udpPayloadSize, 4096)) : 512;
    // RCODE travels in the low four bits of the flags word; dns-packet ignores the `rcode` field on encode.
    const nameError = question !== undefined && !known ? RCODE_NXDOMAIN : 0;
    const flags =
      dnsPacket.AUTHORITATIVE_ANSWER | ((request.flags ?? 0) & dnsPacket.RECURSION_DESIRED) | nameError;
    const response = dnsPacket.encode({
      type: 'response',
      id: request.id ?? 0,
      flags,
      questions: request.questions ?? [],
      answers,
      additionals: opt
        ? [
            {
              type: 'OPT',
              name: '.',
              udpPayloadSize: udpLimit,
              extendedRcode: 0,
              ednsVersion: 0,
              flags: 0,
              flag_do: false,
              options: [],
            },
          ]
        : [],
    });
    return { response, udpLimit };
  }

  async listen(host: string, port: number): Promise<void> {
    const udp = dgram.createSocket(host.includes(':') ? 'udp6' : 'udp4');
    udp.on('message', (message, remote) => {
      try {
        const answered = this.respond(message);
        let response = answered.response;
        if (response.length > answered.udpLimit) {
          const decoded = dnsPacket.decode(response);
          response = dnsPacket.encode({
            ...decoded,
            answers: [],
            flags: (decoded.flags ?? 0) | dnsPacket.TRUNCATED_RESPONSE,
          });
        }
        udp.send(response, remote.port, remote.address);
      } catch {
        // Malformed datagrams are dropped, as an authoritative server would.
      }
    });
    await new Promise<void>((resolve, reject) => {
      udp.once('error', reject);
      udp.bind(port, host, () => {
        resolve();
      });
    });
    this.udp = udp;

    const tcp = net.createServer((socket) => {
      let buffered = Buffer.alloc(0);
      socket.on('data', (chunk: Buffer) => {
        buffered = Buffer.concat([buffered, chunk]);
        while (buffered.length >= 2 && buffered.length >= 2 + buffered.readUInt16BE(0)) {
          const length = buffered.readUInt16BE(0);
          const message = buffered.subarray(2, 2 + length);
          buffered = buffered.subarray(2 + length);
          try {
            socket.write(dnsPacket.streamEncode(dnsPacket.decode(this.answer(message))));
          } catch {
            socket.destroy();
            return;
          }
        }
      });
      socket.on('error', () => socket.destroy());
    });
    await new Promise<void>((resolve, reject) => {
      tcp.once('error', reject);
      tcp.listen(port, host, () => {
        resolve();
      });
    });
    this.tcp = tcp;
  }

  async close(): Promise<void> {
    await Promise.all([
      new Promise<void>((resolve) => {
        if (this.udp)
          this.udp.close(() => {
            resolve();
          });
        else resolve();
      }),
      new Promise<void>((resolve) => {
        if (this.tcp)
          this.tcp.close(() => {
            resolve();
          });
        else resolve();
      }),
    ]);
    this.udp = null;
    this.tcp = null;
  }
}

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
