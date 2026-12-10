import { GitPullRequest } from "lucide-react";
import { CapoSection } from "./CapoSection";
import { capoFlowSteps } from "./capo.content";

export function CapoFlowSection() {
  return (
    <CapoSection icon={GitPullRequest} title="How a ticket flows">
      <p className="max-w-3xl text-foreground/90">
        Give it a ticket and it plans, builds test-first, reviews, writes the pull request and checks the deploy. It
        stops for my call at each gate.
      </p>
      <ol className="flex flex-wrap gap-3">
        {capoFlowSteps.map((step, index) => (
          <li key={step.command} className="glass-card flex min-w-0 flex-[1_1_10rem] flex-col gap-2 p-4">
            <div className="flex justify-between font-mono text-sm text-muted-foreground">
              <span>{String(index + 1).padStart(2, "0")}</span>
              <span aria-hidden>{index === capoFlowSteps.length - 1 ? "•" : "→"}</span>
            </div>
            <p className="font-mono text-[0.9375rem] text-terminal">{step.command}</p>
            <p className="text-[0.9375rem] leading-6 text-foreground/90">{step.description}</p>
            {"gate" in step && (
              <div className="mt-auto flex flex-col items-start gap-1.5 pt-2">
                <span className="rounded-full border border-primary/60 bg-primary/10 px-2.5 py-0.5 font-mono text-xs uppercase tracking-wider text-brand-text">
                  Gate
                </span>
                <span className="text-sm text-muted-foreground">{step.gate}</span>
              </div>
            )}
          </li>
        ))}
      </ol>
      <p className="font-mono text-sm text-muted-foreground">
        <span className="text-terminal">/capo:handle ABC-123</span> takes one ticket down the whole line, stopping at
        each gate.
      </p>
    </CapoSection>
  );
}
