'use client';

import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { RefreshCw } from 'lucide-react';
import { Header } from '@/components/layout/Header';
import { ScansTable } from '@/components/scans/ScansTable';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select';
import { api } from '@/lib/api';
import type { Agent, Scan } from '@/types';

const fetcher = (url: string) => api.get(url).then((r) => r.data);

const STATUSES = ['all', 'running', 'completed', 'failed', 'aborted'];


export default function ScansPage() {
  const [status, setStatus] = useState('all');
  const [agentId, setAgentId] = useState('all');

  const query = useMemo(() => {
    const params = new URLSearchParams();
    if (status !== 'all') params.set('status', status);
    if (agentId !== 'all') params.set('agent_id', agentId);
    const qs = params.toString();
    return `/scans${qs ? `?${qs}` : ''}`;
  }, [status, agentId]);

  const { data: scans, isLoading, mutate } = useSWR<Scan[]>(query, fetcher, {
    refreshInterval: 10_000,
  });
  const { data: agents } = useSWR<Agent[]>('/agents', fetcher, { refreshInterval: 30_000 });

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header title="Scans" />
      <main className="flex-1 overflow-y-auto p-6 space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-9 w-[150px] text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s} className="capitalize">
                      {s === 'all' ? 'All statuses' : s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground">Agent</Label>
              <Select value={agentId} onValueChange={setAgentId}>
                <SelectTrigger className="h-9 w-[200px] text-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All agents</SelectItem>
                  {(agents ?? []).map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.hostname}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => mutate()} disabled={isLoading}>
              <RefreshCw className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </div>
        </div>

        <p className="text-sm text-muted-foreground">
          {scans ? `${scans.length} scan${scans.length !== 1 ? 's' : ''}` : 'Loading…'}
        </p>

        <ScansTable scans={scans ?? []} />
      </main>
    </div>
  );
}
