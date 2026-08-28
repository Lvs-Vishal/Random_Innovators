"use client";

import { useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";
import type { Module } from "@/lib/data";

interface ThresholdSettingsModalProps {
  module: Module;
  onClose: () => void;
}

export function ThresholdSettingsModal({ module, onClose }: ThresholdSettingsModalProps) {
  const [enabled, setEnabled] = useState(module.thresholds?.enabled ?? true);
  const [warningMin, setWarningMin] = useState<string>(module.thresholds?.warning_min?.toString() ?? "");
  const [warningMax, setWarningMax] = useState<string>(module.thresholds?.warning_max?.toString() ?? "");
  const [criticalMin, setCriticalMin] = useState<string>(module.thresholds?.critical_min?.toString() ?? "");
  const [criticalMax, setCriticalMax] = useState<string>(module.thresholds?.critical_max?.toString() ?? "");
  const [saving, setSaving] = useState(false);

  async function handleSave() {
    if (!db) {
      alert("Firebase not connected.");
      return;
    }
    setSaving(true);
    try {
      const docId = `${module.id}_${module.metric_key}`;
      const payload: any = {
        module_id: module.id,
        metric_key: module.metric_key,
        enabled,
      };

      if (warningMin !== "") payload.warning_min = parseFloat(warningMin);
      if (warningMax !== "") payload.warning_max = parseFloat(warningMax);
      if (criticalMin !== "") payload.critical_min = parseFloat(criticalMin);
      if (criticalMax !== "") payload.critical_max = parseFloat(criticalMax);

      await setDoc(doc(db, "module_thresholds", docId), payload);
      onClose();
    } catch (err) {
      console.error(err);
      alert("Failed to save thresholds.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-xl border border-border-strong bg-surface p-6 shadow-xl">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-bold text-ink">Settings: {module.label}</h2>
          <button onClick={onClose} className="text-ink-muted hover:text-ink">
            ✕
          </button>
        </div>

        <div className="mb-6 space-y-4">
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="enabled"
              checked={enabled}
              onChange={(e) => setEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-border-strong text-ink focus:ring-1 focus:ring-ink"
            />
            <label htmlFor="enabled" className="text-sm font-medium text-ink">
              Enable Alerts
            </label>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold tracking-wider text-ink-muted uppercase">Warning Min</label>
              <input
                type="number"
                value={warningMin}
                onChange={(e) => setWarningMin(e.target.value)}
                className="w-full rounded border border-border-strong bg-surface-2 p-2 text-sm text-ink outline-none focus:border-ink"
                placeholder="e.g. 15"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold tracking-wider text-ink-muted uppercase">Warning Max</label>
              <input
                type="number"
                value={warningMax}
                onChange={(e) => setWarningMax(e.target.value)}
                className="w-full rounded border border-border-strong bg-surface-2 p-2 text-sm text-ink outline-none focus:border-ink"
                placeholder="e.g. 30"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold tracking-wider text-ink-muted uppercase">Critical Min</label>
              <input
                type="number"
                value={criticalMin}
                onChange={(e) => setCriticalMin(e.target.value)}
                className="w-full rounded border border-border-strong bg-surface-2 p-2 text-sm text-ink outline-none focus:border-ink"
                placeholder="e.g. 10"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-semibold tracking-wider text-ink-muted uppercase">Critical Max</label>
              <input
                type="number"
                value={criticalMax}
                onChange={(e) => setCriticalMax(e.target.value)}
                className="w-full rounded border border-border-strong bg-surface-2 p-2 text-sm text-ink outline-none focus:border-ink"
                placeholder="e.g. 35"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="rounded border border-border-strong bg-surface px-4 py-2 text-sm font-medium text-ink hover:bg-surface-2"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="rounded bg-ink px-4 py-2 text-sm font-medium text-surface hover:opacity-90 disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save"}
          </button>
        </div>
      </div>
    </div>
  );
}
