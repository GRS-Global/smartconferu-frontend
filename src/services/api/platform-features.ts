import { useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { AUTH_API } from "@/lib/config";

/* Which optional features the Super Admin has switched on for the whole platform (own backend only). Everything is off until switched on, and
   a failed read counts as off, so a hiccup never shows a page the platform has not opened. Read once per page load and shared by the screens. */

export interface PlatformFeatures { emailServer: boolean }
const OFF: PlatformFeatures = { emailServer: false };

let pending: Promise<PlatformFeatures> | null = null;
let loaded: PlatformFeatures | null = null;

/** Reads the switches (once; later calls get the same answer until the page is loaded again). */
export function loadPlatformFeatures(): Promise<PlatformFeatures> {
  if (!AUTH_API) return Promise.resolve(OFF);
  pending ??= api<{ emailServer?: boolean }>("/platform/features")
    .then((r) => { loaded = { emailServer: r.emailServer === true }; return loaded; })
    .catch(() => { pending = null; return OFF; });
  return pending;
}

/** The switches for a screen: `ready` is false until they are read (show nothing that depends on them before then). */
export function usePlatformFeatures(): PlatformFeatures & { ready: boolean } {
  const [features, setFeatures] = useState<PlatformFeatures | null>(loaded);
  useEffect(() => {
    let live = true;
    void loadPlatformFeatures().then((f) => { if (live) setFeatures(f); });
    return () => { live = false; };
  }, []);
  return { ...(features ?? OFF), ready: features !== null };
}
