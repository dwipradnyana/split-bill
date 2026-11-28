/**
 * The one module that knows about the AI provider (NFR-9a, decision 23).
 * It calls Google Gemini's REST API with plain fetch, so swapping providers
 * means replacing this file only. It never logs the photo or the reply.
 */

export type ProviderError = "quota" | "unreadable" | "down";

export type ProviderResult =
  { ok: true; reply: unknown } | { ok: false; error: ProviderError };

export type ReceiptReader = (
  image: { base64: string; mimeType: string },
  signal?: AbortSignal,
) => Promise<ProviderResult>;

const amount = { type: "NUMBER" } as const;
const extra = {
  type: "OBJECT",
  properties: { amount, percent: { type: "NUMBER" } },
  required: ["amount"],
} as const;

/** The JSON shape Gemini must answer with; parseScanReply checks it again. */
export const RECEIPT_SCHEMA = {
  type: "OBJECT",
  properties: {
    place: { type: "STRING" },
    date: { type: "STRING" },
    currency: { type: "STRING" },
    items: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          name: { type: "STRING" },
          quantity: { type: "INTEGER" },
          unitPrice: amount,
          unsure: { type: "STRING", enum: ["name", "quantity", "price"] },
        },
        required: ["name", "quantity", "unitPrice"],
      },
    },
    service: extra,
    tax: extra,
    discounts: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { label: { type: "STRING" }, amount },
        required: ["amount"],
      },
    },
    total: amount,
  },
  required: ["items"],
} as const;

export const RECEIPT_PROMPT = [
  "Read this restaurant or shop receipt and return its contents as JSON.",
  "- place: the restaurant or shop name. date: the date as YYYY-MM-DD, only if printed.",
  "- currency: an ISO 4217 code, only if it can be told from the receipt (for example Rp or PB1 means IDR). Leave it out otherwise.",
  "- items: one entry per ordered line. quantity is a whole number; unitPrice is the price of ONE unit (line total divided by quantity).",
  "- Amounts are plain numbers in the currency's main unit, exactly as printed, without thousands separators: 50.000 rupiah is 50000, $12.50 is 12.5.",
  "- service and tax: the printed amount, plus percent if a percentage is printed. discounts: each discount line as a positive amount.",
  "- total: the final total printed on the receipt.",
  "- Ignore table number, cashier, payment method, cash paid, change and loyalty lines.",
  '- If a field of an item is hard to read, set unsure to "name", "quantity" or "price".',
  "- If this is not a receipt or no items can be read, return an empty items list.",
].join("\n");

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

export function createGeminiReader(opts: {
  apiKey: string;
  model: string;
  fetch?: typeof fetch;
  timeoutMs?: number;
}): ReceiptReader {
  const doFetch = opts.fetch ?? fetch;
  const url = `${BASE}/${encodeURIComponent(opts.model)}:generateContent`;

  return async (image, signal) => {
    const timeout = AbortSignal.timeout(opts.timeoutMs ?? 25_000);
    let res: Response;
    try {
      res = await doFetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": opts.apiKey,
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [
                {
                  inline_data: {
                    mime_type: image.mimeType,
                    data: image.base64,
                  },
                },
                { text: RECEIPT_PROMPT },
              ],
            },
          ],
          generationConfig: {
            responseMimeType: "application/json",
            responseSchema: RECEIPT_SCHEMA,
            temperature: 0,
          },
        }),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      });
    } catch {
      return { ok: false, error: "down" };
    }

    if (res.status === 429) return { ok: false, error: "quota" };
    if (!res.ok) {
      // A 400 means Gemini refused the image itself (bad or unsupported data).
      return { ok: false, error: res.status === 400 ? "unreadable" : "down" };
    }

    try {
      const body = (await res.json()) as {
        candidates?: {
          finishReason?: string;
          content?: { parts?: { text?: string }[] };
        }[];
      };
      const candidate = body.candidates?.[0];
      const text = candidate?.content?.parts?.[0]?.text;
      if (!text || (candidate.finishReason ?? "STOP") !== "STOP") {
        return { ok: false, error: "unreadable" };
      }
      return { ok: true, reply: JSON.parse(text) };
    } catch {
      return { ok: false, error: "unreadable" };
    }
  };
}
