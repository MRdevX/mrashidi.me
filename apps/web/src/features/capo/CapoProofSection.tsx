import { ShieldCheck } from "lucide-react";
import { CapoSection } from "./CapoSection";
import { CAPO_INSTALL_COMMAND, capoCounts, capoProofPoints } from "./capo.content";

const labelClass = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";
const codeClass = "mt-1 rounded-sm bg-background/80 px-3 py-2.5 font-mono text-[0.8125rem] text-terminal";

export function CapoProofSection() {
  return (
    <CapoSection icon={ShieldCheck} title="Why trust it">
      <div className="flex flex-wrap gap-8">
        <div className="flex min-w-0 flex-[1_1_19rem] flex-col gap-5">
          <dl className="flex flex-wrap gap-8">
            {capoCounts.map(({ value, label }) => (
              <div key={label} className="flex flex-col-reverse">
                <dt className={labelClass}>{label}</dt>
                <dd className="font-mono text-4xl text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-foreground/90">
            I built it to have one set of rules and skills for all my projects, so every agent session follows the same
            standards, and the same files work in Claude Code, Codex and Cursor. It runs across six of my own repos,
            synced from the same source.
          </p>
        </div>
        <ul className="flex min-w-0 flex-[1_1_26rem] flex-col gap-3 text-foreground/90">
          {capoProofPoints.map((point) => (
            <li key={point} className="flex gap-3">
              <span className="text-brand-text" aria-hidden>
                •
              </span>
              <span>{point}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex flex-col gap-4">
        <h3 className="text-2xl font-semibold tracking-tight text-foreground">Two ways in</h3>
        <div className="flex flex-wrap gap-4">
          <div className="glass-card flex min-w-0 flex-[1_1_19rem] flex-col gap-2 p-6">
            <p className={labelClass}>As a plugin</p>
            <h4 className="text-xl font-semibold tracking-tight text-foreground">Install it in Claude Code</h4>
            <p className="text-foreground/90">One command and the skills and the crew are there in every session.</p>
            <code className={`${codeClass} break-words`}>{CAPO_INSTALL_COMMAND}</code>
          </div>
          <div className="glass-card flex min-w-0 flex-[1_1_19rem] flex-col gap-2 p-6">
            <p className={labelClass}>Vendored</p>
            <h4 className="text-xl font-semibold tracking-tight text-foreground">Sync the rules into a repo</h4>
            <p className="text-foreground/90">
              A lock file of per-file hashes comes with them, so Codex and Cursor read the same files and CI fails on
              drift.
            </p>
            <code className={`${codeClass} self-start`}>sync</code>
          </div>
        </div>
      </div>
    </CapoSection>
  );
}
