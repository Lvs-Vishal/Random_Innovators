"use client";

import { motion } from "framer-motion";
import { severityIcon } from "./icons";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

export type PillStatus = "good" | "warning" | "critical" | "info";

const STATUS_CLASSES: Record<PillStatus, string> = {
  good: "text-good border-good/40 bg-good/10 shadow-[0_0_12px_rgba(0,255,102,0.15)]",
  warning: "text-warning border-warning/40 bg-warning/10 shadow-[0_0_12px_rgba(255,170,0,0.15)]",
  critical: "text-critical border-critical/50 bg-critical/15 shadow-[0_0_12px_rgba(255,0,85,0.2)]",
  info: "text-teal border-teal/40 bg-teal/10 shadow-[0_0_12px_rgba(0,255,102,0.12)]",
};

export function StatusPill({ status, label }: { status: PillStatus; label?: string }) {
  const reduceMotion = usePrefersReducedMotion();

  return (
    <motion.span
      layout={!reduceMotion}
      transition={{ duration: 0.25, ease: "easeInOut" }}
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border py-1 px-2.5 font-mono text-[10.5px] font-bold tracking-wider uppercase ${STATUS_CLASSES[status]}`}
    >
      {severityIcon(status)}
      <span>{label ?? status.toUpperCase()}</span>
    </motion.span>
  );
}

