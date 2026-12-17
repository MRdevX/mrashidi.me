"use client";

import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";

export const CAPO_HOST = "capo.mrashidi.me";
export const CAPO_PAGE_PATH = "/projects/capo";
const MAIN_SITE_HOME = "https://www.mrashidi.me/";

export function homeHrefForHost(hostname: string): string {
  return hostname === CAPO_HOST ? MAIN_SITE_HOME : "/";
}

export function isCapoSurface(pathname: string, hostname: string): boolean {
  return pathname === CAPO_PAGE_PATH || hostname === CAPO_HOST;
}

const subscribeToNothing = () => () => {};

function readHostname(): string {
  return window.location.hostname;
}

export function useHomeHref(): string {
  return useSyncExternalStore(
    subscribeToNothing,
    () => homeHrefForHost(readHostname()),
    () => "/"
  );
}

export function useIsCapoSurface(): boolean {
  const pathname = usePathname();
  const hostname = useSyncExternalStore(subscribeToNothing, readHostname, () => "");
  return isCapoSurface(pathname, hostname);
}
