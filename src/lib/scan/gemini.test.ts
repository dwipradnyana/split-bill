import { describe, expect, it } from "vitest";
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

  it("says quota on 429", async () => {
    const { f } = fakeFetch(() => reply({ error: {} }, 429));
    const r = await createGeminiReader({ apiKey: "k", model: "m", fetch: f })(
      image,
    );
    expect(r).toEqual({ ok: false, error: "quota" });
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
