import { Users } from "lucide-react";
import { CapoSection } from "./CapoSection";
import { capoCrew } from "./capo.content";

export function CapoCrewSection() {
  return (
    <CapoSection icon={Users} title="The crew">
      <p className="max-w-3xl text-foreground/90">
        A capo runs a crew and answers to the boss. The skills do the work, the agents are the crew, and you are the
        boss they report to.
      </p>
      <ul className="grid grid-cols-[repeat(auto-fit,minmax(14.5rem,1fr))] gap-4">
        {capoCrew.map(({ name, why, job }) => (
          <li key={name} className="glass-card flex flex-col gap-2 p-6">
            <h3 className="font-mono text-xl font-medium text-brand-text">{name}</h3>
            <p className="font-mono text-[0.8125rem] leading-5 text-muted-foreground">{why}</p>
            <p className="text-[0.9375rem] leading-6 text-foreground/90">{job}</p>
          </li>
        ))}
      </ul>
    </CapoSection>
  );
}
