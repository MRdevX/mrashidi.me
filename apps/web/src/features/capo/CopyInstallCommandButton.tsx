"use client";

import { Check, Copy } from "lucide-react";
import { useEffect, useState } from "react";
import { CyberpunkButton } from "@/components/ui";
import { CAPO_INSTALL_COMMAND } from "./capo.content";

const COPIED_LABEL_MS = 2000;

export function CopyInstallCommandButton() {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = setTimeout(() => setCopied(false), COPIED_LABEL_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  async function copyCommand() {
    await navigator.clipboard.writeText(CAPO_INSTALL_COMMAND);
    setCopied(true);
  }

  const Icon = copied ? Check : Copy;

  return (
    <CyberpunkButton
      type="button"
      onClick={copyCommand}
      icon={<Icon className="size-4" aria-hidden />}
      className="min-h-11 px-4 py-2"
    >
      <span aria-live="polite">{copied ? "Copied" : "Copy command"}</span>
    </CyberpunkButton>
  );
}
