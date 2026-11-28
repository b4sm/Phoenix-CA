import { cn } from '@/lib/utils';
import type { AgentStatus } from '@/types';

interface AgentStatusBadgeProps {
  status: AgentStatus;
}

const STATUS_CONFIG: Record<AgentStatus, { label: string; dot: string; text: string }> = {
  connected: { label: 'Connected', dot: 'bg-emerald-400', text: 'text-emerald-400' },
  idle: { label: 'Connected', dot: 'bg-emerald-400', text: 'text-emerald-400' },
  disconnected: { label: 'Offline', dot: 'bg-slate-500', text: 'text-slate-500' },
  scanning: { label: 'Scanning', dot: 'bg-amber-400 live-dot', text: 'text-amber-400' },
};

export function AgentStatusBadge({ status }: AgentStatusBadgeProps) {
  const cfg = STATUS_CONFIG[status];
  return (
    <span className={cn('flex items-center gap-1.5 text-xs font-medium', cfg.text)}>
      <span className={cn('h-2 w-2 rounded-full', cfg.dot)} />
      {cfg.label}
    </span>
  );
}

