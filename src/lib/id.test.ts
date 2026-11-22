import { afterEach, describe, expect, it, vi } from "vitest";
import { newId } from "./id";

afterEach(() => vi.unstubAllGlobals());

describe("newId", () => {
  it("uses randomUUID when available", () => {
    expect(newId()).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("falls back to getRandomValues outside secure contexts", () => {
    vi.stubGlobal("crypto", {
      getRandomValues: (a: Uint8Array) => a.fill(171),
    });
    expect(newId()).toBe("ab".repeat(16));
  });
});
