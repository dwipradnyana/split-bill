import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryLimiter, type Limiter } from "../publish/ratelimit";
import { SCAN_MAX_BYTES, handleScan } from "./api";
import { WORKED_REPLY } from "./fixtures";
import type { ProviderResult, ReceiptReader } from "./gemini";

const bytes = new Uint8Array([0xff, 0xd8, 0xff, 0x01, 0x02, 0x03]);
const yes: Limiter = async () => true;
const no: Limiter = async () => false;

function request(
  body: BodyInit | null = bytes,
  headers: Record<string, string> = { "Content-Type": "image/jpeg" },
): Request {
  return new Request("http://localhost/api/scan", {
    method: "POST",
    body,
    headers,
  });
}

function reader(result: ProviderResult | (() => never)) {
  const calls: { base64: string; mimeType: string }[] = [];
  const read: ReceiptReader = async (image) => {
    calls.push(image);
    if (typeof result === "function") return result();
    return result;
  };
  return { read, calls };
}

const ok = (reply: unknown = WORKED_REPLY): ProviderResult => ({
  ok: true,
  reply,
});

async function errorOf(res: Response) {
  return ((await res.json()) as { error: string }).error;
}

let logs: unknown[][];
beforeEach(() => {
  logs = [];
  for (const m of ["error", "log", "warn", "info"] as const) {
    vi.spyOn(console, m).mockImplementation((...a) => void logs.push(a));
  }
});
afterEach(() => {
  vi.restoreAllMocks();
  // FR-50: nothing from the photo or the reply is ever logged.
  const all = JSON.stringify(logs);
  expect(all).not.toContain(Buffer.from(bytes).toString("base64"));
  expect(all).not.toContain("Nasi Goreng");
});

describe("handleScan (FR-43, NFR-12)", () => {
  it("reads a photo into a draft", async () => {
    const { read, calls } = reader(ok());
    const res = await handleScan(request(), {
      reader: read,
      perCaller: yes,
      daily: yes,
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("no-store");
    const body = (await res.json()) as { draft: { items: unknown[] } };
    expect(body.draft.items).toHaveLength(4);
    expect(calls[0]).toEqual({
      base64: Buffer.from(bytes).toString("base64"),
      mimeType: "image/jpeg",
    });
  });

  it("uses the fallback currency header when the receipt shows none", async () => {
    const { read } = reader(ok({ ...WORKED_REPLY, currency: undefined }));
    const res = await handleScan(
      request(bytes, {
        "Content-Type": "image/jpeg",
        "X-Fallback-Currency": "SGD",
      }),
      { reader: read, perCaller: yes, daily: yes },
    );
    const body = (await res.json()) as { draft: { currency: string } };
    expect(body.draft.currency).toBe("SGD");
  });

  it("answers 503 when scanning isn't set up", async () => {
    const res = await handleScan(request(), {
      reader: null,
      perCaller: yes,
      daily: yes,
    });
    expect(res.status).toBe(503);
    expect(await errorOf(res)).toBe("scan_unavailable");
  });

  it("rejects non-images and big uploads without using up the daily cap", async () => {
    const { read, calls } = reader(ok());
    const daily = createMemoryLimiter(1, 60_000);
    const deps = { reader: read, perCaller: yes, daily };

    const wrongType = await handleScan(
      request("hi", { "Content-Type": "text/plain" }),
      deps,
    );
    expect(wrongType.status).toBe(415);
    expect(await errorOf(wrongType)).toBe("bad_type");

    const big = await handleScan(
      request(new Uint8Array(SCAN_MAX_BYTES + 1)),
      deps,
    );
    expect(big.status).toBe(413);
    expect(await errorOf(big)).toBe("too_large");

    const declared = await handleScan(
      request(bytes, {
        "Content-Type": "image/jpeg",
        "Content-Length": String(SCAN_MAX_BYTES + 1),
      }),
      deps,
    );
    expect(declared.status).toBe(413);
    expect(calls).toHaveLength(0);

    // The one daily slot is still free.
    expect((await handleScan(request(), deps)).status).toBe(200);
  });

  it("limits each caller and the whole app", async () => {
    const { read } = reader(ok());
    const perCaller = await handleScan(request(), {
      reader: read,
      perCaller: no,
      daily: yes,
    });
    expect(perCaller.status).toBe(429);
    // The hourly window: retrying sooner can't succeed for sure.
    expect(perCaller.headers.get("Retry-After")).toBe("3600");
    expect(await errorOf(perCaller)).toBe("rate_limited");

    const daily = await handleScan(request(), {
      reader: read,
      perCaller: yes,
      daily: no,
    });
    expect(daily.status).toBe(429);
    expect(await errorOf(daily)).toBe("daily_limit");
  });

  it("maps reader failures to clear errors (FR-51, NFR-12b)", async () => {
    const cases: [ProviderResult | (() => never), number, string][] = [
      [{ ok: false, error: "quota" }, 429, "daily_limit"],
      [{ ok: false, error: "busy" }, 429, "rate_limited"],
      [{ ok: false, error: "unreadable" }, 422, "unreadable"],
      [{ ok: false, error: "down" }, 503, "scan_error"],
      [ok({ items: [] }), 422, "no_items"],
      [
        () => {
          throw new Error("boom");
        },
        503,
        "scan_error",
      ],
    ];
    for (const [result, status, code] of cases) {
      const { read } = reader(result);
      const res = await handleScan(request(), {
        reader: read,
        perCaller: yes,
        daily: yes,
      });
      expect(res.status).toBe(status);
      expect(await errorOf(res)).toBe(code);
    }
  });
});
