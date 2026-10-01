// apps/web/lib/auth-client.ts
// Better Auth React client instance for web app.

import { createAuthClient } from "better-auth/react";

function getAuthBaseUrl(): string {
  // In the browser, always use window.location.origin.
  // This ensures /api/auth/* goes through the Next.js rewrite proxy → API container.
  // Never point directly at the internal Docker service URL from the browser.
  if (typeof window !== "undefined") {
    return window.location.origin;
  }
  // Server-side rendering fallback (not used for auth calls)
  return process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000";
}

export const authClient = createAuthClient({
  baseURL: getAuthBaseUrl(),
});
