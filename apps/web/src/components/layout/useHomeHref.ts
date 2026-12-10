"use client";

import { useSyncExternalStore } from "react";

const CAPO_HOST = "capo.mrashidi.me";
const MAIN_SITE_HOME = "https://www.mrashidi.me/";

export function homeHrefForHost(hostname: string): string {
  return hostname === CAPO_HOST ? MAIN_SITE_HOME : "/";
}

const subscribeToNothing = () => () => {};

export function useHomeHref(): string {
  return useSyncExternalStore(
    subscribeToNothing,
    () => homeHrefForHost(window.location.hostname),
    () => "/"
  );
}
