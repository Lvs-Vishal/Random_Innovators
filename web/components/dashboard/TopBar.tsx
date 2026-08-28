import Link from "next/link";
import type { Status } from "@/lib/data";
import type { PollStatus } from "@/lib/hooks/useLiveData";
import { BackArrowIcon, BrandMarkIcon } from "./icons";
import { StatusPill } from "./StatusPill";
import { fmtClock, fmtDateLabel } from "./utils";

export function TopBar({
  coreName,
  firmware,
  virtualNow,
  overallStatus,
  pollStatus,
  dbStatus,
}: {
  coreName: string;
  firmware: string;
  virtualNow: Date;
  overallStatus: Status;
  pollStatus: PollStatus;
  dbStatus: "connected" | "offline";
}) {
  return (
    <div className="sticky top-0 z-50 border-b border-border bg-plane/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="mr-1 flex items-center gap-2 font-mono text-[11px] font-bold tracking-wider text-ink-muted transition-colors hover:text-teal uppercase"
          aria-label="Back to Nodeframe site"
        >
          <BackArrowIcon />
          <span>Nodeframe</span>
        </Link>

        <div className="h-5 w-px flex-none bg-border" aria-hidden="true" />

        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 flex-none items-center justify-center rounded border border-border-strong bg-surface text-teal">
            <BrandMarkIcon />
          </span>
          <span className="font-display text-[16px] font-extrabold tracking-tight text-ink">NODEFRAME</span>
        </div>

        <div className="h-5 w-px flex-none bg-border" aria-hidden="true" />

        <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px] text-ink-secondary">
          <span className="font-sans text-[13px] font-bold text-ink">{coreName}</span>
          <span className="inline-flex items-center gap-1 rounded border border-border bg-surface px-2 py-0.5 text-[10.5px] font-semibold text-ink-muted">
            FW <b className="font-bold text-ink">{firmware}</b>
          </span>
        </div>

        <div className="ml-auto flex flex-wrap items-center gap-3">
          <StatusPill status={overallStatus} label={overallStatus === "good" ? "NOMINAL" : overallStatus.toUpperCase()} />
          
          <div className="flex items-center gap-2.5 font-mono text-[12px] text-ink">
            {dbStatus === "connected" ? (
              <span
                title="Firebase Connected (Real-time)"
                className="inline-flex items-center gap-1.5 rounded border border-teal/40 bg-teal/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-teal uppercase"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-teal animate-pulse" />
                Firebase
              </span>
            ) : (
              <span
                title="Firebase Offline"
                className="inline-flex items-center gap-1.5 rounded border border-critical/40 bg-critical/10 px-2 py-0.5 text-[10px] font-bold tracking-wider text-critical uppercase"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-critical" />
                Offline
              </span>
            )}

            <div className="flex flex-col text-right">
              <span className="font-bold tabular-nums text-ink">{fmtClock(virtualNow)}</span>
              <span className="text-[10px] text-ink-muted">{fmtDateLabel(virtualNow)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
