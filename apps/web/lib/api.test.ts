// apps/web/lib/api.test.ts
// Unit tests for web API client helper

import { describe, expect, it, vi, beforeEach } from "vitest";
import { fetchApi } from "./api";

describe("Web API Helper Unit Tests", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("adds Content-Type application/json header when body is provided", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ data: { status: "success" } }),
    } as any);

    await fetchApi("/v1/test", {
      method: "POST",
      body: JSON.stringify({ key: "val" }),
    });

    expect(fetchSpy).toHaveBeenCalled();
    const callArgs = fetchSpy.mock.calls[0];
    const headers = callArgs?.[1]?.headers as Headers;
    expect(headers?.get("Content-Type")).toBe("application/json");
  });

  it("attaches x-user-email header from localStorage if present", async () => {
    const mockStorage: Record<string, string> = { ledger_user_email: "alex@example.com" };
    (globalThis as any).window = globalThis;
    (globalThis as any).localStorage = {
      getItem: (key: string) => mockStorage[key] || null,
      setItem: (key: string, val: string) => { mockStorage[key] = val; },
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: true,
      json: async () => ({ data: [] }),
    } as any);

    await fetchApi("/v1/accounts");

    const callArgs = fetchSpy.mock.calls[0];
    const headers = callArgs?.[1]?.headers as Headers;
    expect(headers?.get("x-user-email")).toBe("alex@example.com");
  });

  it("throws descriptive error message on HTTP failure", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue({
      ok: false,
      status: 400,
      statusText: "Bad Request",
      json: async () => ({ error: { message: "Invalid payload input" } }),
    } as any);

    await expect(fetchApi("/v1/invalid")).rejects.toThrow("Invalid payload input");
  });
});
