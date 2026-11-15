// Danaco Agent [danaco-agent-5-0] · Danaco Code CLI by Danaco Official
import axe from 'axe-core';

const standards = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];
const rulesNeedingLayoutOrPage = { 'color-contrast': { enabled: false }, region: { enabled: false } };

export async function accessibilityViolations(root: Element): Promise<string[]> {
  const result = await axe.run(root, {
    runOnly: { type: 'tag', values: standards },
    rules: rulesNeedingLayoutOrPage,
    iframes: false,
  });
  return result.violations.map(
    (violation) => `${violation.id}: ${violation.nodes.map((node) => node.target.join(' ')).join(' | ')}`,
  );
}
