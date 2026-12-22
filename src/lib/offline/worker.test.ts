import { describe, expect, it, vi } from "vitest";
import { APP_FILES, APP_PAGES, workerSource } from "./worker";

/**
 * Runs the real service-worker script against a small fake of the browser:
 * Map-backed caches, a scripted fetch and a `self` that records listeners.
 */

const ORIGIN = "https://app.test";

type Answer = { status?: number; body?: string; type?: string };

const keyOf = (input: RequestInfo | URL) => {
  const url = new URL(
    typeof input === "string" || input instanceof URL ? input : input.url,
    ORIGIN,
  );
  return url.origin === ORIGIN ? url.pathname + url.search : url.href;
};

function fakeCaches() {
  const store = new Map<string, Map<string, Response>>();
  const failPut = { on: false };
  const open = async (name: string) => {
    if (!store.has(name)) store.set(name, new Map());
    const c = store.get(name)!;
    return {
      put: async (req: RequestInfo, res: Response) => {
        if (failPut.on) throw new DOMException("full", "QuotaExceededError");
        c.set(keyOf(req), res);
      },
      match: async (req: RequestInfo) => c.get(keyOf(req))?.clone(),
      addAll: undefined,
    };
  };
  return {
    store,
    failPut,
    api: {
      open,
      keys: async () => [...store.keys()],
      delete: async (name: string) => store.delete(name),
      match: async (req: RequestInfo, opts?: { ignoreSearch?: boolean }) => {
        const key = opts?.ignoreSearch ? keyOf(req).split("?")[0] : keyOf(req);
        for (const c of store.values()) {
          const hit = c.get(key);
          if (hit) return hit.clone();
        }
        return undefined;
      },
    },
  };
}

function setup(answers: Record<string, Answer> = {}) {
  const caches = fakeCaches();
  const listeners = new Map<string, (e: unknown) => void>();
  const net = { offline: false, calls: [] as string[] };
  const fetch = vi.fn(async (input: RequestInfo) => {
    const key = keyOf(input);
    net.calls.push(key);
    if (net.offline) throw new TypeError("Failed to fetch");
    const a = answers[key.split("?")[0]] ?? { body: `net:${key}` };
    return new Response(a.body ?? `net:${key}`, {
      status: a.status ?? 200,
      headers: { "Content-Type": a.type ?? "text/html" },
    });
  });
  const self = {
    location: { origin: ORIGIN },
    addEventListener: (type: string, fn: (e: unknown) => void) =>
      listeners.set(type, fn),
    skipWaiting: vi.fn(async () => undefined),
    clients: { claim: vi.fn(async () => undefined) },
  };
  new Function("self", "caches", "fetch", workerSource("v2"))(
    self,
    caches.api,
    fetch,
  );

  function lifecycle(type: "install" | "activate") {
    let wait: Promise<unknown> = Promise.resolve();
    listeners.get(type)!({ waitUntil: (p: Promise<unknown>) => (wait = p) });
    return wait;
  }

  function request(
    path: string,
    opts: {
      mode?: string;
      method?: string;
      headers?: Record<string, string>;
    } = {},
  ) {
    let answered: Promise<Response> | null = null;
    const req = {
      url: new URL(path, ORIGIN).href,
      method: opts.method ?? "GET",
      mode: opts.mode ?? "no-cors",
      headers: new Headers(opts.headers),
    };
    listeners.get("fetch")!({
      request: req,
      respondWith: (p: Promise<Response>) => (answered = p),
    });
    return answered as Promise<Response> | null;
  }

  return { caches, net, fetch, self, lifecycle, request };
}

const cacheKeys = (env: ReturnType<typeof setup>, name = "splitbill-v2") => [
  ...(env.caches.store.get(name)?.keys() ?? []),
];

async function seed(
  env: ReturnType<typeof setup>,
  name: string,
  path: string,
  body: string,
) {
  const c = await env.caches.api.open(name);
  await c.put(path, new Response(body));
}

describe("service worker (NFR-4 offline)", () => {
  it("install stores every app page, file and the static assets they reference", async () => {
    const html =
      '<script src="/_next/static/chunks/a.js"></script><link rel="stylesheet" href="/_next/static/css/b.css">';
    const answers: Record<string, Answer> = {
      "/_next/static/css/b.css": {
        body: "@font-face{src:url(/_next/static/media/f.woff2)}",
        type: "text/css",
      },
    };
    for (const p of APP_PAGES) answers[p] = { body: html };
    const env = setup(answers);
    await env.lifecycle("install");

    const keys = cacheKeys(env);
    for (const p of [...APP_PAGES, ...APP_FILES]) expect(keys).toContain(p);
    expect(keys).toEqual(
      expect.arrayContaining([
        "/_next/static/chunks/a.js",
        "/_next/static/css/b.css",
        "/_next/static/media/f.woff2",
      ]),
    );
    expect(env.self.skipWaiting).toHaveBeenCalled();
  });

  it("install fails when a page can't be fetched, so the old version stays", async () => {
    const env = setup({ "/bill/items": { status: 500 } });
    await expect(env.lifecycle("install")).rejects.toBeTruthy();
  });

  it("activate deletes older app caches only and takes control", async () => {
    const env = setup();
    for (const name of ["splitbill-v1", "splitbill-v2", "other"]) {
      await seed(env, name, "/x", name);
    }
    await env.lifecycle("activate");
    expect([...env.caches.store.keys()].sort()).toEqual([
      "other",
      "splitbill-v2",
    ]);
    expect(env.self.clients.claim).toHaveBeenCalled();
  });

  it("pages come from the network when online and from the cache offline", async () => {
    const env = setup({ "/bill/items": { body: "newer deploy" } });
    await seed(env, "splitbill-v2", "/offline", "offline page");
    await seed(env, "splitbill-v2", "/bill/items", "installed page");

    const online = await env.request("/bill/items?x=1", { mode: "navigate" });
    expect(await online!.text()).toBe("newer deploy");

    // The saved copy stays the one this version installed: a page from a
    // newer deploy must never mix into it.
    env.net.offline = true;
    const cached = await env.request("/bill/items?y=2", { mode: "navigate" });
    expect(await cached!.text()).toBe("installed page");
    for (const path of ["/b/abc", "/nope"]) {
      const r = await env.request(path, { mode: "navigate" });
      expect(await r!.text()).toBe("offline page");
    }

    env.net.offline = false;
    await (await env.request("/b/abc", { mode: "navigate" }))!.text();
    expect(cacheKeys(env).some((k) => k.startsWith("/b/"))).toBe(false);
  });

  it("static files are served from the cache first", async () => {
    const env = setup();
    await seed(env, "splitbill-v2", "/_next/static/chunks/a.js", "cached a");
    const hit = await env.request("/_next/static/chunks/a.js");
    expect(await hit!.text()).toBe("cached a");
    expect(env.fetch).not.toHaveBeenCalled();

    const miss = await env.request("/_next/static/chunks/new.js");
    expect(await miss!.text()).toBe("net:/_next/static/chunks/new.js");
    await vi.waitFor(() =>
      expect(cacheKeys(env)).toContain("/_next/static/chunks/new.js"),
    );
  });

  it("install also stores chunks that other chunks load later", async () => {
    const answers: Record<string, Answer> = {
      "/_next/static/chunks/a.js": {
        body: 'import("x"),e.u=()=>"static/chunks/lazy.js"',
        type: "text/javascript",
      },
    };
    for (const p of APP_PAGES) {
      answers[p] = {
        body: '<script src="/_next/static/chunks/a.js"></script>',
      };
    }
    const env = setup(answers);
    await env.lifecycle("install");
    expect(cacheKeys(env)).toContain("/_next/static/chunks/lazy.js");
  });

  it("serves static files whatever their cache-busting query, without storing copies", async () => {
    const env = setup();
    await seed(env, "splitbill-v2", "/_next/static/media/f.woff2", "font");
    const hit = await env.request("/_next/static/media/f.woff2?1732870000");
    expect(await hit!.text()).toBe("font");
    expect(env.fetch).not.toHaveBeenCalled();

    const miss = await env.request("/_next/static/media/g.woff2?123");
    expect(await miss!.text()).toBe("net:/_next/static/media/g.woff2?123");
    await new Promise((r) => setTimeout(r, 10));
    expect(cacheKeys(env).filter((k) => k.includes("?"))).toEqual([]);
  });

  it("leaves API calls, POSTs, RSC requests and other sites alone", () => {
    const env = setup();
    expect(
      env.request("/bill/items", { method: "POST", mode: "navigate" }),
    ).toBeNull();
    expect(env.request("/api/scan")).toBeNull();
    expect(env.request("/bill/items", { headers: { RSC: "1" } })).toBeNull();
    expect(env.request("https://other.test/x.js")).toBeNull();
  });

  it("a full cache never breaks loading a page", async () => {
    const env = setup({ "/friends": { body: "friends page" } });
    env.caches.failPut.on = true;
    const r = await env.request("/friends", { mode: "navigate" });
    expect(await r!.text()).toBe("friends page");
  });
});
