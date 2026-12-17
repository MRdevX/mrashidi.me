import { Crown } from "lucide-react";
import { CapoSection } from "./CapoSection";
import { capoHandleTips, capoStartSteps } from "./capo.content";

export function CapoStartSection() {
  return (
    <div id="start" className="scroll-mt-24">
      <CapoSection icon={Crown} title="Start here">
        <p className="text-center text-lg text-foreground/90">Two commands are all you need to begin.</p>

        <ol className="flex flex-wrap gap-4">
          {capoStartSteps.map(({ when, title, command, body }, index) => (
            <li key={command} className="glass-card flex min-w-0 flex-[1_1_20rem] flex-col gap-3 p-6">
              <span className="flex items-center gap-3">
                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/15 font-mono text-sm text-brand-text">
                  {index + 1}
                </span>
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">{when}</span>
              </span>
              <h3 className="text-xl font-semibold text-foreground">{title}</h3>
              <code className="w-fit rounded-md bg-background/60 px-3 py-2 font-mono text-sm text-terminal">
                &gt; {command}
              </code>
              <p className="leading-[1.6] text-muted-foreground">{body}</p>
            </li>
          ))}
        </ol>

        <ul className="flex flex-col gap-1.5 text-center text-muted-foreground">
          {capoHandleTips.map(({ lead, body }) => (
            <li key={lead}>
              <span className="font-semibold text-foreground">{lead}</span> {body}
            </li>
          ))}
        </ul>
      </CapoSection>
    </div>
  );
}
