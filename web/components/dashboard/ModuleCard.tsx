"use client";

import { useEffect, useState } from "react";
import { motion, useSpring } from "framer-motion";
import { fmtNumber } from "@/lib/data";
import { SparkChart } from "./SparkChart";
import { StatusPill } from "./StatusPill";
import { METRIC_LABEL, agoDays, thresholdsFor } from "./utils";
import type { ModuleRuntime } from "./utils";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import { ThresholdSettingsModal } from "./ThresholdSettingsModal";

function ModuleCounter({ value }: { value: number }) {
  const reduceMotion = usePrefersReducedMotion();
  const spring = useSpring(0, { mass: 0.8, stiffness: 75, damping: 15 });
  const [displayValue, setDisplayValue] = useState(value);

  useEffect(() => {
    spring.set(value);
  }, [spring, value]);

  useEffect(() => {
    if (reduceMotion) {
      setDisplayValue(value);
      return;
    }
    const unsubscribe = spring.on("change", (latest) => {
      setDisplayValue(Number.isInteger(value) ? Math.round(latest) : parseFloat(latest.toFixed(1)));
    });
    return () => unsubscribe();
  }, [spring, value, reduceMotion]);

  return <span>{fmtNumber(displayValue)}</span>;
}

export function ModuleCard({ runtime, color, now }: { runtime: ModuleRuntime; color: string; now: Date }) {
  const { def, series, status, latest } = runtime;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const reduceMotion = usePrefersReducedMotion();

  return (
    <div className="relative group">
      {!reduceMotion && status === "critical" && (
        <motion.div
          className="absolute -inset-[3px] rounded-lg bg-critical opacity-30 blur-md pointer-events-none"
          animate={{ opacity: [0.3, 0.7, 0.3] }}
          transition={{ duration: 1.2, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      {!reduceMotion && status === "warning" && (
        <motion.div
          className="absolute -inset-[3px] rounded-lg bg-warning opacity-20 blur-md pointer-events-none"
          animate={{ opacity: [0.2, 0.5, 0.2] }}
          transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
        />
      )}
      <article 
        className={`relative flex flex-col gap-3.5 rounded-lg border border-border bg-surface px-5 pt-4 pb-3.5 transition-all duration-200 hover:border-border-strong hover:bg-surface-2 shadow-sm z-10 ${status === 'critical' ? 'border-critical/30 bg-critical/5' : ''} ${status === 'warning' ? 'border-warning/30 bg-warning/5' : ''}`}
        style={{ borderLeft: `3px solid ${color}` }}
      >
      <div className="flex items-start justify-between gap-2.5">
        <div className="flex items-center gap-2.5">
          <span 
            className="flex-none rounded border border-border-strong bg-surface-2 px-2 py-0.5 font-mono text-[11px] font-bold text-ink"
            style={{ color: color }}
          >
            {def.slot}
          </span>
          <div className="flex min-w-0 flex-col gap-0.5">
            <span className="text-[15px] font-bold text-ink tracking-tight">{def.label}</span>
            <span className="font-mono text-[11px] text-ink-muted">{def.sensor_chip}</span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button 
            onClick={() => setSettingsOpen(true)}
            className="text-ink-muted hover:text-ink transition-colors p-1 rounded hover:bg-surface-2"
            title="Configure Thresholds"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>
          </button>
          <StatusPill status={status} label={status.toUpperCase()} />
        </div>
      </div>

      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-mono text-[28px] font-bold tabular-nums text-ink">
          <ModuleCounter value={latest ?? 0} />
        </span>
        <span className="font-mono text-[12px] font-medium text-ink-secondary">{def.unit}</span>
      </div>

      <div>
        <div className="mb-1.5 font-mono text-[10px] font-semibold tracking-wider text-ink-muted uppercase">
          {(METRIC_LABEL[def.slug] || "READING") + ` (${def.unit})`}
        </div>
        <SparkChart
          points={(series ?? []).map((p) => ({ t: p.t, v: p.v }))}
          color={color}
          unit={def.unit ?? ""}
          thresholds={thresholdsFor(def)}
          ariaLabel={`${def.label} over time`}
          heightClassName="h-[118px]"
        />
      </div>

      <div className="mt-0.5 flex items-center justify-between border-t border-border/80 pt-2 font-mono text-[10.5px] text-ink-muted">
        <span className="font-semibold" style={{ color: color }}>{def.author || "nodeframe-core"}</span>
        <span>connected {agoDays(def.connected_at, now)}</span>
      </div>

      {settingsOpen && (
        <ThresholdSettingsModal module={def} onClose={() => setSettingsOpen(false)} />
      )}
      </article>
    </div>
  );
}

