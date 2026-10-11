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
