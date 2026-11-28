import { ScanStatusBadge } from './ScanStatusBadge';
import { formatDateTime, formatRelativeTime } from '@/lib/utils';
import type { Scan } from '@/types';

function duration(scan: Scan): string {
  if (!scan.finished_at) return scan.status === 'running' ? 'in progress' : '—';
  const ms = new Date(scan.finished_at).getTime() - new Date(scan.started_at).getTime();
  if (ms < 0) return '—';
  const s = Math.round(ms / 1000);
  if (s < 60) return `${s}s`;
  const m = Math.floor(s / 60);
  return `${m}m ${s % 60}s`;
}

export function ScansTable({ scans }: { scans: Scan[] }) {
  if (scans.length === 0) {
    return (
      <div className="rounded-lg border border-border bg-card p-12 text-center text-sm text-muted-foreground">
        No scans match the current filters.
      </div>
    );
  }

  return (
    <>
      <div className="overflow-hidden rounded-lg border border-border">
        <table className="w-full text-sm">
          <thead className="border-b border-border bg-muted/50">
            <tr>
              {['Host', 'Status', 'Started', 'Duration', 'Detections'].map((h) => (
                <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {scans.map((scan) => (
              <tr key={scan.id} className="hover:bg-muted/20 transition-colors">
                <td className="px-4 py-3 font-medium">
                  {scan.agent_hostname ?? scan.agent_id.slice(0, 8)}
                  <div className="text-[11px] font-mono text-muted-foreground">{scan.id.slice(0, 8)}</div>
                </td>
                <td className="px-4 py-3">
                  <ScanStatusBadge status={scan.status} />
                </td>
                <td className="px-4 py-3 text-muted-foreground text-xs" title={formatDateTime(scan.started_at)}>
                  {formatRelativeTime(scan.started_at)}
                </td>
                <td className="px-4 py-3 text-muted-foreground text-xs">{duration(scan)}</td>
                <td className="px-4 py-3 text-xs">
                  <span className="text-foreground font-medium">{scan.total_detections ?? 0}</span>
                  {(scan.critical_count || scan.high_count) ? (
                    <span className="ml-2 text-muted-foreground">
                      {scan.critical_count ? <span className="text-red-400">{scan.critical_count} crit</span> : null}
                      {scan.critical_count && scan.high_count ? ' · ' : ''}
                      {scan.high_count ? <span className="text-orange-400">{scan.high_count} high</span> : null}
                    </span>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
