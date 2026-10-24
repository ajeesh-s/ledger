"use client";

import { useEffect } from "react";
import { initInstallApp } from "@/lib/install-app";

// Registered only in production builds (or locally with NEXT_PUBLIC_ENABLE_SW=1).
const SW_ENABLED = process.env.NODE_ENV === "production" || process.env["NEXT_PUBLIC_ENABLE_SW"] === "1";

// Kill switch: rebuild with NEXT_PUBLIC_DISABLE_SW=1 and every visitor's browser unregisters the worker
// and drops its caches on their next page load. (Alternatively replace public/sw.js with:
//   self.addEventListener("install", () => self.skipWaiting());
//   self.addEventListener("activate", (e) => e.waitUntil((async () => {
//     for (const k of await caches.keys()) if (k.startsWith("calmcoins-")) await caches.delete(k);
//     await self.registration.unregister();
//   })()));
// which also reaches browsers that never load a page with the new JS.)
const SW_KILLED = process.env["NEXT_PUBLIC_DISABLE_SW"] === "1";

/**
 * Registers /sw.js (offline fallback + cache for hashed static files) and starts listening for the
 * browser's install prompt as early as possible. Renders nothing.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    initInstallApp();
    if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;

    if (SW_KILLED || !SW_ENABLED) {
      // Also cleans up a worker left over from an earlier build or a local prod test.
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => Promise.all(regs.map((r) => r.unregister())))
        .catch(() => {});
      if ("caches" in window) {
        caches
          .keys()
          .then((keys) => Promise.all(keys.filter((k) => k.startsWith("calmcoins-")).map((k) => caches.delete(k))))
          .catch(() => {});
      }
      return;
    }

    let registration: ServiceWorkerRegistration | undefined;
    const register = () => {
      navigator.serviceWorker
        // updateViaCache "none": the browser always revalidates sw.js with the server.
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .then((r) => {
          registration = r;
        })
        .catch(() => {});
    };

    // Don't compete with the first page load.
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });

    // Installed apps can stay open for days: look for a new worker when brought back to the foreground.
    const onVisible = () => {
      if (document.visibilityState === "visible") registration?.update().catch(() => {});
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("load", register);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);

  return null;
}
