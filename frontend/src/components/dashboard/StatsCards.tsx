'use client';

import { Monitor, AlertTriangle, Activity, Zap } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import type { DashboardStats } from '@/types';

interface StatsCardsProps {
  stats: DashboardStats | undefined;
  liveDetections?: number;
}

export function StatsCards({ stats, liveDetections = 0 }: StatsCardsProps) {
  const cards = [
    {
      label: 'Agents Online',
      value: stats ? `${stats.online_agents} / ${stats.total_agents}` : '—',
      sub: stats?.scanning_agents ? `${stats.scanning_agents} scanning` : 'all idle',
      icon: Monitor,
      color: 'text-emerald-400',
    },
    {
      label: 'Active Scans',
      value: stats?.active_scans ?? '—',
      sub: 'running now',
      icon: Activity,
      color: 'text-amber-400',
    },
    {
      label: 'Detections (24h)',
      value: stats?.detections_last_24h ?? '—',
      sub: `${stats?.critical_count ?? 0} critical`,
      icon: AlertTriangle,
      color: 'text-red-400',
    },
    {
      label: 'Live Events',
      value: liveDetections,
      sub: 'this session',
      icon: Zap,
      color: 'text-primary',
    },
  ];

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      {cards.map((card) => (
        <Card key={card.label}>
          <CardContent className="flex items-center gap-4 p-5">
            <div className={`rounded-lg bg-muted p-2.5 ${card.color}`}>
              <card.icon className="h-5 w-5" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground">{card.label}</p>
              <p className="text-2xl font-bold leading-tight">{card.value}</p>
              <p className="text-xs text-muted-foreground">{card.sub}</p>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}

