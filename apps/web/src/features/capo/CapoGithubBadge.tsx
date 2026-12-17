import { FaGithub } from "react-icons/fa";
import { CAPO_REPO_URL, capoRelease } from "./capo.content";

export function CapoGithubBadge() {
  return (
    <a
      href={CAPO_REPO_URL}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`Capo ${capoRelease.version} on GitHub (opens in new tab)`}
      className="inline-flex items-center gap-1.5 rounded-md border border-border/80 bg-muted/40 px-2 py-0.5 font-mono text-xs tracking-wider text-foreground backdrop-blur-sm transition-colors duration-200 hover:border-primary/50 hover:bg-muted/70 focus-visible:outline-offset-4 focus-visible:outline-primary"
    >
      <FaGithub className="size-3 text-brand-text" aria-hidden />
      <span>{capoRelease.version}</span>
      <span className="size-1 rounded-full bg-green-500 opacity-70 dark:bg-green-400" aria-hidden />
    </a>
  );
}
