'use client';

import { useState } from 'react';
import useSWR from 'swr';
import { ChevronDown, ChevronRight, Download, Filter, List, Monitor, RefreshCw, Rows3, X } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { formatDateTime, severityColor } from '@/lib/utils';
import type { Detection, DetectionHostGroup, DetectionScanGroup, Severity, ScanStage } from '@/types';

// ─── Detection Detail Modal ───────────────────────────────────────────────────

const SEV_LABEL_COLOR: Record<Severity, string> = {
  critical: 'text-red-300',
  high: 'text-orange-300',
  medium: 'text-yellow-300',
  low: 'text-blue-300',
};

function DetectionDetailModal({ detection, onClose }: { detection: Detection; onClose: () => void }) {
  const hasContext = detection.context && Object.keys(detection.context).length > 0;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60" />
      <div
        className="relative z-10 w-full max-w-2xl max-h-[80vh] bg-background border border-border rounded-lg shadow-2xl flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between px-5 py-4 border-b border-border gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={detection.severity as any}>{detection.severity}</Badge>
            <Badge variant="outline" className="text-xs uppercase">{detection.stage}</Badge>
            <span className="text-xs text-muted-foreground">{formatDateTime(detection.timestamp)}</span>
            <span className="text-xs text-muted-foreground">·</span>
            <span className="text-xs text-muted-foreground font-mono">
              {detection.agent_hostname ?? detection.agent_id.slice(0, 8)}
            </span>
          </div>
          <Button size="icon" variant="ghost" className="shrink-0" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Full message */}
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Message</p>
            <p className="text-sm text-foreground break-words">{detection.message}</p>
          </div>

          {/* IDs */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Scan ID</p>
              <p className="text-xs font-mono text-muted-foreground break-all">{detection.scan_id}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Agent ID</p>
              <p className="text-xs font-mono text-muted-foreground break-all">{detection.agent_id}</p>
            </div>
          </div>

          {/* Context */}
          {hasContext ? (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">Context</p>
              <pre className="bg-muted/40 border border-border rounded-md p-4 text-xs font-mono text-foreground overflow-x-auto whitespace-pre-wrap break-all">
                {JSON.stringify(detection.context, null, 2)}
              </pre>
            </div>
          ) : (
            <div>
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Context</p>
              <p className="text-xs text-muted-foreground italic">No additional context available.</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

const fetcher = (url: string) => api.get(url).then((r) => r.data);

const SEV_VARIANTS: Record<Severity, 'critical' | 'high' | 'medium' | 'low'> = {
  critical: 'critical', high: 'high', medium: 'medium', low: 'low',
};

type ViewMode = 'flat' | 'scan' | 'host';

export default function DetectionsPage() {
  const [severity, setSeverity] = useState<string>('all');
  const [stage, setStage] = useState<string>('all');
  const [selected, setSelected] = useState<Detection | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('scan');
  const [expandedScans, setExpandedScans] = useState<Set<string>>(new Set());
  const [expandedHosts, setExpandedHosts] = useState<Set<string>>(new Set());

  const params = new URLSearchParams();
  if (severity !== 'all') params.set('severity', severity);
  if (stage !== 'all') params.set('stage', stage);
  params.set('page_size', '200');

  const { data: detections, isLoading: loadingDetections, mutate: mutateDetections } = useSWR<Detection[]>(
    viewMode === 'flat' ? `/detections?${params.toString()}` : null,
    fetcher,
    { refreshInterval: 15_000 }
  );

  const { data: scanGroups, isLoading: loadingGroups, mutate: mutateGroups } = useSWR<DetectionScanGroup[]>(
    viewMode === 'scan' ? `/detections/by-scan?${params.toString()}&scan_limit=100&detections_per_scan=20` : null,
    fetcher,
    { refreshInterval: 15_000 }
  );

  const { data: hostGroups, isLoading: loadingHostGroups, mutate: mutateHostGroups } = useSWR<DetectionHostGroup[]>(
    viewMode === 'host' ? `/detections/by-host?${params.toString()}&host_limit=100&detections_per_host=20` : null,
    fetcher,
    { refreshInterval: 15_000 }
  );

  const isLoading = viewMode === 'flat' ? loadingDetections : viewMode === 'scan' ? loadingGroups : loadingHostGroups;
  const refresh = () => viewMode === 'flat' ? mutateDetections() : viewMode === 'scan' ? mutateGroups() : mutateHostGroups();
  const toggleScan = (scanId: string) => {
    setExpandedScans(prev => {
      const next = new Set(prev);
      next.has(scanId) ? next.delete(scanId) : next.add(scanId);
      return next;
    });
  };
  const toggleHost = (hostname: string) => {
    setExpandedHosts(prev => {
      const next = new Set(prev);
      next.has(hostname) ? next.delete(hostname) : next.add(hostname);
      return next;
    });
  };

  const exportCSV = () => {
    if (!detections?.length) return;
    const headers = ['timestamp', 'severity', 'stage', 'message', 'agent_hostname', 'scan_id'];
    const rows = detections.map((d) => [
      d.timestamp, d.severity, d.stage,
      `"${d.message.replace(/"/g, '""')}"`,
      d.agent_hostname ?? '',
      d.scan_id,
    ]);
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'phoenix-detections.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header title="Detections" />
      <main className="flex-1 overflow-y-auto p-6 space-y-4">

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-3">
          <Filter className="h-4 w-4 text-muted-foreground" />

          <Select value={severity} onValueChange={setSeverity}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Severity" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All severities</SelectItem>
              <SelectItem value="critical">Critical</SelectItem>
              <SelectItem value="high">High</SelectItem>
              <SelectItem value="medium">Medium</SelectItem>
              <SelectItem value="low">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={stage} onValueChange={setStage}>
            <SelectTrigger className="w-36">
              <SelectValue placeholder="Stage" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All stages</SelectItem>
              <SelectItem value="yara">YARA</SelectItem>
              <SelectItem value="hayabusa">Hayabusa</SelectItem>
            </SelectContent>
          </Select>

          <div className="flex rounded-md border border-border bg-muted/20 p-1">
            <Button
              variant={viewMode === 'scan' ? 'default' : 'ghost'}
              size="sm"
              className="h-7 gap-1.5"
              onClick={() => setViewMode('scan')}
            >
              <Rows3 className="h-3.5 w-3.5" />
              Group by Scan
            </Button>
            <Button
              variant={viewMode === 'host' ? 'default' : 'ghost'}
              size="sm"
              className="h-7 gap-1.5"
              onClick={() => setViewMode('host')}
            >
              <Monitor className="h-3.5 w-3.5" />
              Group by Hostname
            </Button>
            <Button
              variant={viewMode === 'flat' ? 'default' : 'ghost'}
              size="sm"
              className="h-7 gap-1.5"
              onClick={() => setViewMode('flat')}
            >
              <List className="h-3.5 w-3.5" />
              Flat List
            </Button>
          </div>

          <div className="ml-auto flex gap-2">
            <Button variant="outline" size="sm" onClick={refresh} disabled={isLoading}>
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
            <Button variant="outline" size="sm" onClick={exportCSV} disabled={!detections?.length}>
              <Download className="h-3.5 w-3.5" />
              Export CSV
            </Button>
          </div>
        </div>

        {viewMode === 'scan' ? (
          <div className="space-y-3">
            {isLoading ? (
              <Card><CardContent className="p-6 text-sm text-muted-foreground">Loading scan groups…</CardContent></Card>
            ) : !scanGroups?.length ? (
              <Card><CardContent className="p-6 text-sm text-muted-foreground">No scan groups match the current filters.</CardContent></Card>
            ) : scanGroups.map(group => {
              const expanded = expandedScans.has(group.scan_id);
              const worstSeverity: Severity = group.critical_count ? 'critical' : group.high_count ? 'high' : group.medium_count ? 'medium' : 'low';
              return (
                <Card key={group.scan_id} className="overflow-hidden">
                  <button
                    className="w-full px-4 py-3 text-left hover:bg-muted/20 transition-colors"
                    onClick={() => toggleScan(group.scan_id)}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                      <Badge variant={SEV_VARIANTS[worstSeverity]}>{group.total} hits</Badge>
                      <Badge variant="outline" className="text-xs">{group.status}</Badge>
                      <span className="text-sm font-medium">{group.agent_hostname ?? group.agent_id.slice(0, 8)}</span>
                      <span className="text-xs text-muted-foreground font-mono">scan {group.scan_id.slice(0, 8)}</span>
                      <span className="ml-auto text-xs text-muted-foreground">Started {formatDateTime(group.started_at)}</span>
                    </div>
                    <div className="mt-2 ml-7 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span className="text-red-300">Critical {group.critical_count}</span>
                      <span className="text-orange-300">High {group.high_count}</span>
                      <span className="text-yellow-300">Medium {group.medium_count}</span>
                      <span className="text-blue-300">Low {group.low_count}</span>
                      <span>YARA {group.yara_count}</span>
                      <span>Hayabusa {group.hayabusa_count}</span>
                      {group.last_detection_at && <span>Latest {formatDateTime(group.last_detection_at)}</span>}
                    </div>
                  </button>
                  {expanded && (
                    <div className="border-t border-border overflow-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/30">
                          <tr>
                            {['Timestamp', 'Severity', 'Stage', 'Message'].map(h => (
                              <th key={h} className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {group.detections.map(d => (
                            <tr key={d.id} className="hover:bg-muted/20 cursor-pointer" onClick={() => setSelected(d)}>
                              <td className="px-4 py-2 text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(d.timestamp)}</td>
                              <td className="px-4 py-2"><Badge variant={SEV_VARIANTS[d.severity]}>{d.severity}</Badge></td>
                              <td className="px-4 py-2"><Badge variant="outline" className="text-xs uppercase">{d.stage}</Badge></td>
                              <td className="px-4 py-2 text-xs text-muted-foreground max-w-xl truncate" title={d.message}>{d.message}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        ) : viewMode === 'host' ? (
          <div className="space-y-3">
            {isLoading ? (
              <Card><CardContent className="p-6 text-sm text-muted-foreground">Loading hostname groups…</CardContent></Card>
            ) : !hostGroups?.length ? (
              <Card><CardContent className="p-6 text-sm text-muted-foreground">No hostname groups match the current filters.</CardContent></Card>
            ) : hostGroups.map(group => {
              const expanded = expandedHosts.has(group.hostname);
              const worstSeverity: Severity = group.critical_count ? 'critical' : group.high_count ? 'high' : group.medium_count ? 'medium' : 'low';
              return (
                <Card key={group.hostname} className="overflow-hidden">
                  <button
                    className="w-full px-4 py-3 text-left hover:bg-muted/20 transition-colors"
                    onClick={() => toggleHost(group.hostname)}
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      {expanded ? <ChevronDown className="h-4 w-4 text-muted-foreground" /> : <ChevronRight className="h-4 w-4 text-muted-foreground" />}
                      <Badge variant={SEV_VARIANTS[worstSeverity]}>{group.total} hits</Badge>
                      <span className="text-sm font-medium">{group.hostname}</span>
                      <span className="text-xs text-muted-foreground">{group.agent_count} agent{group.agent_count === 1 ? '' : 's'}</span>
                      <span className="text-xs text-muted-foreground">{group.scan_count} scan{group.scan_count === 1 ? '' : 's'}</span>
                      {group.last_detection_at && <span className="ml-auto text-xs text-muted-foreground">Latest {formatDateTime(group.last_detection_at)}</span>}
                    </div>
                    <div className="mt-2 ml-7 flex flex-wrap gap-2 text-xs text-muted-foreground">
                      <span className="text-red-300">Critical {group.critical_count}</span>
                      <span className="text-orange-300">High {group.high_count}</span>
                      <span className="text-yellow-300">Medium {group.medium_count}</span>
                      <span className="text-blue-300">Low {group.low_count}</span>
                      <span>YARA {group.yara_count}</span>
                      <span>Hayabusa {group.hayabusa_count}</span>
                      {group.first_detection_at && <span>First {formatDateTime(group.first_detection_at)}</span>}
                    </div>
                  </button>
                  {expanded && (
                    <div className="border-t border-border overflow-auto">
                      <table className="w-full text-sm">
                        <thead className="bg-muted/30">
                          <tr>
                            {['Timestamp', 'Severity', 'Stage', 'Scan', 'Message'].map(h => (
                              <th key={h} className="px-4 py-2 text-left text-xs font-medium text-muted-foreground">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {group.detections.map(d => (
                            <tr key={d.id} className="hover:bg-muted/20 cursor-pointer" onClick={() => setSelected(d)}>
                              <td className="px-4 py-2 text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(d.timestamp)}</td>
                              <td className="px-4 py-2"><Badge variant={SEV_VARIANTS[d.severity]}>{d.severity}</Badge></td>
                              <td className="px-4 py-2"><Badge variant="outline" className="text-xs uppercase">{d.stage}</Badge></td>
                              <td className="px-4 py-2 text-xs text-muted-foreground font-mono">{d.scan_id.slice(0, 8)}</td>
                              <td className="px-4 py-2 text-xs text-muted-foreground max-w-xl truncate" title={d.message}>{d.message}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        ) : (
          <Card>
            <CardContent className="p-0">
              {isLoading ? (
                <p className="p-6 text-sm text-muted-foreground">Loading…</p>
              ) : !detections?.length ? (
                <p className="p-6 text-sm text-muted-foreground">No detections match the current filters.</p>
              ) : (
                <div className="overflow-auto">
                  <table className="w-full text-sm">
                    <thead className="border-b border-border bg-muted/30">
                      <tr>
                        {['Timestamp', 'Severity', 'Stage', 'Agent', 'Message'].map((h) => (
                          <th key={h} className="px-4 py-3 text-left text-xs font-medium text-muted-foreground">{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {detections.map((d) => (
                        <tr key={d.id} className="hover:bg-muted/20 transition-colors cursor-pointer" onClick={() => setSelected(d)}>
                          <td className="px-4 py-3 text-xs text-muted-foreground whitespace-nowrap">{formatDateTime(d.timestamp)}</td>
                          <td className="px-4 py-3"><Badge variant={SEV_VARIANTS[d.severity]}>{d.severity}</Badge></td>
                          <td className="px-4 py-3"><Badge variant="outline" className="text-xs uppercase">{d.stage}</Badge></td>
                          <td className="px-4 py-3 text-xs text-muted-foreground">{d.agent_hostname ?? d.agent_id.slice(0, 8)}</td>
                          <td className="px-4 py-3 text-xs max-w-xs truncate text-muted-foreground" title={d.message}>{d.message}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        <p className="text-xs text-muted-foreground">
          {viewMode === 'scan'
            ? `Showing ${scanGroups?.length ?? 0} scan groups. Expand a scan to inspect matching detections.`
            : viewMode === 'host'
              ? `Showing ${hostGroups?.length ?? 0} hostname groups. Expand a hostname to inspect matching detections.`
            : `Showing ${detections?.length ?? 0} detections (max 200). Use filters to narrow results.`}
        </p>
      </main>

      {selected && (
        <DetectionDetailModal detection={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

