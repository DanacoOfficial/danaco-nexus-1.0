import { createHash, randomBytes } from 'node:crypto';
import type { Agent } from 'supertest';
import { WEB_CLIENT } from './app.js';

export interface Pkce {
  verifier: string;
  challenge: string;
}

export function pkce(): Pkce {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
}

export function authorizePath(
  challenge: string,
  extra: Record<string, string> = {},
  client = WEB_CLIENT,
): string {
  const params = new URLSearchParams({
    client_id: client.client_id,
    redirect_uri: client.redirect_uri,
    response_type: 'code',
    scope: 'openid email profile offline_access mail account',
    code_challenge: challenge,
    code_challenge_method: 'S256',
    state: randomBytes(8).toString('hex'),
    nonce: randomBytes(8).toString('hex'),
    ...extra,
  });
  return `/oidc/auth?${params.toString()}`;
}

/** Follows provider redirects inside the issuer until an interaction page or the client callback. */
export async function follow(
  agent: Agent,
  location: string,
): Promise<{ status: number; location: string; text: string }> {
  let next = location;
  for (let hop = 0; hop < 10; hop += 1) {
    const url = new URL(next, 'http://127.0.0.1');
    if (url.hostname !== '127.0.0.1') return { status: 302, location: next, text: '' };
    const response = await agent.get(`${url.pathname}${url.search}`);
    if (response.status >= 300 && response.status < 400 && response.headers['location']) {
      next = response.headers['location'];
      continue;
    }
    return { status: response.status, location: `${url.pathname}${url.search}`, text: response.text };
  }
  throw new Error('too many redirects');
}

export function interactionUid(path: string): string {
  const match = /\/interaction\/([^/?]+)/.exec(path);
  if (!match?.[1]) throw new Error(`not an interaction path: ${path}`);
  return match[1];
}
