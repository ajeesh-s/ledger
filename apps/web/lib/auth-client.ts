// apps/web/lib/auth-client.ts
// Better Auth React client instance for web app.

import { createAuthClient } from "better-auth/react";

export const authClient = createAuthClient({
  baseURL: process.env["NEXT_PUBLIC_API_URL"] ?? "http://localhost:4000",
});
