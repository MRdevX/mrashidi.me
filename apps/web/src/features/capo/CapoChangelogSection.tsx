"use client";

import { ScrollText } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/classNames";
import { CapoSection } from "./CapoSection";
import { CAPO_CHANGELOG_URL, CAPO_RELEASES_URL, capoChangelog } from "./capo.content";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"] as const;

function formatReleaseDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-").map(Number);
  return `${day} ${MONTHS[month - 1]} ${year}`;
}

export function CapoChangelogSection() {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const release = capoChangelog[selectedIndex];
  const isLatest = selectedIndex === 0;

  return (
    <CapoSection icon={ScrollText} title="What's new">
      <p className="text-center text-lg text-foreground/90">
        {isLatest ? "The current release, in plain words." : "An earlier release, in plain words."}
      </p>

      <div className="flex flex-col gap-6">
        <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h3 className="font-mono text-xl text-foreground">{release.version}</h3>
          <time dateTime={release.date} className="text-sm text-muted-foreground">
            {formatReleaseDate(release.date)}
          </time>
          {isLatest ? <span className="font-mono text-xs uppercase tracking-wider text-brand-text">Latest</span> : null}
        </div>

        <p className="max-w-2xl text-lg leading-[1.6] text-foreground/90">{release.summary}</p>

        <ul
          key={release.version}
          aria-live="polite"
          className="flex max-w-2xl flex-col gap-2.5 border-l border-border/80 pl-5"
        >
          {release.notes.map((note) => (
            <li key={note} className="leading-[1.6] text-muted-foreground">
              {note}
            </li>
          ))}
        </ul>
      </div>

      <div className="flex flex-col gap-3">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Versions</p>
        <fieldset className="flex flex-wrap gap-2">
          <legend className="sr-only">Choose a Capo version</legend>
          {capoChangelog.map(({ version }, index) => {
            const selected = index === selectedIndex;
            return (
              <button
                key={version}
                type="button"
                onClick={() => setSelectedIndex(index)}
                aria-pressed={selected}
                className={cn(
                  "focus-ring min-h-9 rounded-full border px-3.5 font-mono text-sm transition-colors",
                  selected
                    ? "border-primary bg-primary/10 text-brand-text"
                    : "border-border text-muted-foreground hover:border-primary/60"
                )}
              >
                {version}
              </button>
            );
          })}
        </fieldset>
      </div>

      <p className="text-center text-sm text-muted-foreground">
        <a
          href={CAPO_RELEASES_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand-text hover:underline"
        >
          All releases on GitHub
        </a>
        {" · "}
        <a
          href={CAPO_CHANGELOG_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="text-brand-text hover:underline"
        >
          Full changelog
        </a>
      </p>
    </CapoSection>
  );
}
