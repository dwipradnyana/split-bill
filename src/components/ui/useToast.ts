"use client";

import { useCallback, useEffect, useState } from "react";

const SHOWN_MS = 5000;

/** A short message that goes away by itself. A new one starts the time again. */
export function useToast(): [string | null, (text: string) => void] {
  const [toast, setToast] = useState<{ text: string } | null>(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), SHOWN_MS);
    return () => clearTimeout(t);
  }, [toast]);
  const show = useCallback((text: string) => setToast({ text }), []);
  return [toast?.text ?? null, show];
}
