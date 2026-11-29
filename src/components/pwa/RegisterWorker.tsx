"use client";

import { useEffect } from "react";

/**
 * Registers the service worker that lets the app open offline (NFR-4).
 * Production only, and after the page has loaded, so it never slows the
 * first paint.
 */
export function RegisterWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;
    const register = () => {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .catch(() => undefined);
    };
    if (document.readyState === "complete") {
      register();
      return;
    }
    window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);
  return null;
}
