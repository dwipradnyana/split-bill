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

/**
 * Amounts are asked for as text: a number such as 50.000 would parse as 50
 * in JSON, while the string "50.000" reaches parseAmount intact (FR-39).
 */
const amount = { type: "STRING" } as const;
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
  '- Amounts are strings with the digits exactly as printed, without currency symbols: for example "50.000" for 50 thousand rupiah, "12.50" for $12.50.',
  "- service and tax: the printed amount, plus percent if a percentage is printed. discounts: each discount line as a positive amount.",
  "- total: the final total printed on the receipt.",
  "- Ignore table number, cashier, payment method, cash paid, change and loyalty lines.",
  '- If a field of an item is hard to read, set unsure to "name", "quantity" or "price".',
  "- If this is not a receipt or no items can be read, return an empty items list.",
].join("\n");

const BASE = "https://generativelanguage.googleapis.com/v1beta/models";

/** Google's machine-readable error code (e.g. API_KEY_INVALID), or "". */
async function errorReason(res: Response): Promise<string> {
  try {
    const body = (await res.json()) as {
      error?: { status?: unknown; details?: { reason?: unknown }[] };
    };
    const reason = body.error?.details?.find(
      (d) => typeof d?.reason === "string",
    )?.reason;
    const code = typeof reason === "string" ? reason : body.error?.status;
    return typeof code === "string" && /^[A-Z_]{1,64}$/.test(code) ? code : "";
  } catch {
    return "";
  }
}

/**
 * Keeps every number as the text the model wrote, so an unquoted 50.000
 * stays "50.000" instead of becoming 50. Needs JSON.parse source access
 * (Node 22+); elsewhere numbers pass through unchanged.
 */
function keepNumberText(
  _key: string,
  value: unknown,
  context?: { source?: string },
): unknown {
  return typeof value === "number" && context?.source ? context.source : value;
}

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

    if (!res.ok) {
      const reason = await errorReason(res);
      // Only the status and Google's error code: never the message or body.
      console.error(`[api/scan] gemini ${res.status} ${reason}`.trim());
      if (res.status === 429) return { ok: false, error: "quota" };
      // A 400 is usually the image itself, but a bad key or an unsupported
      // region also come back as 400: those are our problem, not the photo's.
      const setup =
        reason === "API_KEY_INVALID" || reason === "FAILED_PRECONDITION";
      return {
        ok: false,
        error: res.status === 400 && !setup ? "unreadable" : "down",
      };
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
      return { ok: true, reply: JSON.parse(text, keepNumberText) };
    } catch {
      return { ok: false, error: "unreadable" };
    }
  };
}
