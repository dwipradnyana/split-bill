import { describe, expect, it } from "vitest";
import { scanReceipt } from "./client";
import { parseScanReply } from "./draft";
import { WORKED_REPLY } from "./fixtures";
import { fitSize } from "./image";

describe("fitSize (FR-42)", () => {
  it("fits the long side to 1600 px without upscaling", () => {
    expect(fitSize(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitSize(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitSize(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitSize(1000, 3)).toEqual({ width: 1000, height: 3 });
    expect(fitSize(9999, 1)).toEqual({ width: 1600, height: 1 });
  });
});

const photo = new Blob([new Uint8Array([1, 2, 3])], { type: "image/jpeg" });
const draft = parseScanReply(WORKED_REPLY, "IDR")!;

function answer(status: number, body: unknown) {
  const calls: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return Response.json(body, { status });
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe("scanReceipt (FR-51)", () => {
  it("posts the photo and returns the draft", async () => {
    const { f, calls } = answer(200, { draft });
    const r = await scanReceipt(photo, "IDR", undefined, f);
    expect(r).toEqual({ ok: true, draft });
    expect(calls[0].url).toBe("/api/scan");
    expect(calls[0].init.method).toBe("POST");
    const headers = new Headers(calls[0].init.headers);
    expect(headers.get("Content-Type")).toBe("image/jpeg");
    expect(headers.get("X-Fallback-Currency")).toBe("IDR");
    expect(new Uint8Array(calls[0].init.body as ArrayBuffer)).toEqual(
      new Uint8Array([1, 2, 3]),
    );
  });

  it("maps server answers to what the owner sees", async () => {
    const cases: [number, unknown, string][] = [
      [422, { error: "unreadable" }, "unreadable"],
      [422, { error: "no_items" }, "nothing"],
      [429, { error: "daily_limit" }, "limit"],
      [429, { error: "rate_limited" }, "limit"],
      [413, { error: "too_large" }, "unreadable"],
      [415, { error: "bad_type" }, "unreadable"],
      [503, { error: "scan_error" }, "down"],
      [500, "oops", "down"],
      [200, { draft: { items: "nope" } }, "down"],
    ];
    for (const [status, body, error] of cases) {
      const { f } = answer(status, body);
      expect(await scanReceipt(photo, "IDR", undefined, f)).toEqual({
        ok: false,
        error,
      });
    }
  });

  it("says offline when the request can't be sent, cancelled when aborted", async () => {
    const offline = (async () => {
      throw new TypeError("Failed to fetch");
    }) as unknown as typeof fetch;
    expect(await scanReceipt(photo, "IDR", undefined, offline)).toEqual({
      ok: false,
      error: "offline",
    });

    const controller = new AbortController();
    const hang = (async (_u: string, init: RequestInit) =>
      new Promise((_, reject) =>
        init.signal?.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        ),
      )) as unknown as typeof fetch;
    const pending = scanReceipt(photo, "IDR", controller.signal, hang);
    controller.abort();
    expect(await pending).toEqual({ ok: false, error: "cancelled" });
  });
});
