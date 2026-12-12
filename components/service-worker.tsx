"use client";

import { useEffect } from "react";

/** Registers the small offline helper in public/sw.js. Production only, so local work is never cached. */
export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch(() => {
      // Installing still works without it; only the offline page is missing.
    });
  }, []);
  return null;
}
