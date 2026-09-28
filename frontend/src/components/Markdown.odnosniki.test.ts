import { describe, expect, it } from "vitest";

import { renderMarkdown } from "./Markdown";

describe("odnośniki w Markdown", () => {
  it("wewnętrzne zostają w tej samej karcie", () => {
    const html = renderMarkdown("[cennik](/portal/cennik) i [pytania](#pytania)", false);
    expect(html).toContain('href="/portal/cennik"');
    expect(html).not.toContain("_blank");
  });

  it("zewnętrzne i adresy „//” otwierają się w nowej karcie z rel", () => {
    for (const adres of ["https://example.com/", "//example.com/"]) {
      const html = renderMarkdown(`[strona](${adres})`, false);
      expect(html).toContain('target="_blank"');
      expect(html).toContain('rel="noopener noreferrer"');
    }
  });
});
