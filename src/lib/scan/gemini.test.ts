import { describe, expect, it, vi } from "vitest";
import { parseScanReply } from "./draft";
import { RECEIPT_PROMPT, RECEIPT_SCHEMA, createGeminiReader } from "./gemini";

const image = { base64: "AAEC", mimeType: "image/jpeg" };

function reply(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const textReply = (text: string, finishReason = "STOP") =>
  reply({ candidates: [{ content: { parts: [{ text }] }, finishReason }] });

function fakeFetch(answer: () => Promise<Response> | Response) {
  const calls: { url: string; init: RequestInit }[] = [];
  const f = (async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return answer();
  }) as unknown as typeof fetch;
  return { f, calls };
}

describe("createGeminiReader (NFR-9a)", () => {
  it("sends the photo, prompt and schema with the key in a header", async () => {
    const { f, calls } = fakeFetch(() => textReply('{"items":[]}'));
    const read = createGeminiReader({
      apiKey: "secret-key",
      model: "gemini-test",
      fetch: f,
    });
    const r = await read(image);
    expect(r).toEqual({ ok: true, reply: { items: [] } });

    const { url, init } = calls[0];
    expect(url).toBe(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-test:generateContent",
    );
    expect(url).not.toContain("secret-key");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("x-goog-api-key")).toBe("secret-key");
    const body = JSON.parse(String(init.body));
    expect(body.contents[0].parts).toEqual([
      { inline_data: { mime_type: "image/jpeg", data: "AAEC" } },
      { text: RECEIPT_PROMPT },
    ]);
    expect(body.generationConfig.responseMimeType).toBe("application/json");
    expect(body.generationConfig.responseSchema).toEqual(RECEIPT_SCHEMA);
  });

  it("says unreadable when the answer isn't usable JSON", async () => {
    for (const answer of [
      () => textReply("not json"),
      () => reply({ candidates: [] }),
      () => reply({}),
      () => textReply('{"items":[]}', "SAFETY"),
    ]) {
      const { f } = fakeFetch(answer);
      const r = await createGeminiReader({ apiKey: "k", model: "m", fetch: f })(
        image,
      );
      expect(r).toEqual({ ok: false, error: "unreadable" });
    }
  });

  it("keeps amounts exactly as printed, even an unquoted 50.000 (FR-39)", async () => {
    const { f } = fakeFetch(() =>
      textReply(
        '{"items":[{"name":"Nasi","quantity":1,"unitPrice":50.000}],"total":"Rp 161.700"}',
      ),
    );
    const r = await createGeminiReader({ apiKey: "k", model: "m", fetch: f })(
      image,
    );
    expect(r.ok).toBe(true);
    const draft = parseScanReply(r.ok ? r.reply : null, "IDR")!;
    expect(draft.items[0].unitPrice).toBe(50000);
    expect(draft.total).toBe(161700);
    // Amounts are asked for as text, so the printed digits reach parseAmount.
    const props = RECEIPT_SCHEMA.properties;
    expect(props.total.type).toBe("STRING");
    expect(props.items.items.properties.unitPrice.type).toBe("STRING");
  });

  it("tells a broken key or setup apart from a bad photo, and logs only the status", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const cases: [unknown, string][] = [
      [
        {
          error: {
            status: "INVALID_ARGUMENT",
            details: [{ reason: "API_KEY_INVALID" }],
          },
        },
        "down",
      ],
      [{ error: { status: "FAILED_PRECONDITION" } }, "down"],
      [
        { error: { status: "INVALID_ARGUMENT", message: "bad image" } },
        "unreadable",
      ],
    ];
    for (const [body, error] of cases) {
      const { f } = fakeFetch(() => reply(body, 400));
      const r = await createGeminiReader({
        apiKey: "secret-key",
        model: "m",
        fetch: f,
      })(image);
      expect(r).toEqual({ ok: false, error });
    }
    const lines = log.mock.calls.map((c) => c.join(" "));
    expect(lines).toHaveLength(3);
    expect(lines[0]).toContain("400");
    expect(lines[0]).toContain("API_KEY_INVALID");
    expect(lines.join(" ")).not.toContain("secret-key");
    expect(lines.join(" ")).not.toContain("bad image");
    log.mockRestore();
  });

  it("says quota when the daily quota is used up, busy for short-term limits", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const quota = (quotaId: string) => ({
      error: {
        status: "RESOURCE_EXHAUSTED",
        details: [
          {
            "@type": "type.googleapis.com/google.rpc.QuotaFailure",
            violations: [{ quotaId }],
          },
        ],
      },
    });
    const cases: [unknown, string][] = [
      [quota("GenerateRequestsPerDayPerProjectPerModel-FreeTier"), "quota"],
      [quota("GenerateRequestsPerMinutePerProjectPerModel-FreeTier"), "busy"],
      [{ error: {} }, "busy"],
    ];
    for (const [body, error] of cases) {
      const { f } = fakeFetch(() => reply(body, 429));
      const r = await createGeminiReader({ apiKey: "k", model: "m", fetch: f })(
        image,
      );
      expect(r).toEqual({ ok: false, error });
    }
    log.mockRestore();
  });

  it("says down on server errors, network errors and timeouts", async () => {
    const answers: (() => Promise<Response> | Response)[] = [
      () => reply({}, 500),
      () => reply({}, 503),
      () => Promise.reject(new TypeError("fetch failed")),
    ];
    for (const answer of answers) {
      const { f } = fakeFetch(answer);
      const r = await createGeminiReader({ apiKey: "k", model: "m", fetch: f })(
        image,
      );
      expect(r).toEqual({ ok: false, error: "down" });
    }

    const hang = (async (_url: string, init: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init.signal?.addEventListener("abort", () =>
          reject(new DOMException("aborted", "AbortError")),
        );
      })) as unknown as typeof fetch;
    const r = await createGeminiReader({
      apiKey: "k",
      model: "m",
      fetch: hang,
      timeoutMs: 10,
    })(image);
    expect(r).toEqual({ ok: false, error: "down" });
  });
});
