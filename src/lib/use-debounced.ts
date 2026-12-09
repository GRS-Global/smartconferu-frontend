"use client";

import { useEffect, useState } from "react";

/** A value a moment after it stopped changing (a search box asks the server once, not on every key). Compared by its JSON, so a rebuilt
 *  object with the same content does not count as a change. */
export function useDebounced<T>(value: T, ms: number): T {
  const [out, setOut] = useState(value);
  const key = JSON.stringify(value);
  useEffect(() => { const t = setTimeout(() => setOut(JSON.parse(key) as T), ms); return () => clearTimeout(t); }, [key, ms]);
  return out;
}
