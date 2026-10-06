import { describe, expect, it } from 'vitest';
import { checkRule, decodeRules, encodeRules, quote, type Rule, rulesToSieve } from './sieve.js';

const newsletter: Rule = {
  name: 'Newsletter',
  field: 'from',
  match: 'contains',
  value: 'news@',
  actions: [{ type: 'move', folder: 'Newsletters' }, { type: 'read' }],
  stop: true,
};

describe('message rules as Sieve', () => {
  it('quotes strings the way Sieve expects', () => {
    expect(quote('a"b\\c')).toBe('"a\\"b\\\\c"');
  });

  it('renders tests and actions in order', () => {
    const script = rulesToSieve([
      newsletter,
      {
        name: 'Szef\nważne',
        field: 'subject',
        match: 'is',
        value: 'Pilne',
        actions: [{ type: 'flag' }, { type: 'forward', address: 'ja@example.com' }, { type: 'discard' }],
        stop: false,
      },
      {
        name: 'Do mnie',
        field: 'to',
        match: 'contains',
        value: 'jan',
        actions: [{ type: 'flag' }],
        stop: false,
      },
    ]);
    expect(script).toBe(
      [
        'require ["copy", "fileinto", "imap4flags"];',
        '',
        '# Newsletter',
        'if address :contains "from" "news@" {',
        '  fileinto "Newsletters";',
        '  addflag "\\\\Seen";',
        '  stop;',
        '}',
        '',
        '# Szef ważne',
        'if header :is "subject" "Pilne" {',
        '  addflag "\\\\Flagged";',
        '  redirect :copy "ja@example.com";',
        '  discard;',
        '}',
        '',
        '# Do mnie',
        'if address :contains "to" "jan" {',
        '  addflag "\\\\Flagged";',
        '}',
        '',
      ].join('\n'),
    );
    expect(rulesToSieve([])).toBe('require ["fileinto", "imap4flags"];\n');
  });

  it('keeps the rules readable from the stored script', () => {
    const script = encodeRules([newsletter]);
    expect(decodeRules(script)).toEqual([newsletter]);
    expect(decodeRules('require ["fileinto"];')).toEqual([]);
    expect(decodeRules('# nexus-rules {broken')).toEqual([]);
    expect(decodeRules('# nexus-rules {"a":1}')).toEqual([]);
    expect(decodeRules(null)).toEqual([]);
    expect(decodeRules(undefined)).toEqual([]);
  });

  it('reports rules that would do nothing or forward nowhere', () => {
    expect(checkRule(newsletter)).toEqual([]);
    expect(
      checkRule({
        ...newsletter,
        value: ' ',
        actions: [
          { type: 'forward', address: 'not an address' },
          { type: 'move', folder: ' ' },
        ],
      }),
    ).toEqual(['empty-value', 'invalid-forward', 'empty-folder']);
    expect(checkRule({ ...newsletter, actions: [] })).toEqual(['no-actions']);
  });
});
