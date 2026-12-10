import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export function CapoSection({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children: ReactNode }) {
  return (
    <section className="page-section">
      <div className="mb-6 flex items-center justify-center gap-3 text-brand-text">
        <Icon className="size-6" aria-hidden />
        <h2 className="font-albert text-3xl font-semibold tracking-tight">{title}</h2>
      </div>
      <div className="content-section flex flex-col gap-6">{children}</div>
    </section>
  );
}
