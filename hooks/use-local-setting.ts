"use client";
import { useCallback, useSyncExternalStore } from "react";

const EVENT = "tsue-local-setting";

/** localStorage qiymati uchun hydration-xavfsiz hook (server snapshot = fallback). */
export function useLocalSetting(key: string, fallback: string): [string, (v: string) => void] {
  const subscribe = useCallback((cb: () => void) => {
    window.addEventListener("storage", cb);
    window.addEventListener(EVENT, cb);
    return () => {
      window.removeEventListener("storage", cb);
      window.removeEventListener(EVENT, cb);
    };
  }, []);
  const value = useSyncExternalStore(subscribe, () => localStorage.getItem(key) ?? fallback, () => fallback);
  const set = useCallback((v: string) => {
    localStorage.setItem(key, v);
    window.dispatchEvent(new Event(EVENT));
  }, [key]);
  return [value, set];
}
