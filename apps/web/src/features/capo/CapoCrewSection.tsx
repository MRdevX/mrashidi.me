import { Users } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { CapoSection } from "./CapoSection";
import {
  type CapoAgentName,
  type CapoCrewKind,
  type CapoFlowStep,
  capoCrew,
  capoCrewKinds,
  capoFlowSteps,
} from "./capo.content";

export const AGENT_PANEL_ID = "capo-agent-panel";

const labelClass = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";
const selectedClass = "border-primary! bg-primary/10! shadow-[0_0_18px_rgb(255_95_31/0.25)]";
const filters: readonly { id: CapoCrewKind | "all"; label: string }[] = [{ id: "all", label: "All" }, ...capoCrewKinds];

interface CapoCrewSectionProps {
  agentName: CapoAgentName;
  activeStep: CapoFlowStep;
  onSelectAgent: (name: CapoAgentName) => void;
  onShowStep: (index: number) => void;
}

export function CapoCrewSection({ agentName, activeStep, onSelectAgent, onShowStep }: CapoCrewSectionProps) {
  const [filter, setFilter] = useState<CapoCrewKind | "all">("all");
  const agent = capoCrew.find(({ name }) => name === agentName) ?? capoCrew[0];
  const visibleCrew = capoCrew.filter(({ kind }) => filter === "all" || kind === filter);
  const activeAgents: readonly string[] = activeStep.agents;

  return (
    <div id="crew" className="scroll-mt-24">
      <CapoSection icon={Users} title="Meet the crew">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-2xl text-foreground/90">
            A capo runs a crew and answers to the boss. Eight agents, one job each, and you are the boss they report to.
          </p>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">Filter the crew</legend>
            {filters.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => setFilter(id)}
                aria-pressed={filter === id}
                className={cn(
                  "focus-ring min-h-9 rounded-full border px-3.5 font-mono text-sm transition-colors",
                  filter === id
                    ? "border-primary bg-primary/10 text-brand-text"
                    : "border-border text-muted-foreground hover:border-primary/60"
                )}
              >
                {label}
              </button>
            ))}
          </fieldset>
        </div>

        <div className="flex flex-wrap items-start gap-4">
          <ul className="grid min-w-0 flex-[999_1_32rem] grid-cols-[repeat(auto-fill,minmax(9.5rem,1fr))] gap-2.5">
            {visibleCrew.map(({ name, role }) => {
              const selected = name === agent.name;
              return (
                <li key={name} className="flex">
                  <button
                    type="button"
                    onClick={() => onSelectAgent(name)}
                    aria-pressed={selected}
                    aria-controls={AGENT_PANEL_ID}
                    className={cn(
                      "glass-card focus-ring flex w-full flex-col gap-1.5 p-3.5 text-left transition-all duration-200",
                      selected ? selectedClass : "hover:border-primary/50!"
                    )}
                  >
                    <span
                      aria-hidden
                      className="flex size-9 items-center justify-center rounded-full border border-border bg-secondary font-mono text-brand-text"
                    >
                      {name[0]}
                    </span>
                    <span className="font-mono text-[0.9375rem] text-foreground">{name}</span>
                    <span className="text-sm leading-5 text-muted-foreground">{role}</span>
                    {activeAgents.includes(name) && (
                      <span className="font-mono text-xs text-terminal">● on {activeStep.command}</span>
                    )}
                  </button>
                </li>
              );
            })}
            {filter === "all" && (
              <li className="flex flex-col gap-1.5 rounded-xl border border-dashed border-border p-3.5">
                <span
                  aria-hidden
                  className="flex size-9 items-center justify-center rounded-full border border-dashed border-border font-mono text-muted-foreground"
                >
                  ?
                </span>
                <span className="font-mono text-[0.9375rem] text-muted-foreground line-through">gabagool</span>
                <span className="text-sm leading-5 text-muted-foreground">Not included. The crew ate it.</span>
              </li>
            )}
          </ul>

          <section
            id={AGENT_PANEL_ID}
            aria-labelledby="capo-agent-name"
            aria-live="polite"
            className={cn("glass-card flex min-w-0 flex-[1_1_20rem] scroll-mt-24 flex-col gap-4 p-6", selectedClass)}
          >
            <div className="flex items-center gap-3">
              <span
                aria-hidden
                className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary font-mono text-xl text-black"
              >
                {agent.name[0]}
              </span>
              <div className="flex flex-col">
                <h3 id="capo-agent-name" className="font-mono text-xl text-foreground">
                  {agent.name}
                </h3>
                <p className="text-sm text-muted-foreground italic">{agent.why}</p>
              </div>
            </div>
            <p className="leading-[1.7] text-foreground/90">{agent.job}</p>
            <div className="flex flex-col gap-1.5">
              <h4 className={labelClass}>Hands back</h4>
              <p className="rounded-sm bg-background/80 px-3 py-2.5 font-mono text-[0.8125rem] text-terminal">
                {agent.returns}
              </p>
            </div>
            <div className="flex flex-col gap-2">
              <h4 className={labelClass}>Called by</h4>
              <ul className="flex flex-wrap gap-2">
                {agent.calledBy.map((command) => {
                  const stepIndex = capoFlowSteps.findIndex((step) => step.command === command);
                  const chipClass = "min-h-9 rounded-full border border-border px-3.5 font-mono text-sm text-terminal";
                  return (
                    <li key={command} className="flex">
                      {stepIndex >= 0 ? (
                        <button
                          type="button"
                          onClick={() => onShowStep(stepIndex)}
                          className={cn(chipClass, "focus-ring bg-secondary transition-colors hover:border-primary")}
                        >
                          {command}
                        </button>
                      ) : (
                        <span className={cn(chipClass, "inline-flex items-center")}>{command}</span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        </div>
      </CapoSection>
    </div>
  );
}
