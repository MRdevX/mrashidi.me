import { ShieldCheck } from "lucide-react";
import { CapoSection } from "./CapoSection";
import { capoTrustPoints } from "./capo.content";

export function CapoTrustSection() {
  return (
    <CapoSection icon={ShieldCheck} title="Why trust it">
      <ul className="flex flex-wrap gap-3">
        {capoTrustPoints.map(({ title, body }) => (
          <li key={title} className="glass-card flex min-w-0 flex-[1_1_16rem] flex-col gap-2 p-5">
            <h3 className="text-lg font-semibold text-foreground">{title}</h3>
            <p className="leading-[1.6] text-muted-foreground">{body}</p>
          </li>
        ))}
      </ul>
    </CapoSection>
  );
}
