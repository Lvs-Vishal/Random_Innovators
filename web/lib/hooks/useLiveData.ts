"use client";

import { useState, useEffect } from "react";
import { collection, query, orderBy, limit, onSnapshot, FirestoreError } from "firebase/firestore";
import { db } from "@/lib/firebase";
import { seed, type SeedData, type Module, type SystemEvent, type MarketplacePlugin } from "@/lib/data";

export type PollStatus = "connecting" | "live" | "error";

interface UseLiveDataResult {
  data: SeedData;
  pollStatus: PollStatus;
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

    let initialized = {
      plugins: false,
      modules: false,
      readings: false,
      events: false,
    };

    const updateData = () => {
      // Only process when all collections have loaded their initial state
      if (!initialized.plugins || !initialized.modules || !initialized.readings || !initialized.events) return;

      try {
        const marketplace: MarketplacePlugin[] = pluginsData.map((p: any) => ({
          slug: p.slug,
          name: p.name,
          sensor_chip: p.sensor_chip,
          category: p.category,
          author: p.author,
          installed: modulesData.some((m: any) => m.plugin_slug === p.slug),
          description: p.description,
          target_slot: p.target_slot,
          metric_key: p.metric_key,
          unit: p.unit,
          thresholds: {
            warn_above: p.warn_above,
            crit_above: p.crit_above,
            warn_below: p.warn_below,
            crit_below: p.crit_below,
          },
        }));

        const modules: Module[] = modulesData.map((m: any) => {
          const p = pluginsData.find((pl: any) => pl.slug === m.plugin_slug);
          
          const modReadings = readingsData
            .filter((r: any) => r.module_id === m.id)
            .slice(0, 30)
            .reverse();

          const nowTime = Date.now();
          modReadings.forEach((r: any, idx: number) => {
            if (!r.recorded_at) {
              r.recorded_at = new Date(nowTime - (modReadings.length - 1 - idx) * 5000).toISOString();
            } else if (r.recorded_at && typeof r.recorded_at.toDate === 'function') {
              r.recorded_at = r.recorded_at.toDate().toISOString();
            }
          });

          const latestReading = modReadings.length > 0 ? modReadings[modReadings.length - 1].value : 0;
          
          const series = modReadings.length > 0
              ? modReadings.map((r: any) => ({ t: r.recorded_at, v: r.value }))
              : [];

          return {
            id: m.id,
            slug: m.plugin_slug,
            label: m.label || m.plugin_slug,
            slot: m.slot || p?.target_slot || "A1",
            sensor_chip: p?.sensor_chip || "",
            metric_key: (modReadings.length > 0 ? modReadings[modReadings.length - 1].metric_key : p?.metric_key) || "",
            unit: (modReadings.length > 0 ? modReadings[modReadings.length - 1].unit : p?.unit) || "",
            author: p?.author || "nodeframe-core",
            status: (m.status as "good" | "warning" | "critical") || "good",
            latest: latestReading,
            thresholds: {
              warn_above: p?.warn_above,
              crit_above: p?.crit_above,
              warn_below: p?.warn_below,
              crit_below: p?.crit_below,
            },
            series,
            connected_at: m.connected_at || new Date().toISOString(),
          };
        });

        const sysEvents: SystemEvent[] = eventsData.map((e: any) => {
          const m = modulesData.find((mod: any) => mod.id === e.module_id);
          return {
            t: e.created_at,
            type: e.event_type,
            severity: e.severity as "info" | "warning" | "critical",
            module: m?.label || "System",
            message: e.message,
          };
        });

        setData({
          generated_at: new Date().toISOString(),
          core: {
            name: "Nodeframe Core Live",
            firmware: "v2.0.1",
            uptime_hours: 24, // Ideally fetch this from db as well, hardcoded as placeholder
            slots_total: 8,
            slots_used: modules.length,
          },
          modules,
          events: sysEvents,
          marketplace,
        });
        setPollStatus("live");
      } catch (err) {
        console.error("Error processing real-time data:", err);
      }
    };

    const handleError = (error: FirestoreError) => {
      console.error(`Firestore connection error. Code: ${error.code}`, error);
      setPollStatus("error");
      setData(seed); // Fallback to seed ONLY on explicit error
    };

    const unsubPlugins = onSnapshot(collection(db, "plugins"), (snap) => {
      pluginsData = snap.docs.map(d => d.data());
      initialized.plugins = true;
      updateData();
    }, handleError);

    const unsubModules = onSnapshot(collection(db, "modules"), (snap) => {
      modulesData = snap.docs.map(d => d.data());
      initialized.modules = true;
      updateData();
    }, handleError);

    const unsubReadings = onSnapshot(query(collection(db, "readings"), orderBy("recorded_at", "desc"), limit(500)), (snap) => {
      readingsData = snap.docs.map(d => d.data());
      initialized.readings = true;
      updateData();
    }, handleError);

    const unsubEvents = onSnapshot(query(collection(db, "events"), orderBy("created_at", "desc"), limit(100)), (snap) => {
      eventsData = snap.docs.map(d => d.data());
      initialized.events = true;
      updateData();
    }, handleError);

    return () => {
      unsubPlugins();
      unsubModules();
      unsubReadings();
      unsubEvents();
    };
  }, []);

  return { data, pollStatus };
}
