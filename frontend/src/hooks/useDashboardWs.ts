'use client';

import { useEffect, useState } from 'react';
import { getToken } from '@/lib/auth';
import type { WsDetectionEvent } from '@/types';

export function useDashboardWs() {
  const [connected, setConnected] = useState(false);
  const [recentDetections, setRecentDetections] = useState<WsDetectionEvent[]>([]);

  useEffect(() => {
    let socket: WebSocket | undefined;
    let retry: ReturnType<typeof setTimeout> | undefined;
    let disposed = false;

    function connect() {
      const token = getToken();
      if (disposed || !token) return;
      const url = new URL('/ws/dashboard', window.location.origin);
      url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(url);
      socket = ws;
      ws.onopen = () => ws.send(JSON.stringify({ type: 'authenticate', token }));
      ws.onmessage = (message) => {
        try {
          const event = JSON.parse(message.data);
          if (event.type === 'ready') setConnected(true);
          if (event.type === 'detection') setRecentDetections((previous) => [event, ...previous].slice(0, 200));
        } catch {
          // A malformed event is discarded.
        }
      };
      ws.onclose = (event) => {
        if (disposed) return;
        setConnected(false);
        if (event.code !== 1008) retry = setTimeout(connect, 5000);
      };
      ws.onerror = () => ws.close();
    }

    connect();
    return () => {
      disposed = true;
      if (retry) clearTimeout(retry);
      socket?.close();
    };
  }, []);

  return { connected, recentDetections };
}
