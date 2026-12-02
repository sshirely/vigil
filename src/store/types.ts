import type { LinkRecord } from "../core/types";

export type ScanPhase = "idle" | "fetching_page" | "extracting" | "checking" | "done";

export interface KeeperState {
  message: string;
  retryAction?: () => void;
}

export interface ScanState {
  phase: ScanPhase;
  inputText: string;
  inputUrl: string | null;
  links: LinkRecord[];
  discardedCount: number;
  batchesTotal: number;
  batchesDone: number;
  relightProgress: { done: number; total: number } | null;
  keeper: KeeperState;
  listViewVisible: boolean;
  exportModalOpen: boolean;
}
