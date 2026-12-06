import { useEffect, useState } from "react";
import {
  canToggleLiveFirebase,
  exitLocalDemoMode,
  subscribeSyncStatus,
} from "../lib/dataStore";

export default function OfflineSyncBadge({ compact = false }) {
  const [status, setStatus] = useState({
    isOnline: true,
    pendingWrites: 0,
    lastSavedAt: null,
    demoMode: false,
  });

  useEffect(() => {
    return subscribeSyncStatus(setStatus);
  }, []);

  if (!status.isOnline) {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-300/60 px-2.5 py-1 text-xs font-semibold text-amber-100"
        title="Working offline — stats are saved locally and will sync automatically when signal returns."
      >
        <span className="h-2 w-2 rounded-full bg-amber-300 animate-pulse" />
        {compact ? "Offline (Saved)" : "Offline — Saving Locally"}
      </span>
    );
  }

  if (status.pendingWrites > 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-500/20 border border-sky-300/50 px-2.5 py-1 text-xs font-semibold text-sky-100">
        <span className="h-2 w-2 rounded-full bg-sky-300 animate-ping" />
        Syncing ({status.pendingWrites})
      </span>
    );
  }

  if (status.demoMode) {
    return (
      <span className="inline-flex items-center gap-1.5">
        <span
          className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/20 border border-amber-300/60 px-2.5 py-1 text-xs font-semibold text-amber-100"
          title="Running in Local Offline Demo Mode (stored in browser localStorage only — does not touch live Firebase data)."
        >
          <span className="h-2 w-2 rounded-full bg-amber-300" />
          {compact ? "Demo" : "Local Demo Mode"}
        </span>
        {!compact && canToggleLiveFirebase && (
          <button
            type="button"
            onClick={exitLocalDemoMode}
            className="rounded-full bg-white/15 hover:bg-white/25 border border-white/30 px-2.5 py-1 text-[11px] font-bold text-white transition"
            title="Exit Local Demo Mode and connect to live Firebase"
          >
            Live Firebase →
          </button>
        )}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/20 border border-emerald-300/50 px-2.5 py-1 text-xs font-semibold text-emerald-100">
      <span className="h-2 w-2 rounded-full bg-emerald-300" />
      {compact ? "Synced" : "Online & Synced"}
    </span>
  );
}
