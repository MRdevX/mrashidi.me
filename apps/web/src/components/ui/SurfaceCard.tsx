"use client";

import type { ReactNode } from "react";
import { getThemeConfig } from "@/config/theme.config";
import { cn } from "@/lib/classNames";

type SurfaceCardProps = {
  children: ReactNode;
  className?: string;
  /** Keep the hover glow but skip the lift/scale; use for tall, text-heavy cards. */
  static?: boolean;
  as?: "div" | "article" | "section";
};

export function SurfaceCard({ children, className, static: isStatic = false, as: Tag = "div" }: SurfaceCardProps) {
  const { getCardPattern } = getThemeConfig();

  return (
    <Tag className={cn(getCardPattern(), "relative isolate z-0", isStatic && "feature-card--static", className)}>
      {children}
    </Tag>
  );
}
