"use client";

import { motion } from "framer-motion";
import { useMemo, useState } from "react";
import type { MarketplacePlugin, SeedData } from "@/lib/data";
import { computeStats, fmtNumber, modulesInSlotOrder, seriesColorFor, uptimeLabel } from "@/lib/data";
import { useLiveData } from "@/lib/hooks/useLiveData";
import { ActivityLog } from "./ActivityLog";
import { AIInsights } from "./AIInsights";
import { AlertIcon, ClockIcon, ModulesIcon, PulseIcon } from "./icons";
import { MarketplaceGrid } from "./MarketplaceGrid";
import { ModuleCard } from "./ModuleCard";
import { StatTile } from "./StatTile";
import { TopBar } from "./TopBar";
import { usePrefersReducedMotion } from "./usePrefersReducedMotion";
import { buildMergedLog, overallStatus } from "./utils";
import { db } from "@/lib/firebase";
import { setDoc, doc, collection, deleteDoc, getDocs, query, where, writeBatch, serverTimestamp, addDoc, onSnapshot, orderBy, limit } from "firebase/firestore";
import type { LogItem, ModuleRuntime } from "./utils";

// ── Virtual clock tick ──────────────────────────────────────────────────────
// The virtual clock still uses Date.now() + elapsed for the header timestamp.
// We keep the 1s clock tick via useEffect on the clock state, but module data
// now comes entirely from SWR — no local simulation tick needed.
import { useEffect, useRef } from "react";

const CLOCK_TICK_MS = 1000;

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" } },
};

function initModules(data: SeedData): ModuleRuntime[] {
  return modulesInSlotOrder(data).map((def) => ({
    def,
    series: def.series ? def.series.map((p) => ({ ...p })) : null,
    status: def.status,
    latest: def.latest,
  }));
}

function pad2(n: number): string {
  return n < 10 ? "0" + n : "" + n;
}

export function DashboardApp({ initialData }: { initialData: SeedData }) {
  const reduceMotion = usePrefersReducedMotion();
  const { data: liveData, pollStatus } = useLiveData(initialData);

  const [localLogItems, setLocalLogItems] = useState<LogItem[]>([]);
  const [localInstalled, setLocalInstalled] = useState<MarketplacePlugin[]>([]);
  const [localUninstalled, setLocalUninstalled] = useState<Set<string>>(() => new Set());

  const virtualData = useMemo(() => {
    let newModules = liveData.modules.filter((m) => !localUninstalled.has(m.slug));
    
    const existingSlugs = new Set(newModules.map((m) => m.slug));
    const newlyInstalled = localInstalled
      .filter((p) => !existingSlugs.has(p.slug))
      .map((p) => ({
        id: `local-${p.slug}`,
        slug: p.slug,
        label: p.name,
        slot: p.target_slot || "B2",
        sensor_chip: p.sensor_chip || "",
        metric_key: p.metric_key || "",
        unit: p.unit || "",
        author: p.author,
        status: "good" as const,
        latest: 0,
        thresholds: p.thresholds || {},
        series: [],
        connected_at: new Date().toISOString(),
      }));

    newModules = [...newModules, ...newlyInstalled];

    const newMarketplace = liveData.marketplace.map((p) => {
      if (localUninstalled.has(p.slug)) return { ...p, installed: false };
      if (localInstalled.some((ip) => ip.slug === p.slug)) return { ...p, installed: true };
      return p;
    });

    return {
      ...liveData,
      modules: newModules,
      marketplace: newMarketplace,
    };
  }, [liveData, localInstalled, localUninstalled]);

  const modules: ModuleRuntime[] = useMemo(() => initModules(virtualData), [virtualData]);

  const logItems: LogItem[] = useMemo(() => {
    const fresh = buildMergedLog(virtualData.events, virtualData.modules);
    const freshKeys = new Set(fresh.map((i) => `${i.t}|${i.message}`));
    const localOnly = localLogItems.filter((i) => !freshKeys.has(`${i.t}|${i.message}`));
    return [...localOnly, ...fresh].slice(0, 200);
  }, [virtualData, localLogItems]);

  const marketplace = virtualData.marketplace;

  const [loadedAt, setLoadedAt] = useState<number | null>(null);
  const [nowMs, setNowMs] = useState<number | null>(null);

  const seedNowMs = useRef(new Date(initialData.generated_at).getTime());

  useEffect(() => {
    const t = Date.now();
    setLoadedAt(t);
    setNowMs(t);
  }, []);

  useEffect(() => {
    if (reduceMotion) return;
    const id = setInterval(() => setNowMs(Date.now()), CLOCK_TICK_MS);
    return () => clearInterval(id);
  }, [reduceMotion]);

  const elapsedMs = reduceMotion || loadedAt == null ? 0 : (nowMs ?? loadedAt) - loadedAt;
  const virtualNow = useMemo(() => new Date(seedNowMs.current + elapsedMs), [elapsedMs]);

  const stats = useMemo(() => computeStats(virtualData), [virtualData]);

  const alertBreakdown = useMemo(() => {
    let warn = 0;
    let crit = 0;
    modules.forEach((m) => {
      if (m.status === "warning") warn++;
      else if (m.status === "critical") crit++;
    });
    return { warn, crit, total: warn + crit };
  }, [modules]);

  const overall = useMemo(() => overallStatus(modules.map((m) => m.status)), [modules]);

  const elapsedHrs = elapsedMs / 3_600_000;
  const uptimeHours = liveData.core.uptime_hours + elapsedHrs;
  const uptimeDays = Math.floor(uptimeHours / 24);
  const uptimeHrs = Math.floor(uptimeHours % 24);
  const uptimeMins = Math.floor((uptimeHours * 60) % 60);
  const uptimeValue =
    loadedAt == null ? uptimeLabel(liveData.core.uptime_hours) : `${uptimeDays}d ${uptimeHrs}h`;

  const [dbStatus, setDbStatus] = useState<"connected" | "offline">(db ? "connected" : "offline");

  useEffect(() => {
    if (!db) {
      setDbStatus("offline");
      return;
    }
    setDbStatus("connected");
  }, []);

  // Track module statuses to generate critical events on transition
  const prevStatuses = useRef<Record<string, "good" | "warning" | "critical">>({});
  const modulesRef = useRef(modules);
  useEffect(() => {
    modulesRef.current = modules;
    if (!db) return;
    modules.forEach((m) => {
      const pStatus = prevStatuses.current[m.def.id] || "good";
      if (m.status === "critical" && pStatus !== "critical") {
        // Transitioned to critical, write an event!
        addDoc(collection(db, "events"), {
          module_id: m.def.id,
          event_type: "alert",
          severity: "critical",
          message: `${m.def.label} (${m.def.metric_key}) reached critical level: ${m.latest}`,
          created_at: serverTimestamp()
        }).catch(console.error);
      }
      prevStatuses.current[m.def.id] = m.status;
    });
  }, [modules]);

  // Listener for critical events to send notifications
  const lastNotified = useRef<Record<string, number>>({}); // Track last notification time per module_id
  const THROTTLE_MS = 15 * 60 * 1000; // 15 minutes

  useEffect(() => {
    if (!db || loadedAt == null) return;

    // We use loadedAt to only catch events that happen *after* dashboard loads
    // But Firestore doesn't filter perfectly by client-side Date without indexing carefully.
    // Instead, we just filter everything in the snapshot locally based on a Date obj.
    const sessionStart = new Date(loadedAt);

    const q = query(
      collection(db, "events"),
      orderBy("created_at", "desc"),
      limit(50)
    );

    const unsubscribe = onSnapshot(q, (snapshot) => {
      snapshot.docChanges().forEach((change) => {
        if (change.type === "added") {
          const event = change.doc.data();
          if (event.severity !== "critical") return;
          
          const eventTime = event.created_at?.toDate ? event.created_at.toDate() : new Date(event.created_at || event.t);
          
          if (eventTime > sessionStart) {
            const moduleId = event.module_id;
            const now = Date.now();
            const lastTime = lastNotified.current[moduleId] || 0;

            if (now - lastTime > THROTTLE_MS) {
              lastNotified.current[moduleId] = now;
              
              const mod = modulesRef.current.find(m => m.def.id === moduleId);
              const metricKey = mod?.def.metric_key || "unknown_metric";
              const val = mod?.latest ?? "N/A";
              
              let threshold = "N/A";
              if (mod?.def.thresholds) {
                if (mod.def.thresholds.critical_max != null && typeof val === 'number' && val >= mod.def.thresholds.critical_max) {
                  threshold = mod.def.thresholds.critical_max.toString();
                } else if (mod.def.thresholds.critical_min != null && typeof val === 'number' && val <= mod.def.thresholds.critical_min) {
                  threshold = mod.def.thresholds.critical_min.toString();
                }
              }

              // Send notification
              fetch("/api/notify-critical", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  module_id: moduleId,
                  metric_key: metricKey,
                  value: val,
                  threshold,
                  message: event.message,
                  timestamp: eventTime.toISOString()
                }),
              }).catch(console.error);
            }
          }
        }
      });
    });

    return () => unsubscribe();
  }, [loadedAt]);

  function handleInstall(plugin: MarketplacePlugin) {
    setLocalUninstalled((prev) => {
      const next = new Set(prev);
      next.delete(plugin.slug);
      return next;
    });
    setLocalInstalled((prev) => [...prev, plugin]);
    setLocalLogItems((prev) => [
      {
        t: virtualNow.toISOString(),
        severity: "info",
        module: plugin.name,
        type: "plugin",
        message: `Plugin '${plugin.name}' (${plugin.slug}) installed — seated in slot ${plugin.target_slot ?? "unassigned"}.`,
      },
      ...prev,
    ]);

    if (db) {
      const modId = `mod-${plugin.slug}-${Date.now()}`;
      setDoc(doc(db, "modules", modId), {
        id: modId,
        plugin_slug: plugin.slug,
        label: plugin.name,
        slot: plugin.target_slot || "B2",
        status: "good",
        connected_at: new Date().toISOString(),
      }).then(() => {
        if (plugin.metric_key) {
          const readingId = `reading-${modId}-${Date.now()}`;
          setDoc(doc(db, "readings", readingId), {
            module_id: modId,
            metric_key: plugin.metric_key,
            value: 0,
            unit: plugin.unit || "",
            recorded_at: new Date().toISOString(),
          }).catch(console.error);
        }
      }).catch(console.error);
    }
  }

  function handleUninstall(plugin: MarketplacePlugin) {
    setLocalInstalled((prev) => prev.filter((p) => p.slug !== plugin.slug));
    setLocalUninstalled((prev) => {
      const next = new Set(prev);
      next.add(plugin.slug);
      return next;
    });
    setLocalLogItems((prev) => [
      {
        t: virtualNow.toISOString(),
        severity: "warning",
        module: plugin.name,
        type: "plugin",
        message: `Plugin '${plugin.name}' (${plugin.slug}) was uninstalled and removed from the dashboard.`,
      },
      ...prev,
    ]);

    if (db) {
      const q = query(collection(db, "modules"), where("plugin_slug", "==", plugin.slug));
      getDocs(q).then((snapshot) => {
        if (!snapshot.empty) {
          const batch = writeBatch(db);
          const ids = snapshot.docs.map((d) => d.data().id);
          
          snapshot.docs.forEach((d) => batch.delete(d.ref));
          
          const readingsQ = query(collection(db, "readings"), where("module_id", "in", ids));
          getDocs(readingsQ).then((readingsSnap) => {
            readingsSnap.docs.forEach((rDoc) => batch.delete(rDoc.ref));
            batch.commit().catch(console.error);
          }).catch(console.error);
        }
      }).catch(console.error);
    }
  }

  return (
    <div className="flex min-h-full flex-1 flex-col">
      <TopBar
        virtualNow={virtualNow}
        coreName={liveData.core.name}
        firmware={liveData.core.firmware}
        overallStatus={overall}
        pollStatus={pollStatus}
        dbStatus={dbStatus}
      />

      <div className="mx-auto w-full max-w-[1440px] flex-1 px-6 pb-16">
        <section className="mt-9" aria-label="System summary">
          <motion.div 
            // @ts-ignore
            variants={containerVariants}
            initial={reduceMotion ? false : "hidden"}
            animate={reduceMotion ? false : "show"}
            className="grid grid-cols-1 gap-3.5 min-[560px]:grid-cols-2 min-[901px]:grid-cols-4"
          >
            <motion.div 
              // @ts-ignore
              variants={itemVariants}>
              <StatTile
                label="Active modules"
                value={fmtNumber(stats.activeModules)}
                caption={<span>/ {stats.totalSlots}</span>}
                icon={<ModulesIcon />}
              />
            </motion.div>
            <motion.div 
              // @ts-ignore
              variants={itemVariants}>
              <StatTile
                label="Open alerts"
                value={fmtNumber(alertBreakdown.total)}
                caption={
                  alertBreakdown.total === 0 ? (
                    <span>all modules nominal</span>
                  ) : (
                    <>
                      {alertBreakdown.warn > 0 && (
                        <>
                          <span className="inline-block h-1.5 w-1.5 rounded-full bg-warning" />
                          <span>{alertBreakdown.warn} warning</span>
                        </>
                      )}
                      {alertBreakdown.crit > 0 && (
                        <>
                          <span className="inline-block h-1.5 w-1.5 rounded-full bg-critical" />
                          <span>{alertBreakdown.crit} critical</span>
                        </>
                      )}
                    </>
                  )
                }
                icon={<AlertIcon />}
              />
            </motion.div>
            <motion.div 
              // @ts-ignore
              variants={itemVariants}>
              <StatTile
                label="Avg sample rate"
                value={fmtNumber(stats.avgSamplesPerHour)}
                caption={<span>/hr per module</span>}
                icon={<PulseIcon />}
              />
            </motion.div>
            <motion.div 
              // @ts-ignore
              variants={itemVariants}>
              <StatTile
                label="Core uptime"
                value={uptimeValue}
                caption={<span>since last reboot{loadedAt != null ? ` · ${pad2(uptimeMins)}m` : ""}</span>}
                icon={<ClockIcon />}
              />
            </motion.div>
          </motion.div>
        </section>

        <section className="mt-9" aria-labelledby="modules-heading">
          <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-3">
            <h2 id="modules-heading" className="flex items-center gap-2.5 font-display text-[13px] font-extrabold tracking-[0.08em] text-ink uppercase">
              Modules <span className="font-mono font-normal normal-case text-ink-muted">({modules.length})</span>
            </h2>
            <div className="font-mono text-[12px] text-ink-muted">
              Slots A1&ndash;A4 &middot; B1&ndash;B3 &middot; C1 &mdash; one shared I2C / analog / digital bus per slot
            </div>
          </div>
          <motion.div 
            // @ts-ignore
            variants={containerVariants}
            initial={reduceMotion ? false : "hidden"}
            animate={reduceMotion ? false : "show"}
            className="grid grid-cols-[repeat(auto-fit,minmax(330px,1fr))] gap-3.5"
          >
            {modules.map((m) => (
              <motion.div 
                key={m.def.id} 
                // @ts-ignore
                variants={itemVariants}>
                <ModuleCard runtime={m} color={seriesColorFor(m.def.slug)} now={virtualNow} />
              </motion.div>
            ))}
          </motion.div>
        </section>

        <AIInsights modules={modules} />

        <ActivityLog items={logItems} now={virtualNow} />

        <MarketplaceGrid plugins={marketplace} onInstall={handleInstall} onUninstall={handleUninstall} />

        <footer className="mt-11 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-4.5 font-mono text-[11px] text-ink-muted">
          <span>Nodeframe &middot; MIT licensed</span>
          <span>snapshot {liveData.generated_at}</span>
        </footer>
      </div>
    </div>
  );
}
