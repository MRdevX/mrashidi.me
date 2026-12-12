"use client";

import { motion } from "framer-motion";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { detectDeviceCapabilities } from "@/lib/deviceCapabilities";
import { useRender3D } from "@/lib/three/useRender3D";

const GlyphField3D = dynamic(() => import("./background/GlyphField3D"), { ssr: false });

function useIdle(enabled: boolean): boolean {
  const [idle, setIdle] = useState(false);

  useEffect(() => {
    if (!enabled) {
      return;
    }
    if ("requestIdleCallback" in window) {
      const handle = window.requestIdleCallback(() => setIdle(true), { timeout: 3000 });
      return () => window.cancelIdleCallback(handle);
    }
    const handle = setTimeout(() => setIdle(true), 1500);
    return () => clearTimeout(handle);
  }, [enabled]);

  return idle;
}

interface Particle {
  x: number;
  y: number;
  speed: number;
  char: string;
}

export function BackgroundEffects() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const matrixRef = useRef<Particle[]>([]);
  const [mounted, setMounted] = useState(false);
  const [isDark, setIsDark] = useState(false);
  const [isLowPerformance, setIsLowPerformance] = useState(false);
  const [shouldDisableEffects, setShouldDisableEffects] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const lastFrameTime = useRef(0);
  const render3D = useRender3D();
  const idle = useIdle(render3D);

  const chars = "アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン";

  useEffect(() => {
    setMounted(true);

    const { isLowEnd, shouldDisableEffects: disableEffects } = detectDeviceCapabilities();
    setIsLowPerformance(isLowEnd);
    setShouldDisableEffects(disableEffects);

    const isDarkMode = document.documentElement.classList.contains("dark");
    setIsDark(isDarkMode);

    const observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        if (mutation.type === "attributes" && mutation.attributeName === "class") {
          const isDarkMode = document.documentElement.classList.contains("dark");
          setIsDark(isDarkMode);
        }
      }
    });

    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });

    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const onMotionChange = () => setPrefersReducedMotion(motionQuery.matches);
    onMotionChange();
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      observer.disconnect();
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  useEffect(() => {
    if (!mounted || prefersReducedMotion || shouldDisableEffects || render3D) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return;
    }

    const resizeCanvas = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas);

    const baseParticleCount = isLowPerformance ? 20 : Math.floor(canvas.width / 100);
    const particleCount = Math.min(baseParticleCount, 60);

    matrixRef.current = Array.from({ length: particleCount }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      speed: 0.8 + Math.random() * 1.5,
      char: chars[Math.floor(Math.random() * chars.length)],
    }));

    let animationFrame: number;
    const targetFPS = isLowPerformance ? 20 : 30;
    const frameInterval = 1000 / targetFPS;

    const animate = (currentTime: number) => {
      if (currentTime - lastFrameTime.current < frameInterval) {
        animationFrame = requestAnimationFrame(animate);
        return;
      }

      lastFrameTime.current = currentTime;

      const bgColor = isDark ? "rgba(0, 0, 0, 0.02)" : "rgba(255, 255, 255, 0.02)";
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      const root = document.documentElement;
      const chroma = getComputedStyle(root).getPropertyValue("--terminal-green").trim();
      const fill = chroma || (isDark ? "#4ade80" : "#047857");
      ctx.save();
      ctx.globalAlpha = isDark ? 0.55 : 0.72;
      ctx.fillStyle = fill;
      ctx.font = "11px monospace";

      for (const particle of matrixRef.current) {
        ctx.fillText(particle.char, particle.x, particle.y);
        particle.y += particle.speed;

        if (particle.y > canvas.height + 50) {
          particle.y = -20;
          particle.x = Math.random() * canvas.width;
          particle.char = chars[Math.floor(Math.random() * chars.length)];
        }
      }

      ctx.restore();

      animationFrame = requestAnimationFrame(animate);
    };

    animate(0);

    return () => {
      window.removeEventListener("resize", resizeCanvas);
      cancelAnimationFrame(animationFrame);
    };
  }, [isDark, mounted, isLowPerformance, prefersReducedMotion, shouldDisableEffects, render3D]);

  if (!mounted) {
    return null;
  }

  if (shouldDisableEffects || prefersReducedMotion) {
    return (
      <>
        <div className="fixed top-0 left-0 w-full h-28 bg-gradient-to-b from-black/8 to-transparent dark:from-slate-950/40 pointer-events-none z-0" />
        <div className="fixed bottom-0 left-0 w-full h-28 bg-gradient-to-t from-black/8 to-transparent dark:from-slate-950/40 pointer-events-none z-0" />
      </>
    );
  }

  return (
    <>
      {render3D ? (
        idle && <GlyphField3D />
      ) : (
        <canvas
          ref={canvasRef}
          className={`fixed top-0 left-0 w-full h-full pointer-events-none z-0 ${
            isLowPerformance
              ? isDark
                ? "opacity-[0.06]"
                : "opacity-[0.03]"
              : isDark
                ? "opacity-[0.09]"
                : "opacity-[0.05]"
          }`}
        />
      )}

      <div className="fixed top-0 left-0 w-full h-28 bg-gradient-to-b from-black/12 to-transparent dark:from-slate-950/50 pointer-events-none z-0" />
      <div className="fixed bottom-0 left-0 w-full h-28 bg-gradient-to-t from-black/12 to-transparent dark:from-slate-950/50 pointer-events-none z-0" />

      {!isLowPerformance && (
        <motion.div
          className="fixed top-0 left-0 w-full h-full pointer-events-none z-0"
          animate={{
            background: [
              "radial-gradient(circle at 0% 0%, rgba(255,95,31,0.04) 0%, transparent 42%)",
              "radial-gradient(circle at 100% 100%, rgba(255,95,31,0.035) 0%, transparent 42%)",
            ],
          }}
          transition={{
            duration: 20,
            repeat: Infinity,
            repeatType: "reverse",
            ease: "linear",
          }}
        />
      )}
    </>
  );
}
