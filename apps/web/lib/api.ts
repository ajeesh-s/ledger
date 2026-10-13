// apps/web/lib/api.ts
// Client API helper for communicating with Fastify backend

export function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const envUrl = process.env.NEXT_PUBLIC_API_URL;
    const hostname = window.location?.hostname || "";
    const isLocalhost = hostname === "localhost" || hostname === "127.0.0.1";

    if (envUrl && (!envUrl.includes("localhost") || isLocalhost)) {
      return envUrl;
    }

    if (!isLocalhost && window.location?.origin) {
      return window.location.origin;
    }
  }

  return process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000";
}

export async function fetchApi<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const url = `${baseUrl}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  if (typeof window !== "undefined") {
    const activeEmail = localStorage.getItem("ledger_user_email");
    if (activeEmail) {
      headers.set("x-user-email", activeEmail);
    }
  }

  const response = await fetch(url, {
    ...options,
    headers,
    credentials: "include",
  });

  if (!response.ok) {
    let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
    try {
      const errJson = await response.json();
      if (errJson.error?.message) {
        errorMessage = errJson.error.message;
      }
    } catch (_) {}
    throw Object.assign(new Error(errorMessage), { status: response.status });
  }

  return response.json();
}
