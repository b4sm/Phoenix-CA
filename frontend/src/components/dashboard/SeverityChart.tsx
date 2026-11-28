'use client';

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import type { DashboardStats } from '@/types';
import { severityColor } from '@/lib/utils';

interface SeverityChartProps {
  stats: DashboardStats | undefined;
}

export function SeverityChart({ stats }: SeverityChartProps) {
  const data = stats
    ? [
        { name: 'Critical', value: stats.critical_count, sev: 'critical' as const },
        { name: 'High', value: stats.high_count, sev: 'high' as const },
        { name: 'Medium', value: stats.medium_count, sev: 'medium' as const },
        { name: 'Low', value: stats.low_count, sev: 'low' as const },
      ].filter((d) => d.value > 0)
    : [];

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm">Severity Breakdown</CardTitle>
      </CardHeader>
      <CardContent>
        {data.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-sm text-muted-foreground">
            No detections yet
          </div>
        ) : (
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie
                data={data}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={80}
                dataKey="value"
                paddingAngle={2}
              >
                {data.map((entry, i) => (
                  <Cell key={i} fill={severityColor(entry.sev)} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={{ background: 'hsl(222 47% 9%)', border: '1px solid hsl(222 30% 18%)', borderRadius: 6 }}
                labelStyle={{ color: '#e2e8f0' }}
              />
              <Legend
                formatter={(value) => <span className="text-xs text-muted-foreground">{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        )}
      </CardContent>
    </Card>
  );
}

