/**
 * Message rules edited in the webmail and stored on the server as one Sieve script (RFC 5228), so
 * they apply to every client and to mail that arrives while nobody is signed in.
 */
export type RuleField = 'from' | 'to' | 'subject';
export type RuleMatch = 'contains' | 'is';

export type RuleAction =
  | { type: 'move'; folder: string }
  | { type: 'flag' }
  | { type: 'read' }
  | { type: 'forward'; address: string }
  | { type: 'discard' };

export interface Rule {
  name: string;
  field: RuleField;
  match: RuleMatch;
  value: string;
  actions: RuleAction[];
  /** Stop evaluating the following rules once this one matched. */
  stop: boolean;
}

/** Sieve quoted string: backslash and double quote are the only characters that need escaping. */
export function quote(value: string): string {
  return `"${value.replace(/[\\"]/g, (character) => `\\${character}`)}"`;
}

const ADDRESS = /^[^\s@<>(),;:"]+@[^\s@<>(),;:".]+(?:\.[^\s@<>(),;:".]+)+$/;

function test(rule: Rule): string {
  const comparator = rule.match === 'is' ? ':is' : ':contains';
  if (rule.field === 'subject') return `header ${comparator} "subject" ${quote(rule.value)}`;
  return `address ${comparator} ${quote(rule.field)} ${quote(rule.value)}`;
}

function action(entry: RuleAction): string {
  switch (entry.type) {
    case 'move':
      return `fileinto ${quote(entry.folder)};`;
    case 'flag':
      return 'addflag "\\\\Flagged";';
    case 'read':
      return 'addflag "\\\\Seen";';
    case 'forward':
      return `redirect :copy ${quote(entry.address)};`;
    case 'discard':
      return 'discard;';
  }
}

export type RuleProblem = 'empty-value' | 'no-actions' | 'invalid-forward' | 'empty-folder';

/** Problems that would make a rule useless or dangerous; an empty list means the rule is valid. */
export function checkRule(rule: Rule): RuleProblem[] {
  const problems: RuleProblem[] = [];
  if (!rule.value.trim()) problems.push('empty-value');
  if (rule.actions.length === 0) problems.push('no-actions');
  for (const entry of rule.actions) {
    if (entry.type === 'forward' && !ADDRESS.test(entry.address.trim())) problems.push('invalid-forward');
    if (entry.type === 'move' && !entry.folder.trim()) problems.push('empty-folder');
  }
  return problems;
}

/**
 * Renders the rules in order. Forwarding keeps a copy (`redirect :copy`, RFC 3894) and the server
 * adds loop protection, so a forward to an address that forwards back does not bounce forever.
 */
export function rulesToSieve(rules: readonly Rule[]): string {
  const extensions = new Set<string>(['fileinto', 'imap4flags']);
  if (rules.some((rule) => rule.actions.some((entry) => entry.type === 'forward'))) extensions.add('copy');
  const lines = [`require [${[...extensions].sort().map(quote).join(', ')}];`];
  for (const rule of rules) {
    lines.push('', `# ${rule.name.replace(/[\r\n]+/g, ' ')}`, `if ${test(rule)} {`);
    for (const entry of rule.actions) lines.push(`  ${action(entry)}`);
    if (rule.stop) lines.push('  stop;');
    lines.push('}');
  }
  return `${lines.join('\n')}\n`;
}

const MARKER = '# nexus-rules ';

/**
 * The script carries its rules as a JSON comment on the first line, so the editor reads back exactly
 * what the person saved rather than parsing Sieve.
 */
export function encodeRules(rules: readonly Rule[]): string {
  return `${MARKER}${JSON.stringify(rules)}\n${rulesToSieve(rules)}`;
}

export function decodeRules(script: string | null | undefined): Rule[] {
  const first = script?.split('\n', 1)[0] ?? '';
  if (!first.startsWith(MARKER)) return [];
  try {
    const parsed: unknown = JSON.parse(first.slice(MARKER.length));
    return Array.isArray(parsed) ? (parsed as Rule[]) : [];
  } catch {
    return [];
  }
}
