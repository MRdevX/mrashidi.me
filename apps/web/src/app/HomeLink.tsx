"use client";

import Link from "next/link";
import type { ComponentProps } from "react";
import { useHomeHref } from "@/components/layout/useHomeHref";

export function HomeLink(props: Omit<ComponentProps<typeof Link>, "href">) {
  return <Link {...props} href={useHomeHref()} />;
}
