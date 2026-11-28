// ─── Auth ────────────────────────────────────────────────────────────────────

export interface User {
  id: string;
  username: string;
  email: string;
  role: 'admin' | 'analyst' | 'viewer';
}

export interface AuthTokens {
  access_token: string;
  token_type: string;
}

// ─── Agent ───────────────────────────────────────────────────────────────────

export type AgentStatus = 'connected' | 'idle' | 'disconnected' | 'scanning';

export interface Agent {
  id: string;
  hostname: string;
  ip?: string | null;
  os: string;
  arch: string;
  category: string;
  status: AgentStatus;
  cpu_limit: number;
  last_seen: string | null;
  created_at: string;
  current_scan_id: string | null;
  version?: string | null;
}

// ─── Scan ────────────────────────────────────────────────────────────────────

export type ScanStage = 'yara' | 'hayabusa';
export type Severity = 'critical' | 'high' | 'medium' | 'low';

export interface Scan {
  id: string;
  agent_id: string;
  agent_hostname?: string | null;
  status: 'pending' | 'running' | 'completed' | 'failed' | 'aborted';
  started_at: string;
  finished_at: string | null;
  summary: string | null;
  total_detections?: number;
  critical_count?: number;
  high_count?: number;
}

// ─── Detections ───────────────────────────────────────────────────────────

export interface Detection {
  id: string;
  scan_id: string;
  agent_id: string;
  agent_hostname?: string;
  stage: ScanStage;
  severity: Severity;
  message: string;
  timestamp: string;
  context: Record<string, unknown> | null;
}

export interface DetectionScanGroup {
  scan_id: string;
  agent_id: string;
  agent_hostname?: string | null;
  status: Scan['status'];
  started_at: string;
  finished_at: string | null;
  first_detection_at: string | null;
  last_detection_at: string | null;
  total: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  yara_count: number;
  hayabusa_count: number;
  detections: Detection[];
}

export interface DetectionHostGroup {
  hostname: string;
  agent_ids: string[];
  agent_count: number;
  scan_ids: string[];
  scan_count: number;
  first_detection_at: string | null;
  last_detection_at: string | null;
  total: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  yara_count: number;
  hayabusa_count: number;
  detections: Detection[];
}

// ─── YARA Rule ───────────────────────────────────────────────────────────────

export interface YaraRule {
  id: string;
  name: string;
  description: string | null;
  file_path: string;
  file_size: number | null;
  uploaded_by: string | null;
  uploaded_at: string;
  tags: string | null;
}

// ─── Hayabusa Package ────────────────────────────────────────────────────────

export interface HayabusaPackage {
  id: string;
  name: string;
  version: string | null;
  file_path: string;
  file_size: number | null;
  uploaded_by: string | null;
  uploaded_at: string;
}

// ─── Dashboard Stats ─────────────────────────────────────────────────────────

export interface DashboardStats {
  total_agents: number;
  online_agents: number;
  scanning_agents: number;
  total_detections: number;
  detections_last_24h: number;
  critical_count: number;
  high_count: number;
  medium_count: number;
  low_count: number;
  active_scans: number;
  severity_breakdown?: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  detections_over_time?: Array<{
    date: string;
    count: number;
  }>;
  recent_activity?: Array<{
    type: string;
    message: string;
    timestamp: string;
    severity: string | null;
  }>;
}

// ─── WebSocket Messages ───────────────────────────────────────────────────────

export interface WsDetectionEvent {
  type: 'detection';
  agent_id: string;
  scan_id: string;
  stage: ScanStage;
  severity: Severity;
  message: string;
  timestamp: string;
  context: Record<string, unknown> | null;
}

export interface WsAgentStatusEvent {
  type: 'agent_status';
  agent_id: string;
  status: AgentStatus;
  hostname: string;
}

export type WsEvent = WsDetectionEvent | WsAgentStatusEvent;

// ─── Agent Builder ────────────────────────────────────────────────────────────

export interface BuildAgentRequest {
  platform: 'linux' | 'windows' | 'darwin';
  arch: 'x86_64' | 'aarch64';
  cpu_limit: number;
}

