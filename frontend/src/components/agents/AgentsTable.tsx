import { AgentStatusBadge } from './AgentStatusBadge';
import { formatRelativeTime } from '@/lib/utils';
import type { Agent } from '@/types';

export function AgentsTable({ agents }: { agents: Agent[] }) {
  if (agents.length === 0) {
    return <p className="rounded-lg border border-border bg-card p-8 text-center text-sm text-muted-foreground">No endpoints enrolled.</p>;
  }

  return (
    <div className="overflow-x-auto rounded-lg border border-border">
      <table className="w-full text-sm">
        <thead className="border-b border-border bg-muted/50">
          <tr>
            {['Hostname', 'Platform', 'Category', 'Status', 'Last seen'].map((heading) => (
              <th key={heading} scope="col" className="px-4 py-3 text-left text-muted-foreground">{heading}</th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {agents.map((agent) => (
            <tr key={agent.id}>
              <td className="px-4 py-3 font-medium">{agent.hostname}</td>
              <td className="px-4 py-3">{agent.os} / {agent.arch}</td>
              <td className="px-4 py-3">{agent.category}</td>
              <td className="px-4 py-3"><AgentStatusBadge status={agent.status} /></td>
              <td className="px-4 py-3">{formatRelativeTime(agent.last_seen)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
