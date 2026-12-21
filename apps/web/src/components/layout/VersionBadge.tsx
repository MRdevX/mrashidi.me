"use client";

import { motion, useReducedMotion } from "framer-motion";
import { GitBranch } from "lucide-react";
import { useEffect, useState } from "react";
import { githubLink } from "@/data";
import { useContent } from "@/lib/content";

export const VersionBadge = () => {
  const { profile } = useContent();
  const [version, setVersion] = useState<string>("");
  const [isHovered, setIsHovered] = useState(false);
  const prefersReducedMotion = useReducedMotion();
  const motionOk = !prefersReducedMotion;

  useEffect(() => {
    const getVersion = async () => {
      try {
        const response = await fetch("/api/version");
        if (response.ok) {
          const data = await response.json();
          setVersion(data.version);
        } else {
          throw new Error("Failed to fetch version");
        }
      } catch (_error) {
        const appVersion = process.env.NEXT_PUBLIC_APP_VERSION || "0.1.30";
        setVersion(appVersion);
      }
    };

    getVersion();
  }, []);

  if (!version) {
    return null;
  }

  return (
    <motion.a
      href={profile.social.githubRepo}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={`v${version}: ${githubLink.ariaLabel} (opens in new tab)`}
      className="hidden sm:flex items-center gap-2 px-3 py-1.5 bg-gray-100/80 dark:bg-gray-800/80 border border-gray-300/50 dark:border-gray-600/50 rounded-lg backdrop-blur-sm hover:bg-gray-200/80 dark:hover:bg-gray-700/80 hover:border-primary/50 dark:hover:border-primary/50 transition-all duration-200 focus-visible:outline-offset-4 focus-visible:outline-primary"
      whileHover={motionOk ? { scale: 1.05 } : undefined}
      whileTap={motionOk ? { scale: 0.95 } : undefined}
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
    >
      <motion.div
        animate={{ rotate: motionOk && isHovered ? 360 : 0 }}
        transition={{ duration: motionOk ? 0.55 : 0, ease: "easeInOut" }}
      >
        <GitBranch className="w-3 h-3 text-brand-text " />
      </motion.div>

      <motion.span
        className="text-xs font-mono text-gray-700 dark:text-orange-300 tracking-wider"
        animate={{
          textShadow: motionOk && isHovered ? "0 0 8px rgba(251, 146, 60, 0.8)" : "0 0 2px rgba(251, 146, 60, 0.4)",
        }}
        transition={{ duration: motionOk ? 0.28 : 0 }}
      >
        v{version}
      </motion.span>

      <motion.div
        className="w-1 h-1 bg-green-500 dark:bg-green-400 rounded-full"
        animate={{
          scale: motionOk && isHovered ? [1, 1.5, 1] : 1,
          opacity: motionOk && isHovered ? [0.7, 1, 0.7] : 0.7,
        }}
        transition={{
          duration: motionOk ? 1.5 : 0,
          repeat: motionOk && isHovered ? Infinity : 0,
          ease: "easeInOut",
        }}
      />
    </motion.a>
  );
};
