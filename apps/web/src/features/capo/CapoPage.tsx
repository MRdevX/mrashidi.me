import { FilamentDivider, PageWrapper } from "@/components/ui";
import { CapoChangelogSection } from "./CapoChangelogSection";
import { CapoExplorer } from "./CapoExplorer";
import { CapoHero } from "./CapoHero";
import { CapoStartSection } from "./CapoStartSection";
import { CapoTrustSection } from "./CapoTrustSection";
import { CAPO_DECISIONS_URL, CAPO_RELEASES_URL, CAPO_REPO_URL, capoRelease } from "./capo.content";

const footerLinks = [
  { href: CAPO_REPO_URL, label: "README" },
  { href: CAPO_DECISIONS_URL, label: "decision records" },
  { href: CAPO_RELEASES_URL, label: "releases" },
] as const;

export function CapoPage() {
  return (
    <PageWrapper>
      <CapoHero />
      <CapoStartSection />
      <CapoExplorer />
      <CapoTrustSection />
      <CapoChangelogSection />
      <footer className="flex flex-col items-center gap-5 text-center">
        <FilamentDivider align="center" symmetric />
        <p className="font-mono text-sm text-muted-foreground">
          {capoRelease.license}
          {footerLinks.map(({ href, label }) => (
            <span key={href}>
              {" • "}
              <a href={href} target="_blank" rel="noopener noreferrer" className="text-brand-text hover:underline">
                {label}
              </a>
            </span>
          ))}
        </p>
      </footer>
    </PageWrapper>
  );
}
