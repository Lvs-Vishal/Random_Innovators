"use client";

import { useState, useEffect } from "react";
import { collection, onSnapshot, FirestoreError, query, orderBy, limit } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { seed, type SeedData, type Module, type SystemEvent, type MarketplacePlugin } from "@/lib/data";
import { computeStatus } from "@/components/dashboard/utils";
export type PollStatus = "connecting" | "live" | "error";

interface UseLiveDataResult {
  data: SeedData;
  pollStatus: PollStatus;
}

function getTimeMs(r: any): number {
  if (!r || !r.recorded_at) return 0;
  if (typeof r.recorded_at.toMillis === "function") return r.recorded_at.toMillis();
  if (typeof r.recorded_at.toDate === "function") return r.recorded_at.toDate().getTime();
  if (typeof r.recorded_at === "string") return new Date(r.recorded_at).getTime() || 0;
  if (typeof r.recorded_at === "number") return r.recorded_at;
  return 0;
}

export function useLiveData(initialData: SeedData): UseLiveDataResult {
  const [data, setData] = useState<SeedData>(initialData);
  const [pollStatus, setPollStatus] = useState<PollStatus>("connecting");

  useEffect(() => {
    if (!db) {
      console.error("Firebase db is not initialized.");
      setPollStatus("error");
      setData(seed);
      return;
    }

    let pluginsData: any[] = [];
    let modulesData: any[] = [];
    let readingsData: any[] = [];
    let eventsData: any[] = [];
    let thresholdsData: any[] = [];

    let initialized = {
      plugins: false,
      modules: false,
      readings: false,
      events: false,
      thresholds: false,
    };

    const updateData = () => {
      if (!initialized.plugins || !initialized.modules || !initialized.readings || !initialized.events || !initialized.thresholds) return;

      try {
        const marketplace: MarketplacePlugin[] = (pluginsData.length > 0 ? pluginsData : seed.marketplace).map((p: any) => ({
          slug: p.slug,
          name: p.name || p.slug,
          sensor_chip: p.sensor_chip,
          category: p.category || "General",
          author: p.author || "nodeframe-core",
          installed: modulesData.some((m: any) => m.plugin_slug === p.slug),
          description: p.description || "",
          target_slot: p.target_slot,
          metric_key: p.metric_key,
          unit: p.unit,
          thresholds: {
            warning_max: p.warning_max,
            critical_max: p.critical_max,
            warning_min: p.warning_min,
            critical_min: p.critical_min,
          },
        }));

        // Sort all readings descending by time
        const sortedReadings = [...readingsData].sort((a, b) => getTimeMs(b) - getTimeMs(a));

        const modules: Module[] = modulesData.map((m: any) => {
          const p = pluginsData.find((pl: any) => pl.slug === m.plugin_slug);
          const seedMod = seed.modules.find((sm) => sm.slug === m.plugin_slug || sm.id === m.id);
          const targetMetricKey = p?.metric_key || m.metric_key || seedMod?.metric_key;

          // Flexible matching for ESP32 & simulated module IDs / metric keys
          const shortSlug = (m.plugin_slug || "").split("-")[0]; // e.g. "sound", "temp", "proximity"
          const modReadings = sortedReadings
            .filter((r: any) => {
              if (r.module_id === m.id) return true;
              if (r.module_id === m.plugin_slug) return true;
              if (targetMetricKey && r.metric_key === targetMetricKey) return true;
              if (shortSlug && r.module_id && r.module_id.includes(shortSlug)) return true;
              return false;
            })
            .slice(0, 30)
            .reverse();

          const nowTime = Date.now();
          const processedReadings = modReadings.map((r: any, idx: number) => {
            let isoTime = new Date().toISOString();
            if (r.recorded_at) {
              if (typeof r.recorded_at.toDate === "function") {
                isoTime = r.recorded_at.toDate().toISOString();
              } else if (typeof r.recorded_at === "string") {
                isoTime = r.recorded_at;
              }
            } else {
              isoTime = new Date(nowTime - (modReadings.length - 1 - idx) * 5000).toISOString();
            }
            return { t: isoTime, v: typeof r.value === "number" ? r.value : parseFloat(r.value) || 0 };
          });

          const latestReading =
            processedReadings.length > 0
              ? processedReadings[processedReadings.length - 1].v
              : seedMod?.latest ?? 0;

          const series =
            processedReadings.length > 0
              ? processedReadings
              : seedMod?.series ?? [];

          const actualMetricKey = targetMetricKey || seedMod?.metric_key || "";
          const fsThreshold = thresholdsData.find((t: any) => t.module_id === m.id && t.metric_key === actualMetricKey);
          let thresholds;
          if (fsThreshold) {
            thresholds = {
              warning_max: fsThreshold.warning_max,
              critical_max: fsThreshold.critical_max,
              warning_min: fsThreshold.warning_min,
              critical_min: fsThreshold.critical_min,
              enabled: fsThreshold.enabled ?? true,
            };
          } else {
            thresholds = {
              warning_max: p?.warning_max ?? seedMod?.thresholds?.warning_max,
              critical_max: p?.critical_max ?? seedMod?.thresholds?.critical_max,
              warning_min: p?.warning_min ?? seedMod?.thresholds?.warning_min,
              critical_min: p?.critical_min ?? seedMod?.thresholds?.critical_min,
              enabled: true,
            };
          }

          const status = computeStatus(latestReading, thresholds);

          return {
            id: m.id,
            slug: m.plugin_slug,
            label: m.label || seedMod?.label || m.plugin_slug,
            slot: m.slot || p?.target_slot || seedMod?.slot || "A1",
            sensor_chip: p?.sensor_chip || seedMod?.sensor_chip || "",
            metric_key: actualMetricKey,
            unit: p?.unit || m.unit || seedMod?.unit || "",
            author: p?.author || seedMod?.author || "nodeframe-core",
            status,
            latest: latestReading,
            thresholds,
            series,
            connected_at: m.connected_at || new Date().toISOString(),
          };
        });

        const sysEvents: SystemEvent[] = eventsData.map((e: any) => {
          const m = modulesData.find((mod: any) => mod.id === e.module_id);
          return {
            t: e.created_at || new Date().toISOString(),
            type: e.event_type || "system",
            severity: (e.severity as "info" | "warning" | "critical") || "info",
            module: m?.label || "System",
            message: e.message || "",
          };
        });

        setData({
          generated_at: new Date().toISOString(),
          core: {
            name: "Nodeframe Core Live",
            firmware: "v2.0.1",
            uptime_hours: 24,
            slots_total: 8,
            slots_used: modules.length,
          },
          modules,
          events: sysEvents.length > 0 ? sysEvents : seed.events,
          marketplace,
        });
        setPollStatus("live");
      } catch (err) {
        console.error("Error processing real-time data:", err);
      }
    };

    const handleError = (error: FirestoreError) => {
      console.warn(`Firestore onSnapshot warning. Code: ${error.code}`, error);
    };

    const unsubPlugins = onSnapshot(collection(db, "plugins"), (snap) => {
      pluginsData = snap.docs.map((d) => d.data());
      initialized.plugins = true;
      updateData();
    }, handleError);

    const unsubModules = onSnapshot(collection(db, "modules"), (snap) => {
      modulesData = snap.docs.map((d) => d.data());
      initialized.modules = true;
      updateData();
    }, handleError);

    const readingsQuery = query(collection(db, "readings"), orderBy("recorded_at", "desc"), limit(500));
    const unsubReadings = onSnapshot(readingsQuery, (snap) => {
      readingsData = snap.docs.map((d) => d.data());
      initialized.readings = true;
      updateData();
    }, handleError);

    const eventsQuery = query(collection(db, "events"), orderBy("created_at", "desc"), limit(100));
    const unsubEvents = onSnapshot(eventsQuery, (snap) => {
      eventsData = snap.docs.map((d) => d.data());
      initialized.events = true;
      updateData();
    }, handleError);

    const unsubThresholds = onSnapshot(collection(db, "module_thresholds"), (snap) => {
      thresholdsData = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      initialized.thresholds = true;
      updateData();
    }, handleError);

    return () => {
      unsubPlugins();
      unsubModules();
      unsubReadings();
      unsubEvents();
      unsubThresholds();
    };
  }, []);

  return { data, pollStatus };
}

