export interface AssistantPolicy {
  localOnly: boolean;
  organizationLocalOnly: boolean;
  userLocalOnly: boolean;
}

const HEADERS = { 'x-requested-with': 'nexus', accept: 'application/json' };

/** The person's assistant privacy settings, kept by the control plane so the assistant service can enforce them. */
export class AssistantPolicyApi {
  constructor(private readonly fetchImpl: typeof fetch = (input, init) => fetch(input, init)) {}

  async get(): Promise<AssistantPolicy> {
    const response = await this.fetchImpl('/api/control/assistant-policy', { headers: HEADERS });
    if (!response.ok) throw new Error(`The mail service answered ${String(response.status)}`);
    return (await response.json()) as AssistantPolicy;
  }

  async setLocalOnly(localOnly: boolean): Promise<AssistantPolicy> {
    const response = await this.fetchImpl('/api/control/assistant-policy', {
      method: 'PUT',
      headers: { ...HEADERS, 'content-type': 'application/json' },
      body: JSON.stringify({ localOnly }),
    });
    if (!response.ok) throw new Error(`The mail service answered ${String(response.status)}`);
    return (await response.json()) as AssistantPolicy;
  }
}
