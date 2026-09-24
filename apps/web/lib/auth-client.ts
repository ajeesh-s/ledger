// apps/web/lib/auth-client.ts
// Better Auth React client instance for web app.

import { createAuthClient } from "better-auth/react";

function getApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const envUrl = process.env.NEXT_PUBLIC_API_URL;
    const isLocalhost = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";

    // If NEXT_PUBLIC_API_URL is set to a real remote domain, use it
    if (envUrl && (!envUrl.includes("localhost") || isLocalhost)) {
      return envUrl;
    }

    // In production browser (calmcoins.com or non-localhost), return window.location.origin to use Next.js rewrites
    if (!isLocalhost) {
      return window.location.origin;
    }
  }

  return process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000";
}

export const authClient = createAuthClient({
  baseURL: getApiBaseUrl(),
});
