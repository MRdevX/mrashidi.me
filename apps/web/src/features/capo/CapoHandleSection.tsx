import { Crown } from "lucide-react";
import { CapoSection } from "./CapoSection";
import { capoHandle, capoOnboard } from "./capo.content";

const labelClass = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";
const stepHeadingClass = "flex flex-wrap items-baseline gap-x-3 text-xl font-semibold text-foreground";

export function CapoHandleSection() {
  return (
    <CapoSection icon={Crown} title="Start here">
      <div className="flex flex-col gap-4">
        <h3 className={stepHeadingClass}>
          <span className={labelClass}>Once per project</span>
          <code className="font-mono text-terminal">{capoOnboard.command}</code>
        </h3>
        <p className="max-w-3xl leading-[1.6] text-foreground/90">{capoOnboard.lead}</p>
        <div className="glass-card flex flex-col gap-3 p-5">
          <p className={labelClass}>What it writes</p>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-foreground/85">
            {capoOnboard.writes.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <p className="text-sm text-muted-foreground">{capoOnboard.note}</p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <h3 className={stepHeadingClass}>
          <span className={labelClass}>Every ticket</span>
          <code className="font-mono text-terminal">/capo:handle</code>
        </h3>
        <p className="max-w-3xl text-lg leading-[1.6] text-foreground/90">{capoHandle.lead}</p>

        <div className="flex flex-wrap gap-4">
          <div className="terminal-window flex min-h-0! min-w-0 flex-[1_1_24rem] flex-col gap-4 pt-11! font-mono text-sm">
            <p className="text-muted-foreground">how to use it</p>
            <ul className="flex flex-col gap-4">
              {capoHandle.usages.map(({ command, description }) => (
                <li key={command} className="flex flex-col gap-1">
                  <code className="break-words text-terminal">&gt; {command}</code>
                  <span className="font-sans leading-[1.5] text-foreground/80">{description}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="glass-card flex min-w-0 flex-[1_1_20rem] flex-col gap-3 p-5">
            <p className={labelClass}>What it runs</p>
            <ol className="flex flex-col gap-2">
              {capoHandle.phases.map((phase, index) => (
                <li key={phase.name} className="flex flex-col gap-0.5">
                  <span className="flex flex-wrap items-baseline gap-x-2">
                    <span className="font-mono text-xs text-muted-foreground">{index + 1}</span>
                    <span className="font-semibold text-foreground">{phase.name}</span>
                    <code className="font-mono text-sm text-terminal">{phase.runs}</code>
                    {"note" in phase && <span className="text-sm text-muted-foreground">({phase.note})</span>}
                  </span>
                  {"gate" in phase && (
                    <span className="pl-5 font-mono text-xs text-brand-text">gate: {phase.gate}</span>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </div>

        <ul className="flex flex-wrap gap-3">
          {capoHandle.points.map(({ title, body }) => (
            <li key={title} className="glass-card flex min-w-0 flex-[1_1_16rem] flex-col gap-2 p-5">
              <h4 className="text-lg font-semibold text-foreground">{title}</h4>
              <p className="leading-[1.6] text-muted-foreground">{body}</p>
            </li>
          ))}
        </ul>
      </div>
    </CapoSection>
  );
}
