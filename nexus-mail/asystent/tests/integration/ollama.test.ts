import { describe, expect, it } from 'vitest';
import { buildConversation, ModelGateway, OllamaAdapter } from '../../packages/model-gateway/src/index.js';

const OLLAMA_URL = process.env['OLLAMA_URL'] ?? 'http://127.0.0.1:11434';
const OLLAMA_MODEL = process.env['OLLAMA_MODEL'] ?? 'qwen2.5:0.5b';

describe('streaming on a live Ollama', () => {
  it('streams several text chunks, usage and a finish reason through the gateway', async () => {
    const gateway = new ModelGateway([new OllamaAdapter({ baseUrl: OLLAMA_URL, model: OLLAMA_MODEL })]);
    const conversation = buildConversation('summarize', [
      {
        from: 'anna@example.com',
        to: ['jan@example.com'],
        subject: 'Spotkanie zespołu',
        date: '2026-09-30T08:00:00Z',
        text: 'Cześć Janie, spotkanie zespołu przenosimy na czwartek na 10:00 do sali B. Weź proszę raport kwartalny.',
      },
    ]);
    const texts: string[] = [];
    let provider: string | undefined;
    let done = false;
    let outputTokens = 0;
    for await (const chunk of gateway.stream({ messages: conversation, maxTokens: 80, temperature: 0 })) {
      if (chunk.provider) provider = chunk.provider;
      if (chunk.type === 'text') texts.push(chunk.text);
      if (chunk.type === 'usage') outputTokens = chunk.outputTokens;
      if (chunk.type === 'done') done = true;
    }
    expect(provider).toBe('ollama');
    expect(texts.length).toBeGreaterThan(1);
    expect(texts.join('').trim().length).toBeGreaterThan(0);
    expect(outputTokens).toBeGreaterThan(0);
    expect(done).toBe(true);
  });

  it('falls back to Ollama when the first provider is unreachable', async () => {
    const gateway = new ModelGateway([
      new OllamaAdapter({ baseUrl: 'http://127.0.0.1:9', model: OLLAMA_MODEL }),
      new OllamaAdapter({ baseUrl: OLLAMA_URL, model: OLLAMA_MODEL }),
    ]);
    let text = '';
    for await (const chunk of gateway.stream({
      messages: [{ role: 'user', content: 'Say OK.' }],
      maxTokens: 5,
    })) {
      if (chunk.type === 'text') text += chunk.text;
    }
    expect(text.length).toBeGreaterThan(0);
  });
});
