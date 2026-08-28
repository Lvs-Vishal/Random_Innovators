// Canonical Nodeframe seed data — single source of truth for the marketing
// site, the dashboard, and the AI-insights API route. Do not fork this data.
//
// This reflects the real hackathon build: 4 sensors are physically wired to
// the ESP32 (power budget caps it there); 4 more plugin manifests exist and
// are shown honestly as "not installed" — no fabricated community authors,
// no fabricated install counts anywhere in this file.
import raw from "./seed-data.json";
import { collection, getDocs, query, orderBy, limit } from "firebase/firestore";
import { db } from "./firebase";
import { computeStatus } from "@/components/dashboard/utils";
export type ThresholdKey = "warning_max" | "critical_max" | "warning_min" | "critical_min";
export type Status = "good" | "warning" | "critical";

export interface SeriesPoint {
  t: string;
  v: number;
}

export interface Module {
  id: string;
  slug: string;
  label: string;
  slot: string;
  sensor_chip: string;
  metric_key: string;
  unit: string;
  author: string;
  status: Status;
  latest: number;
  thresholds: Partial<Record<ThresholdKey, number>> & { enabled?: boolean };
  series: SeriesPoint[];
  connected_at: string;
}

export interface SystemEvent {
  t: string;
  type: string;
  severity: "info" | "warning" | "critical";
  module: string;
  message: string;
}

export interface MarketplacePlugin {
  slug: string;
  name: string;
  sensor_chip?: string;
  category: string;
  author: string;
  installed: boolean;
  description: string;
  target_slot?: string;
  metric_key?: string | null;
  unit?: string | null;
  thresholds?: Partial<Record<ThresholdKey, number>>;
}

export interface SeedData {
  generated_at: string;
  core: {
    name: string;
    firmware: string;
    uptime_hours: number;
    slots_total: number;
    slots_used: number;
  };
  modules: Module[];
  events: SystemEvent[];
  marketplace: MarketplacePlugin[];
}

export const seed = raw as unknown as SeedData;

export async function fetchLiveSeedData(): Promise<SeedData> {
  if (!db) {
    console.warn("Firebase credentials missing. Falling back to static seed data.");
    return seed;
  }
  
  try {
    const [pluginsSnap, modulesSnap, readingsSnap, eventsSnap, thresholdsSnap] = await Promise.all([
      getDocs(collection(db, "plugins")),
      getDocs(collection(db, "modules")),
      getDocs(query(collection(db, "readings"), orderBy("recorded_at", "desc"), limit(500))),
      getDocs(query(collection(db, "events"), orderBy("created_at", "desc"), limit(100))),
      getDocs(collection(db, "module_thresholds")).catch(() => ({ docs: [] })),
    ]);

    const plugins = pluginsSnap.docs.map(d => d.data());
    const modulesData = modulesSnap.docs.map(d => d.data());
    const readings = readingsSnap.docs.map(d => d.data());
    const events = eventsSnap.docs.map(d => d.data());
    const thresholdsData = thresholdsSnap.docs.map(d => ({ id: d.id, ...(d.data() as any) }));

    const marketplace: MarketplacePlugin[] = plugins.map((p: any) => ({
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
        warning_max: p.warning_max,
        critical_max: p.critical_max,
        warning_min: p.warning_min,
        critical_min: p.critical_min,
      },
    }));

    const modules: Module[] = modulesData.map((m: any) => {
      const p = plugins.find((pl: any) => pl.slug === m.plugin_slug);
      const seedMod = seed.modules.find((sm) => sm.slug === m.plugin_slug || sm.id === m.id);
      
      const targetMetricKey = p?.metric_key || seedMod?.metric_key || "";

      // The ESP32 sends different metric keys (e.g. humidity instead of temperature)
      // and doesn't send a timestamp. We accept all readings and assign a synthetic timestamp.
      const modReadings = readings
        .filter((r: any) => r.module_id === m.id)
        .slice(0, 30)
        .reverse();

      const nowTime = Date.now();
      modReadings.forEach((r: any, idx: number) => {
        if (!r.recorded_at) {
          // space out missing timestamps by 5 seconds so the chart renders properly
          r.recorded_at = new Date(nowTime - (modReadings.length - 1 - idx) * 5000).toISOString();
        } else if (r.recorded_at && typeof r.recorded_at.toDate === 'function') {
          // convert Firestore Timestamp to ISO string
          r.recorded_at = r.recorded_at.toDate().toISOString();
        }
      });

      const latestReading =
        modReadings.length > 0
          ? modReadings[modReadings.length - 1].value
          : seedMod?.latest ?? 0;
      
      const series: SeriesPoint[] =
        modReadings.length > 0
          ? modReadings.map((r: any) => ({
              t: r.recorded_at,
              v: r.value,
            }))
          : seedMod?.series ?? [];

      const actualMetricKey = (modReadings.length > 0 ? modReadings[modReadings.length - 1].metric_key : p?.metric_key) || seedMod?.metric_key || "";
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
        unit: (modReadings.length > 0 ? modReadings[modReadings.length - 1].unit : p?.unit) || seedMod?.unit || "",
        author: p?.author || seedMod?.author || "nodeframe-core",
        status,
        latest: latestReading,
        thresholds,
        series,
        connected_at: m.connected_at || new Date().toISOString(),
      };
    });

    const sysEvents: SystemEvent[] = events.map((e: any) => {
      const m = modulesData.find((mod: any) => mod.id === e.module_id);
      return {
        t: e.created_at,
        type: e.event_type,
        severity: e.severity as "info" | "warning" | "critical",
        module: m?.label || "System",
        message: e.message,
      };
    });

    return {
      generated_at: new Date().toISOString(),
      core: {
        name: seed.core.name,
        firmware: seed.core.firmware,
        uptime_hours: seed.core.uptime_hours,
        slots_total: seed.core.slots_total,
        slots_used: modules.length,
      },
      modules,
      events: sysEvents,
      marketplace,
    };
  } catch (err) {
    console.warn("Failed to fetch live Firebase data, falling back to static seed.", err);
    return seed;
  }
}

// Fixed categorical series order — one hue per INSTALLED module, in slot
// order. Keep identical everywhere a module gets a chart color.
export const SERIES_COLORS = [
  "var(--series-1)",
  "var(--series-2)",
  "var(--series-3)",
  "var(--series-4)",
  "var(--series-5)",
  "var(--series-6)",
  "var(--series-7)",
  "var(--series-8)",
] as const;

const MODULE_ORDER = ["sound-level", "ambient-light", "temperature", "proximity"] as const;

export function seriesColorFor(slug: string): string {
  const idx = MODULE_ORDER.indexOf(slug as (typeof MODULE_ORDER)[number]);
  return SERIES_COLORS[idx === -1 ? 0 : idx];
}

export function modulesInSlotOrder(data: SeedData = seed): Module[] {
  return [...data.modules].sort((a, b) => (a.slot < b.slot ? -1 : 1));
}

export function fmtNumber(n: number): string {
  if (Math.abs(n) >= 1000) return n.toLocaleString(undefined, { maximumFractionDigits: 0 });
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(n < 10 ? 2 : 1);
}

export function uptimeLabel(hours: number): string {
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  const rem = Math.round(hours % 24);
  return `${days}d ${rem}h`;
}

export interface DashboardStats {
  activeModules: number;
  totalSlots: number;
  openAlerts: number;
  warningCount: number;
  criticalCount: number;
  avgSamplesPerHour: number;
  uptime: string;
}

export function computeStats(data: SeedData = seed): DashboardStats {
  const modules = data.modules;
  const warningCount = modules.filter((m) => m.status === "warning").length;
  const criticalCount = modules.filter((m) => m.status === "critical").length;
  return {
    activeModules: modules.length,
    totalSlots: data.core.slots_total,
    openAlerts: warningCount + criticalCount,
    warningCount,
    criticalCount,
    avgSamplesPerHour: 30, // one sample every 2 minutes
    uptime: uptimeLabel(data.core.uptime_hours),
  };
}

// Marketing-site stats — plain facts about the running demo. No fabricated
// customer/testimonial/install-count data anywhere.
export function marketingStats(data: SeedData = seed) {
  const installed = data.marketplace.filter((p) => p.installed).length;
  const readyToInstall = data.marketplace.filter((p) => !p.installed).length;
  return {
    modulesLive: data.modules.length,
    slotsTotal: data.core.slots_total,
    pluginsInMarketplace: data.marketplace.length,
    pluginsInstalled: installed,
    readyToInstall,
  };
}

// Flagged modules right now — the input to the AI-insights feature and to
// any "needs attention" UI. A module is "flagged" if it's warning/critical.
export function flaggedModules(data: SeedData = seed): Module[] {
  return data.modules.filter((m) => m.status !== "good");
}
