"use client";

import { CyberpunkButton } from "@/components/ui";
import { CapoGithubBadge } from "./CapoGithubBadge";
import { CapoIcon } from "./CapoIcon";
import { CopyInstallCommandButton } from "./CopyInstallCommandButton";
import { CAPO_HERO_PITCH, CAPO_INSTALL_COMMAND, capoCounts, capoRelease } from "./capo.content";

export function CapoHero() {
  return (
    <header className="page-section flex flex-wrap items-center gap-12">
      <div className="flex min-w-0 flex-[1_1_30rem] flex-col items-start gap-5">
        <div className="flex items-center gap-4">
          <CapoIcon className="size-14 shrink-0 rounded-xl" />
          <div className="font-mono text-sm text-muted-foreground">
            <p>claude code plugin</p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
              <CapoGithubBadge />
              <span aria-hidden>•</span>
              <span>{capoRelease.license}</span>
            </p>
          </div>
        </div>
        <h1 className="font-albert text-6xl font-semibold tracking-tight text-foreground">capo</h1>
        <p className="max-w-xl text-xl leading-[1.6] text-foreground/90">{CAPO_HERO_PITCH}</p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <CyberpunkButton asChild className="min-h-11 bg-primary text-black hover:bg-primary/90">
            <a href="#start">Start here</a>
          </CyberpunkButton>
          <CyberpunkButton asChild className="min-h-11">
            <a href="#crew">Meet the crew</a>
          </CyberpunkButton>
        </div>
      </div>

      <div className="terminal-window flex min-h-0! min-w-0 flex-[1_1_26rem] flex-col gap-3 pt-11! font-mono text-sm">
        <p className="text-muted-foreground">install, set up the repo once, then hand it a ticket</p>
        <p className="break-words text-terminal">&gt; {CAPO_INSTALL_COMMAND}</p>
        <p className="text-terminal">&gt; /capo:onboard</p>
        <p className="text-terminal">&gt; /capo:handle ABC-123</p>
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <span className="text-muted-foreground">
            {capoCounts.skills} skills • {capoCounts.agents} agents
          </span>
          <CopyInstallCommandButton />
        </div>
      </div>
    </header>
  );
}
