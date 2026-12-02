export type LinkStatus =
  | "Pending"
  | "Checking"
  | "Alive"
  | "Dead"
  | "Unknown"
  | "Reviving"
  | "Resurrected";

export type HttpErrorType =
  | "NXDOMAIN"
  | "TCP_REFUSED"
  | "TIMEOUT"
  | "SSRF_BLOCKED"
  | "REDIRECT_LIMIT";

export interface LinkRecord {
  id: string;
  url: string;
  originalUrl: string;
  status: LinkStatus;
  httpStatus?: number;
  archiveUrl?: string;
  archiveTimestamp?: string;
  error?: HttpErrorType;
  revivedAt?: number;
}

export interface ExtractionResult {
  links: LinkRecord[];
  discardedCount: number;
}

export interface SnapshotResult {
  url: string;
  archiveUrl: string | null;
  timestamp: string | null;
}

export interface CheckLinksRequest {
  urls: string[];
}

export interface CheckLinksResult {
  url: string;
  status: "Alive" | "Dead" | "Unknown";
  httpStatus?: number;
  error?: HttpErrorType;
}
