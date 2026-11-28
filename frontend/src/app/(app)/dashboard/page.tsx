'use client';

import useSWR from 'swr';
import { Activity, AlertTriangle, CheckCircle2, Clock3, Monitor, ShieldAlert } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Header } from '@/components/layout/Header';
import { StatsCards } from '@/components/dashboard/StatsCards';
import { SeverityChart } from '@/components/dashboard/SeverityChart';
import { LiveFeed } from '@/components/dashboard/LiveFeed';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useDashboardWs } from '@/hooks/useDashboardWs';
import { api } from '@/lib/api';
import { formatRelativeTime } from '@/lib/utils';
import type { DashboardStats, Severity } from '@/types';

const fetcher = (url: string) => api.get(url).then((r) => r.data);

const SEV_VARIANTS: Record<Severity, 'critical' | 'high' | 'medium' | 'low'> = {
  critical: 'critical', high: 'high', medium: 'medium', low: 'low',
};

function DetectionTrend({ stats }: { stats?: DashboardStats }) {
  const data = stats?.detections_over_time ?? [];
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Detection Trend — 30 Days</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div className="flex h-52 items-center justify-center text-sm text-muted-foreground">No trend data yet</div>
        ) : (
          <ResponsiveContainer width="100%" height={220}>
            <AreaChart data={data} margin={{ left: -24, right: 8, top: 8, bottom: 0 }}>
              <defs>
                <linearGradient id="detectionsTrend" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="hsl(158 64% 52%)" stopOpacity={0.35} />
                  <stop offset="95%" stopColor="hsl(158 64% 52%)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(222 30% 18%)" />
              <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#94a3b8' }} tickLine={false} axisLine={false} />
              <Tooltip contentStyle={{ background: 'hsl(222 47% 9%)', border: '1px solid hsl(222 30% 18%)', borderRadius: 6 }} />
              <Area type="monotone" dataKey="count" stroke="hsl(158 64% 52%)" fill="url(#detectionsTrend)" strokeWidth={2} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

function OperationsPanel({ stats }: { stats?: DashboardStats }) {
  const disconnected = Math.max((stats?.total_agents ?? 0) - (stats?.online_agents ?? 0), 0);
  const criticalOpen = (stats?.critical_count ?? 0) + (stats?.high_count ?? 0);
  const posture = criticalOpen > 0 ? 'Needs attention' : stats?.active_scans ? 'Scanning' : 'Stable';
  const postureIcon = criticalOpen > 0 ? ShieldAlert : stats?.active_scans ? Activity : CheckCircle2;
  const PostureIcon = postureIcon;
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Operations Overview</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg border border-border bg-muted/20 p-3">
          <PostureIcon className={`h-5 w-5 ${criticalOpen > 0 ? 'text-red-400' : stats?.active_scans ? 'text-amber-400' : 'text-emerald-400'}`} />
          <div>
            <p className="text-sm font-medium">{posture}</p>
            <p className="text-xs text-muted-foreground">{criticalOpen} critical/high findings currently recorded</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Connected</p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold"><Monitor className="h-4 w-4 text-emerald-400" />{stats?.online_agents ?? 0}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Scanning</p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold"><Activity className="h-4 w-4 text-amber-400" />{stats?.scanning_agents ?? 0}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">Disconnected</p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold"><Clock3 className="h-4 w-4 text-muted-foreground" />{disconnected}</p>
          </div>
          <div className="rounded-lg border border-border p-3">
            <p className="text-xs text-muted-foreground">24h Detections</p>
            <p className="mt-1 flex items-center gap-1.5 text-xl font-bold"><AlertTriangle className="h-4 w-4 text-red-400" />{stats?.detections_last_24h ?? 0}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function RecentActivity({ stats }: { stats?: DashboardStats }) {
  const rows = stats?.recent_activity ?? [];
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Recent Persisted Activity</CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        {rows.length === 0 ? (
          <div className="p-6 text-sm text-muted-foreground">No persisted activity yet</div>
        ) : (
          <div className="divide-y divide-border">
            {rows.map((row, index) => (
              <div key={`${row.timestamp}-${index}`} className="flex items-start gap-3 px-5 py-3">
                {row.severity ? <Badge variant={SEV_VARIANTS[row.severity as Severity] ?? 'outline'}>{row.severity}</Badge> : <Badge variant="outline">{row.type}</Badge>}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs text-foreground">{row.message}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">{formatRelativeTime(row.timestamp)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

export default function DashboardPage() {
  const { data: stats } = useSWR<DashboardStats>('/dashboard/stats', fetcher, {
    refreshInterval: 10_000,
  });

  const { recentDetections } = useDashboardWs();

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header title="Dashboard" />
      <main className="flex-1 overflow-y-auto p-6 space-y-6">
        <StatsCards stats={stats} liveDetections={recentDetections.length} />

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-1">
            <SeverityChart stats={stats} />
          </div>
          <div className="lg:col-span-2">
            <LiveFeed detections={recentDetections} />
          </div>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <DetectionTrend stats={stats} />
          </div>
          <OperationsPanel stats={stats} />
        </div>

        <RecentActivity stats={stats} />
      </main>
    </div>
  );
}

