"use client";

import { useEffect, useState, type ReactNode } from "react";
import { motion, useSpring, useTransform } from "framer-motion";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

function Counter({ value }: { value: number }) {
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

  return <span>{displayValue.toLocaleString()}</span>;
}

export function StatTile({
  label,
  value,
  caption,
  icon,
}: {
  label: string;
  value: string | number;
  caption: ReactNode;
  icon: ReactNode;
}) {
  const isNumeric = typeof value === "number" || (!isNaN(Number(value)) && typeof value !== "boolean" && value !== "");

  return (
    <div className="flex min-w-0 flex-col gap-2 rounded-lg border border-border bg-surface px-5 py-4 transition-all duration-200 hover:border-border-strong hover:bg-surface-2 shadow-sm">
      <div className="flex items-start justify-between">
        <div className="font-mono text-[11px] font-semibold tracking-wider text-ink-muted uppercase">{label}</div>
        <div className="text-teal opacity-80">{icon}</div>
      </div>
      <div className="flex flex-wrap items-baseline gap-2">
        <span className="font-display text-[32px] leading-none font-extrabold tracking-tight text-ink">
          {isNumeric ? <Counter value={Number(value)} /> : value}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px] text-ink-secondary">{caption}</div>
    </div>
  );
}

