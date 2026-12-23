import { describe, expect, it } from "vitest";
import { createLimiter } from "../../src/server/limiter";

describe("createLimiter", () => {
  it("allows the maximum, then refuses until the period has passed", () => {
    const isAllowed = createLimiter(2, 1000);
    expect(isAllowed("sam", 0)).toBe(true);
    expect(isAllowed("sam", 500)).toBe(true);
    expect(isAllowed("sam", 999)).toBe(false);
    expect(isAllowed("sam", 1000)).toBe(true); // the first one is forgotten
    expect(isAllowed("sam", 1001)).toBe(false);
  });

  it("counts each key separately", () => {
    const isAllowed = createLimiter(1, 1000);
    expect(isAllowed("sam", 0)).toBe(true);
    expect(isAllowed("alex", 0)).toBe(true);
    expect(isAllowed("sam", 1)).toBe(false);
  });

  it("doesn't count refused requests", () => {
    const isAllowed = createLimiter(1, 1000);
    isAllowed("sam", 0);
    expect(isAllowed("sam", 900)).toBe(false);
    expect(isAllowed("sam", 1000)).toBe(true);
  });
});
