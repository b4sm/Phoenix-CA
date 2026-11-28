import { Badge } from '@/components/ui/badge';
import type { Scan } from '@/types';

const VARIANT: Record<Scan['status'], Parameters<typeof Badge>[0]['variant']> = {
  pending: 'secondary',
  running: 'default',
  completed: 'low',
  failed: 'destructive',
  aborted: 'medium',
};

const LABEL: Record<Scan['status'], string> = {
  pending: 'Pending',
  running: 'Running',
  completed: 'Completed',
  failed: 'Failed',
  aborted: 'Aborted',
};

export function ScanStatusBadge({ status }: { status: Scan['status'] }) {
  return <Badge variant={VARIANT[status] ?? 'secondary'}>{LABEL[status] ?? status}</Badge>;
}
