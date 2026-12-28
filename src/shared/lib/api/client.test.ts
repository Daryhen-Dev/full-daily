import { afterEach, describe, expect, it } from "bun:test";
import { ApiClientError, apiRequest } from "@/shared/lib/api/client";

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("apiRequest silent token refresh", () => {
  it("refreshes session once on 401 and retries original request", async () => {
    let refreshCalls = 0;
    let itemsCalls = 0;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/v1/auth/refresh") {
        refreshCalls += 1;
        return jsonResponse({ data: { accessToken: "new" } }, 200);
      }
      if (url === "/api/v1/activities/items") {
        itemsCalls += 1;
        if (itemsCalls === 1) {
          return jsonResponse(
            { error: { code: "UNAUTHORIZED", message: "Expired" } },
            401
          );
        }
        return jsonResponse({ data: [{ id: "act-1" }] }, 200);
      }
      throw new Error(`Unexpected URL: ${url}`);
    }) as typeof fetch;

    const data = await apiRequest<{ id: string }[]>("/api/v1/activities/items");
    expect(data).toEqual([{ id: "act-1" }]);
    expect(refreshCalls).toBe(1);
    expect(itemsCalls).toBe(2);
  });

  it("deduplicates concurrent 401s into a single refresh call (single-flight)", async () => {
    let refreshCalls = 0;
    let refreshed = false;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/v1/auth/refresh") {
        refreshCalls += 1;
        await new Promise((resolve) => setTimeout(resolve, 25));
        refreshed = true;
        return jsonResponse({ data: { accessToken: "rotated" } }, 200);
      }
      if (!refreshed) {
        return jsonResponse(
          { error: { code: "UNAUTHORIZED", message: "Expired" } },
          401
        );
      }
      return jsonResponse({ data: { ok: url } }, 200);
    }) as typeof fetch;

    const results = await Promise.all([
      apiRequest<{ ok: string }>("/api/v1/auth/me"),
      apiRequest<{ ok: string }>("/api/v1/activities/lists"),
      apiRequest<{ ok: string }>("/api/v1/activities/categories"),
      apiRequest<{ ok: string }>("/api/v1/activities/items"),
    ]);

    expect(refreshCalls).toBe(1);
    expect(results).toHaveLength(4);
    expect(results[0].ok).toBe("/api/v1/auth/me");
  });

  it("throws 401 without looping when refresh itself fails", async () => {
    let refreshCalls = 0;
    let meCalls = 0;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/v1/auth/refresh") {
        refreshCalls += 1;
        return jsonResponse(
          { error: { code: "UNAUTHORIZED", message: "Revoked" } },
          401
        );
      }
      meCalls += 1;
      return jsonResponse(
        { error: { code: "UNAUTHORIZED", message: "Expired" } },
        401
      );
    }) as typeof fetch;

    await expect(apiRequest("/api/v1/auth/me")).rejects.toBeInstanceOf(
      ApiClientError
    );
    expect(refreshCalls).toBe(1);
    expect(meCalls).toBe(1);
  });

  it("never calls refresh when login itself returns 401", async () => {
    let refreshCalls = 0;

    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/v1/auth/refresh") {
        refreshCalls += 1;
      }
      return jsonResponse(
        { error: { code: "UNAUTHORIZED", message: "Invalid credentials" } },
        401
      );
    }) as typeof fetch;

    await expect(
      apiRequest("/api/v1/auth/login", { method: "POST", body: "{}" })
    ).rejects.toThrow("Invalid credentials");
    expect(refreshCalls).toBe(0);
  });

  it("does not wedge refreshInFlight when fetch throws synchronously", async () => {
    let refreshAttempts = 0;
    let meAttempts = 0;

    globalThis.fetch = ((input: RequestInfo | URL) => {
      const url = String(input);
      if (url === "/api/v1/auth/refresh") {
        refreshAttempts += 1;
        if (refreshAttempts === 1) {
          throw new Error("Synchronous fetch failure");
        }
        return Promise.resolve(jsonResponse({ data: { accessToken: "ok" } }, 200));
      }
      meAttempts += 1;
      if (meAttempts <= 2) {
        return Promise.resolve(
          jsonResponse(
            { error: { code: "UNAUTHORIZED", message: "Expired" } },
            401
          )
        );
      }
      return Promise.resolve(jsonResponse({ data: { id: "user-1" } }, 200));
    }) as typeof fetch;

    // First call hits sync throw in refresh -> rejects cleanly and releases lock
    await expect(apiRequest("/api/v1/auth/me")).rejects.toBeInstanceOf(
      ApiClientError
    );
    expect(refreshAttempts).toBe(1);

    // Subsequent call must still invoke refresh instead of returning cached false
    const data = await apiRequest<{ id: string }>("/api/v1/auth/me");
    expect(data).toEqual({ id: "user-1" });
    expect(refreshAttempts).toBe(2);
  });
});
