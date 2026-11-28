'use client';

import { useState, type FormEvent } from 'react';
import useSWR from 'swr';
import { Header } from '@/components/layout/Header';
import { AgentsTable } from '@/components/agents/AgentsTable';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import type { Agent } from '@/types';

interface Enrollment {
  agent_id: string;
  enrollment_token: string;
}

const fetchAgents = (url: string) => api.get<Agent[]>(url).then(({ data }) => data);

export default function AgentsPage() {
  const { data: agents, error, mutate } = useSWR('/agents', fetchAgents, { refreshInterval: 10_000 });
  const isAdmin = useAuth((state) => state.user?.role === 'admin');
  const [hostname, setHostname] = useState('');
  const [enrollment, setEnrollment] = useState<Enrollment>();
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');

  async function enroll(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setNotice('');
    try {
      const { data } = await api.post<Enrollment>('/agents', { hostname: hostname.trim() });
      setEnrollment(data);
      setHostname('');
      await mutate();
    } catch {
      setNotice('Enrollment could not be completed.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex flex-1 flex-col overflow-hidden">
      <Header title="Agents" />
      <main className="flex-1 space-y-4 overflow-y-auto p-6">
        {isAdmin && (
          <section className="space-y-3 rounded-lg border border-border bg-card p-4">
            <form className="flex flex-wrap items-end gap-3" onSubmit={enroll}>
              <div className="space-y-1">
                <Label htmlFor="host-label">Endpoint label</Label>
                <Input id="host-label" value={hostname} onChange={(event) => setHostname(event.target.value)} maxLength={255} required />
              </div>
              <Button type="submit" disabled={submitting || !hostname.trim()}>Enroll agent</Button>
            </form>
            {notice && <p role="alert" className="text-sm text-destructive">{notice}</p>}
            {enrollment && (
              <div className="space-y-2 text-sm">
                <p>Save this token in the endpoint’s protected local configuration. This view shows it once.</p>
                <div className="space-y-1">
                  <Label htmlFor="enrolled-id">Agent ID</Label>
                  <Input id="enrolled-id" readOnly value={enrollment.agent_id} className="font-mono" />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="enrolled-token">Enrollment token</Label>
                  <Input id="enrolled-token" autoComplete="off" readOnly value={enrollment.enrollment_token} className="font-mono" />
                </div>
                <Button variant="outline" onClick={() => setEnrollment(undefined)}>Dismiss token</Button>
              </div>
            )}
          </section>
        )}
        {error ? <p role="alert">Endpoint inventory could not be loaded.</p> :
          agents ? <AgentsTable agents={agents} /> : <p>Loading endpoints…</p>}
      </main>
    </div>
  );
}
