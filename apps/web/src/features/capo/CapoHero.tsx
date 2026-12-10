import Link from "next/link";
import { CyberpunkButton } from "@/components/ui";
import { CapoIcon } from "./CapoIcon";
import { CopyInstallCommandButton } from "./CopyInstallCommandButton";
import {
  CAPO_DECISIONS_URL,
  CAPO_INSTALL_COMMAND,
  CAPO_PITCH,
  CAPO_REPO_URL,
  capoCounts,
  capoRelease,
} from "./capo.content";

export function CapoHero() {
  return (
    <header className="page-section flex flex-wrap items-center gap-12">
      <div className="flex min-w-0 flex-[1_1_30rem] flex-col items-start gap-5">
        <div className="flex items-center gap-4">
          <CapoIcon className="size-18 shrink-0 rounded-xl" />
          <p className="font-mono text-sm text-muted-foreground">
            claude code plugin
            <br />
            {capoRelease.version} • {capoRelease.license} • {capoRelease.date}
          </p>
        </div>
        <h1 className="font-albert text-6xl font-semibold tracking-tight text-foreground">capo</h1>
        <p className="font-mono text-xl text-brand-text">Your crew for Claude Code. Gabagool not included.</p>
        <p className="max-w-xl text-lg leading-[1.8] text-foreground/90">{CAPO_PITCH}</p>
        <div className="flex flex-wrap gap-3 pt-1">
          <CyberpunkButton asChild className="min-h-11 bg-primary text-black hover:bg-primary/90">
            <Link href={CAPO_REPO_URL} target="_blank" rel="noopener noreferrer">
              View on GitHub
            </Link>
          </CyberpunkButton>
          <CyberpunkButton asChild className="min-h-11">
            <Link href={CAPO_DECISIONS_URL} target="_blank" rel="noopener noreferrer">
              Read the decision records
            </Link>
          </CyberpunkButton>
        </div>
      </div>

      <div className="terminal-window flex min-h-0! min-w-0 flex-[1_1_26rem] flex-col gap-4 pt-11! font-mono text-sm">
        <p className="break-words text-terminal">&gt; {CAPO_INSTALL_COMMAND}</p>
        <ul className="text-muted-foreground">
          {capoCounts.map(({ value, label }) => (
            <li key={label}>
              → {value} {label.toLowerCase()}
            </li>
          ))}
          <li>→ nothing leaves the machine until you have seen the exact text</li>
        </ul>
        <div className="flex justify-end">
          <CopyInstallCommandButton />
        </div>
      </div>
    </header>
  );
}
