// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// https://github.com/DanacoOfficial | support@danaco-group.pl
//
// Module:           services/nexus-mail-control-plane/src/monitoring/certificate-probe.ts
// Responsibility:   Implements certificate-probe.
// Dependencies:     none
// Author:           Danaco Official
// Version:          1.0.0, 2026-12-05
// License:          see the LICENSE file or https://www.danaco-group.pl
import { connect } from 'node:tls';
import type { CertificateProbe } from '../tokens.js';

const TIMEOUT_MS = 5000;

/** Expiry of the presented certificate; the chain is not validated, only the end of validity is read. */
export const tlsCertificateProbe: CertificateProbe = ({ host, port, servername }) =>
  new Promise((resolve, reject) => {
    const socket = connect({ host, port, servername, rejectUnauthorized: false, timeout: TIMEOUT_MS }, () => {
      const notAfter = socket.getPeerCertificate().valid_to;
      socket.end();
      const expiry = new Date(notAfter);
      if (Number.isNaN(expiry.getTime())) reject(new Error('The server presented no certificate'));
      else resolve(expiry);
    });
    socket.once('timeout', () => {
      socket.destroy();
      reject(new Error('TLS handshake timed out'));
    });
    socket.once('error', reject);
  });

// Copyright (c) 2026 Danaco Official | Danaco Holding Group Sp. z o.o. All rights reserved.
// Use is subject to license terms: see the LICENSE file or https://www.danaco-group.pl
// Support: support@danaco-group.pl
