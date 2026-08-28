"use client";

import { motion } from "framer-motion";
import type { MarketplacePlugin } from "@/lib/data";
import { PlusIcon } from "./icons";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";

function MarketCard({ plugin, onInstall, onUninstall }: { plugin: MarketplacePlugin; onInstall: (plugin: MarketplacePlugin) => void; onUninstall: (plugin: MarketplacePlugin) => void }) {
  return (
    <div className="flex flex-col gap-2.5 rounded-lg border border-border bg-surface px-4 py-3.5 transition-all duration-200 hover:border-border-strong hover:bg-surface-2 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="text-[14px] font-bold text-ink">{plugin.name}</div>
          {plugin.sensor_chip && <div className="mt-0.5 font-mono text-[10.5px] text-ink-muted">{plugin.sensor_chip}</div>}
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5">
        <span className="rounded border border-border-strong bg-surface-2 px-2 py-0.5 font-mono text-[9.5px] font-semibold tracking-wider text-teal uppercase">
          {plugin.category}
        </span>
      </div>
      <div className="flex-1 text-[12px] leading-[1.5] text-ink-secondary">{plugin.description}</div>
      <div className="flex items-center justify-between gap-2 border-t border-border/80 pt-2.5">
        <div className="flex flex-col gap-0.5 font-mono text-[10.5px] text-ink-muted">
          <div>
            by <b className="font-semibold text-ink-secondary">{plugin.author}</b>
          </div>
          <div>{plugin.installed ? "running now" : plugin.target_slot ? `seats in slot ${plugin.target_slot}` : "no slot assigned"}</div>
        </div>
        {plugin.installed ? (
          <button
            type="button"
            onClick={() => onUninstall(plugin)}
            className="inline-flex items-center gap-1.5 rounded border border-critical/40 bg-critical/10 px-3 py-1.5 font-mono text-[11px] font-bold tracking-wider text-critical uppercase transition-colors hover:bg-critical/20"
          >
            <span>Uninstall</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onInstall(plugin)}
            className="inline-flex items-center gap-1.5 rounded border border-teal/40 bg-teal/10 px-3 py-1.5 font-mono text-[11px] font-bold tracking-wider text-teal uppercase transition-colors hover:bg-teal/20"
          >
            <PlusIcon />
            <span>Install</span>
          </button>
        )}
      </div>
    </div>
  );
}

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

export function MarketplaceGrid({ plugins, onInstall, onUninstall }: { plugins: MarketplacePlugin[]; onInstall: (plugin: MarketplacePlugin) => void; onUninstall: (plugin: MarketplacePlugin) => void }) {
  const reduceMotion = usePrefersReducedMotion();

  return (
    <section className="mt-9">
      <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="flex items-center gap-2.5 font-display text-[14px] font-extrabold tracking-wider text-ink uppercase">
          Plugin Marketplace <span className="font-mono text-teal font-medium normal-case">({plugins.length})</span>
        </h2>
        <div className="font-mono text-[12px] text-ink-muted">New sensor type = one manifest row, not a firmware rewrite</div>
      </div>
      <motion.div 
        variants={containerVariants}
        initial={reduceMotion ? false : "hidden"}
        animate={reduceMotion ? false : "show"}
        className="grid grid-cols-[repeat(auto-fill,minmax(280px,1fr))] gap-3.5"
      >
        {plugins.map((p) => (
          <motion.div key={p.slug} variants={itemVariants}>
            <MarketCard plugin={p} onInstall={onInstall} onUninstall={onUninstall} />
          </motion.div>
        ))}
      </motion.div>
    </section>
  );
}

