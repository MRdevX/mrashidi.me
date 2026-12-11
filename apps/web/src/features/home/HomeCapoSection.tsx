"use client";

import type { Variants } from "framer-motion";
import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { CyberpunkButton, MotionSection } from "@/components/ui";
import {
  CAPO_INSTALL_COMMAND,
  CAPO_PITCH,
  CAPO_SITE_URL,
  CAPO_TAGLINE,
  CapoIcon,
  CopyInstallCommandButton,
} from "@/features/capo";

export function HomeCapoSection({ variants }: { variants: Variants }) {
  return (
    <MotionSection className="mb-16" variants={variants}>
      <section
        aria-labelledby="home-capo-title"
        className="content-section flex flex-wrap items-center gap-x-6 gap-y-4"
      >
        <CapoIcon className="size-16 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-[1_1_20rem]">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">My Claude Code plugin</p>
          <h2 id="home-capo-title" className="font-albert text-2xl font-semibold tracking-tight text-foreground">
            capo
          </h2>
          <p className="font-mono text-sm text-brand-text">{CAPO_TAGLINE}</p>
          <p className="mt-2 max-w-2xl text-foreground/90">{CAPO_PITCH}</p>
        </div>
        <div className="flex w-full flex-wrap items-center gap-3 border-t border-border pt-4">
          <code className="min-w-0 flex-[1_1_18rem] break-words rounded-sm bg-background/80 px-3 py-2.5 font-mono text-sm text-terminal">
            {CAPO_INSTALL_COMMAND}
          </code>
          <CopyInstallCommandButton />
          <CyberpunkButton
            asChild
            icon={<ArrowRight className="size-5" aria-hidden />}
            iconPosition="right"
            className="min-h-11"
          >
            <Link href={CAPO_SITE_URL}>Meet the crew</Link>
          </CyberpunkButton>
        </div>
      </section>
    </MotionSection>
  );
}
