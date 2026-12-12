import { describe, expect, test } from "bun:test";
import app from "../src/index";

const HTML = "<!doctype html><html><body>Clipboard</body></html>";
const RAW = "第一行\nsecond line\r\n<raw> & \"quoted\" 😀\n";

const browsers = [
  [
    "Chrome",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  ],
  [
    "Safari",
    "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  ],
  [
    "Firefox",
    "Mozilla/5.0 (X11; Linux x86_64; rv:132.0) Gecko/20100101 Firefox/132.0",
  ],
  [
    "Edge",
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0",
  ],
  [
    "iPhone Safari",
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  ],
  [
    "Android Chrome",
    "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  ],
  [
    "Android Chrome on CUBOT",
    "Mozilla/5.0 (Linux; Android 10; CUBOT X30) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  ],
];

const nonBrowsers = [
  ["curl", "curl/8.7.1"],
  ["wget", "Wget/1.21.4"],
  ["Python", "python-requests/2.32.3"],
  ["empty user agent", ""],
  ["missing user agent", undefined],
  [
    "bot with browser tokens",
    "Mozilla/5.0 AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 Googlebot/2.1",
  ],
  [
    "crawler with browser tokens",
    "Mozilla/5.0 AppleWebKit/537.36 Chrome/131.0.0.0 Safari/537.36 ExampleCrawler/1.0",
  ],
  [
    "spider with browser tokens",
    "Mozilla/5.0 Gecko/20100101 Firefox/132.0 ExampleSpider/1.0",
  ],
  [
    "slurp with browser tokens",
    "Mozilla/5.0 AppleWebKit/605.1.15 Version/18.1 Safari/605.1.15 Slurp",
  ],
];

function createEnvironment(entries: Record<string, string> = { example: RAW }) {
  const values = new Map(Object.entries(entries));
  const reads: string[] = [];
  const assetRequests: Request[] = [];

  return {
    values,
    reads,
    assetRequests,
    env: {
      CLIPBOARD_KV: {
        async get(key: string) {
          reads.push(key);
          return values.get(key) ?? null;
        },
        async put(key: string, value: string) {
          values.set(key, value);
        },
        async delete(key: string) {
          values.delete(key);
        },
      },
      ASSETS: {
        async fetch(request: Request) {
          assetRequests.push(request);
          return new Response(HTML, {
            headers: {
              "Content-Type": "text/html; charset=utf-8",
              "Cache-Control": "max-age=0",
              Vary: "Accept-Encoding",
              "X-Asset-Response": "preserved",
            },
          });
        },
      },
    },
  };
}

function requestOptions(userAgent?: string, method = "GET") {
  const headers = new Headers();
  if (userAgent !== undefined) headers.set("User-Agent", userAgent);
  return { method, headers };
}

function expectNegotiatedHeaders(response: Response) {
  const vary = response.headers
    .get("Vary")
    ?.split(",")
    .map((value) => value.trim().toLowerCase());
  expect(vary).toContain("user-agent");
  expect(response.headers.get("Cache-Control")).toBe("no-store");
}

describe("clipboard URL content negotiation", () => {
  for (const [name, userAgent] of browsers) {
    for (const key of ["example", "missing"]) {
      test(`${name} receives the frontend for ${key}`, async () => {
        const { env, reads, assetRequests } = createEnvironment();
        const response = await app.request(`/${key}`, requestOptions(userAgent), env);

        expect(response.status).toBe(200);
        expect(response.headers.get("Content-Type")).toContain("text/html");
        expect(await response.text()).toBe(HTML);
        expect(reads).toEqual([]);
        expect(assetRequests).toHaveLength(1);
        expect(response.headers.get("X-Asset-Response")).toBe("preserved");
        expect(response.headers.get("Vary")?.toLowerCase()).toContain("accept-encoding");
        expectNegotiatedHeaders(response);
      });
    }
  }

  for (const [name, userAgent] of nonBrowsers) {
    test(`${name} receives the exact raw clipboard text`, async () => {
      const { env, reads, assetRequests } = createEnvironment();
      const response = await app.request("/example", requestOptions(userAgent), env);

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toContain("text/plain");
      expect(await response.text()).toBe(RAW);
      expect(reads).toEqual(["example"]);
      expect(assetRequests).toHaveLength(0);
      expectNegotiatedHeaders(response);
    });
  }

  test("missing clipboard content returns a plain text 404", async () => {
    const { env, assetRequests } = createEnvironment();
    const response = await app.request("/missing", requestOptions("curl/8.7.1"), env);

    expect(response.status).toBe(404);
    expect(response.headers.get("Content-Type")).toContain("text/plain");
    expect(assetRequests).toHaveLength(0);
    expectNegotiatedHeaders(response);
  });

  test("query parameters preserve the raw clipboard response", async () => {
    const { env, reads, assetRequests } = createEnvironment();
    const response = await app.request("/example?download=1", requestOptions("curl/8.7.1"), env);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("text/plain");
    expect(await response.text()).toBe(RAW);
    expect(reads).toEqual(["example"]);
    expect(assetRequests).toHaveLength(0);
    expectNegotiatedHeaders(response);
  });

  test("all allowed key characters and the 128-character limit are supported", async () => {
    const key = `Ab_9-${"x".repeat(123)}`;
    const { env } = createEnvironment({ [key]: RAW });
    const response = await app.request(`/${key}`, requestOptions("curl/8.7.1"), env);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(RAW);
    expectNegotiatedHeaders(response);
  });

  for (const [name, userAgent] of [browsers[0], nonBrowsers[0]]) {
    for (const key of ["example", "missing"]) {
      test(`${name} HEAD matches GET headers and status for ${key}, with no body`, async () => {
        const { env } = createEnvironment();
        const get = await app.request(`/${key}`, requestOptions(userAgent), env);
        const head = await app.request(`/${key}`, requestOptions(userAgent, "HEAD"), env);

        expect(head.status).toBe(get.status);
        expect(head.headers.get("Content-Type")).toBe(get.headers.get("Content-Type"));
        expect(head.headers.get("Vary")).toBe(get.headers.get("Vary"));
        expectNegotiatedHeaders(head);
        expect(await head.text()).toBe("");
      });
    }
  }
});

describe("other request paths", () => {
  for (const path of ["/", "/assets/app.js", "/index.html", "/nested/path", "/invalid!", `/${"x".repeat(129)}`]) {
    test(`${path} continues to use ASSETS for a command line client`, async () => {
      const { env, reads, assetRequests } = createEnvironment();
      const response = await app.request(path, requestOptions("curl/8.7.1"), env);

      expect(response.status).toBe(200);
      expect(await response.text()).toBe(HTML);
      expect(reads).toEqual([]);
      expect(assetRequests).toHaveLength(1);
      expect(new URL(assetRequests[0].url).pathname).toBe(path);
      expect(response.headers.get("Cache-Control")).toBe("max-age=0");
      expect(response.headers.get("Vary")).toBe("Accept-Encoding");
    });
  }

  test("GET API responses remain JSON for both browser and command line clients", async () => {
    for (const userAgent of [browsers[0][1], "curl/8.7.1"]) {
      const { env, assetRequests } = createEnvironment();
      const response = await app.request("/api/example", requestOptions(userAgent), env);

      expect(response.status).toBe(200);
      expect(response.headers.get("Content-Type")).toContain("application/json");
      expect(await response.json()).toEqual({ key: "example", value: RAW });
      expect(assetRequests).toHaveLength(0);
    }
  });

  test("missing API content retains its JSON 404 response", async () => {
    const { env } = createEnvironment();
    const response = await app.request("/api/missing", requestOptions("curl/8.7.1"), env);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ key: "missing", value: null });
  });

  test("PUT API responses remain JSON and content can be read raw afterward", async () => {
    const { env } = createEnvironment({});
    const response = await app.request("/api/example", {
      method: "PUT",
      headers: { "Content-Type": "application/json", "User-Agent": "curl/8.7.1" },
      body: JSON.stringify({ value: RAW }),
    }, env);

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toContain("application/json");
    expect(await response.json()).toEqual({ key: "example", value: RAW });

    const raw = await app.request("/example", requestOptions("curl/8.7.1"), env);
    expect(await raw.text()).toBe(RAW);
  });

  test("PUT rejects a JSON null body instead of throwing", async () => {
    const { env } = createEnvironment();
    const response = await app.request("/api/example", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: "null",
    }, env);

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "`value` must be a string" });
  });
});
