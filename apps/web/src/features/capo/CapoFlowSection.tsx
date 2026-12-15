import { GitPullRequest, Pause, Play } from "lucide-react";
import { CyberpunkButton } from "@/components/ui";
import { cn } from "@/lib/classNames";
import { CapoAvatar } from "./CapoAvatar";
import { CapoSection } from "./CapoSection";
import { type CapoAgentName, capoCommandGroups, capoFlowSteps } from "./capo.content";

export const STEP_PANEL_ID = "capo-step-panel";

const labelClass = "text-xs font-semibold uppercase tracking-wider text-muted-foreground";

interface CapoFlowSectionProps {
  stepIndex: number;
  playing: boolean;
  onSelectStep: (index: number) => void;
  onTogglePlay: () => void;
  onShowAgent: (name: CapoAgentName) => void;
}

export function CapoFlowSection({ stepIndex, playing, onSelectStep, onTogglePlay, onShowAgent }: CapoFlowSectionProps) {
  const step = capoFlowSteps[stepIndex];
  const PlayIcon = playing ? Pause : Play;

  return (
    <CapoSection icon={GitPullRequest} title="How a ticket flows">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <p className="max-w-2xl text-foreground/90">
          The six steps /capo:handle runs, each also a command of its own. Pick one to see who works it and where you
          decide.
        </p>
        <CyberpunkButton
          type="button"
          onClick={onTogglePlay}
          aria-pressed={playing}
          icon={<PlayIcon className="size-4" aria-hidden />}
          className="min-h-11 px-4 py-2"
        >
          {playing ? "Pause" : "Play the flow"}
        </CyberpunkButton>
      </div>

      <ol className="flex flex-wrap gap-2.5">
        {capoFlowSteps.map((item, index) => {
          const selected = index === stepIndex;
          return (
            <li key={item.command} className="flex min-w-0 flex-[1_1_9.5rem]">
              <button
                type="button"
                onClick={() => onSelectStep(index)}
                aria-pressed={selected}
                aria-controls={STEP_PANEL_ID}
                className={cn(
                  "glass-card focus-ring flex w-full flex-col gap-1.5 p-3.5 text-left transition-all duration-200",
                  selected
                    ? "border-primary! bg-primary/10! shadow-[0_0_18px_rgb(255_95_31/0.25)]"
                    : "hover:border-primary/50!"
                )}
              >
                <span className="flex justify-between font-mono text-xs text-muted-foreground">
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  {"gate" in item && <span className="text-brand-text">gate</span>}
                </span>
                <span className="font-mono text-[0.9375rem] text-terminal">{item.command}</span>
                <span className="text-sm text-muted-foreground">{item.short}</span>
              </button>
            </li>
          );
        })}
      </ol>

      <div id={STEP_PANEL_ID} className="flex scroll-mt-24 flex-wrap gap-4" aria-live={playing ? "off" : "polite"}>
        <div className="glass-card flex min-w-0 flex-[1_1_26rem] flex-col gap-4 p-6">
          <h3 className="font-mono text-xl text-terminal">{step.command}</h3>
          <p className="text-lg leading-[1.7] text-foreground/90">{step.description}</p>
          {"gate" in step && (
            <p className="flex items-start gap-3 rounded-lg border border-primary/60 bg-primary/10 px-3.5 py-3">
              <span className="rounded-full border border-primary px-2 py-0.5 font-mono text-xs tracking-wider text-brand-text">
                GATE
              </span>
              <span className="text-foreground">{step.gate}</span>
            </p>
          )}
          <div className="flex flex-col gap-2">
            <h4 className={labelClass}>Who's on it</h4>
            {step.agents.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {step.agents.map((name) => (
                  <li key={name}>
                    <button
                      type="button"
                      onClick={() => onShowAgent(name)}
                      className="focus-ring inline-flex min-h-9 items-center gap-2 rounded-full border border-border bg-secondary py-1 pr-3.5 pl-1 font-mono text-sm text-secondary-foreground transition-colors hover:border-primary"
                    >
                      <CapoAvatar name={name} className="size-7" />
                      {name} →
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">The skill runs this step itself, no agent called.</p>
            )}
          </div>
        </div>

        <div className="terminal-window flex min-h-0! min-w-0 flex-[1_1_22rem] flex-col gap-1 pt-11! font-mono text-sm leading-7">
          <p className="text-muted-foreground">example run</p>
          <p className="text-terminal">&gt; {step.command} ABC-123</p>
          <ul>
            {step.exampleRun.map((line) => (
              <li key={line} className="text-foreground/80">
                → {line}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <p className={labelClass}>More commands</p>
        {capoCommandGroups.map(({ job, commands }) => (
          <div key={job}>
            <h3 className="font-mono text-sm text-foreground/80">{job}</h3>
            <ul className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-2.5">
              {commands.map(({ command, description }) => (
                <li key={command} className="glass-card flex flex-col gap-1 p-4">
                  <code className="font-mono text-sm text-terminal">{command}</code>
                  <span className="text-sm text-muted-foreground">{description}</span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </CapoSection>
  );
}
