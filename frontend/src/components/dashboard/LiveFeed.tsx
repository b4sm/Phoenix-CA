'use client';

import { useState } from 'react';
import { X } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { formatRelativeTime, formatDateTime } from '@/lib/utils';
import type { WsDetectionEvent, Severity } from '@/types';

interface LiveFeedProps {
  detections: WsDetectionEvent[];
}

const SEV_VARIANT: Record<Severity, 'critical' | 'high' | 'medium' | 'low'> = {
  critical: 'critical',
  high: 'high',
  medium: 'medium',
  low: 'low',
};

function LiveDetectionModal({ detection, onClose }: { detection: WsDetectionEvent; onClose: () => void }) {
  const hasContext = detection.context && Object.keys(detection.context).length > 0;
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={onClose}>
      <div className="absolute inset-0 bg-black/60" />
      <div
        className="relative z-10 w-full max-w-2xl max-h-[80vh] bg-background border border-border rounded-lg shadow-2xl flex flex-col"
        onClick={e => e.stopPropagation()}
      >
        <div className="flex items-start justify-between px-5 py-4 border-b border-border gap-4">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={SEV_VARIANT[detection.severity]}>{detection.severity}</Badge>
            <Badge variant="outline" className="text-xs uppercase">{detection.stage}</Badge>
            <span className="text-xs text-muted-foreground">{formatDateTime(detection.timestamp)}</span>
          </div>
          <Button size="icon" variant="ghost" className="shrink-0" onClick={onClose}>
            <X className="h-4 w-4" />
          </Button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1">Message</p>
            <p className="text-sm text-foreground break-words">{detection.message}</p>
          </div>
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

export function LiveFeed({ detections }: LiveFeedProps) {
  const [selected, setSelected] = useState<WsDetectionEvent | null>(null);

  return (
    <>
      <Card className="flex flex-col">
        <CardHeader className="pb-2">
          <div className="flex items-center gap-2">
            <CardTitle className="text-sm">Live Detection Feed</CardTitle>
            {detections.length > 0 && (
              <span className="live-dot h-2 w-2 rounded-full bg-emerald-400" />
            )}
          </div>
        </CardHeader>
        <CardContent className="flex-1 overflow-hidden p-0">
          <div className="h-80 overflow-y-auto">
            {detections.length === 0 ? (
              <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                Waiting for live events…
              </div>
            ) : (
              <div className="divide-y divide-border">
                {detections.map((d, i) => (
                  <div
                    key={i}
                    className="flex items-start gap-3 px-5 py-3 hover:bg-muted/30 cursor-pointer"
                    onClick={() => setSelected(d)}
                  >
                    <Badge variant={SEV_VARIANT[d.severity]} className="mt-0.5 shrink-0">
                      {d.severity}
                    </Badge>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs text-foreground">{d.message}</p>
                      <p className="mt-0.5 text-[11px] text-muted-foreground">
                        {d.stage.toUpperCase()} · {formatRelativeTime(d.timestamp)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      {selected && (
        <LiveDetectionModal detection={selected} onClose={() => setSelected(null)} />
      )}
    </>
  );
}

