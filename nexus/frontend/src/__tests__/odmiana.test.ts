import { describe, expect, it } from "vitest";

import { liczbaNarzedzi, odmiana } from "../dane/odmiana";

describe("odmiana liczebnika", () => {
  it("dobiera formę jak w polszczyźnie", () => {
    expect([1, 2, 4, 5, 12, 14, 22, 82, 85, 112].map((n) => odmiana(n, "a", "b", "c"))).toEqual([
      "a", "b", "b", "c", "c", "c", "b", "b", "c", "c",
    ]);
    expect(liczbaNarzedzi(82)).toBe("82 narzędzia");
    expect(liczbaNarzedzi(81)).toBe("81 narzędzi");
  });
});
