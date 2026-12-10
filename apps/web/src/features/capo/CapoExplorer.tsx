"use client";

import { useCallback, useEffect, useState } from "react";
import { AGENT_PANEL_ID, CapoCrewSection } from "./CapoCrewSection";
import { CapoFlowSection, STEP_PANEL_ID } from "./CapoFlowSection";
import { type CapoAgentName, capoFlowSteps } from "./capo.content";

const PLAY_STEP_MS = 2400;

function revealPanel(id: string) {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.getElementById(id)?.scrollIntoView({ block: "nearest", behavior: reduceMotion ? "auto" : "smooth" });
}

export function CapoExplorer() {
  const [stepIndex, setStepIndex] = useState(0);
  const [agentName, setAgentName] = useState<CapoAgentName>("paulie");
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    if (!playing) {
      return;
    }
    const timer = setInterval(() => setStepIndex((index) => (index + 1) % capoFlowSteps.length), PLAY_STEP_MS);
    return () => clearInterval(timer);
  }, [playing]);

  const selectStep = useCallback((index: number) => {
    setPlaying(false);
    setStepIndex(index);
  }, []);

  const togglePlay = useCallback(() => {
    if (!playing) {
      setStepIndex(0);
    }
    setPlaying(!playing);
  }, [playing]);

  const showAgent = useCallback((name: CapoAgentName) => {
    setAgentName(name);
    revealPanel(AGENT_PANEL_ID);
  }, []);

  const showStep = useCallback(
    (index: number) => {
      selectStep(index);
      revealPanel(STEP_PANEL_ID);
    },
    [selectStep]
  );

  return (
    <>
      <CapoFlowSection
        stepIndex={stepIndex}
        playing={playing}
        onSelectStep={selectStep}
        onTogglePlay={togglePlay}
        onShowAgent={showAgent}
      />
      <CapoCrewSection
        agentName={agentName}
        activeStep={capoFlowSteps[stepIndex]}
        onSelectAgent={setAgentName}
        onShowStep={showStep}
      />
    </>
  );
}
