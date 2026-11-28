'use client';

import { useDashboardWs } from '@/hooks/useDashboardWs';

interface HeaderProps {
  title: string;
}

export function Header({ title }: HeaderProps) {
  const { connected } = useDashboardWs();

  return (
    <header className="flex h-14 items-center justify-between border-b border-border px-6">
      <h1 className="text-base font-semibold text-foreground">{title}</h1>
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <span
          className={`live-dot h-2 w-2 rounded-full ${connected ? 'bg-emerald-400' : 'bg-slate-600'}`}
        />
        {connected ? 'Live' : 'Connecting…'}
      </div>
    </header>
  );
}

