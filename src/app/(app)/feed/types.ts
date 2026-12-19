export interface Job { status: string; step: string; progress: number; error: string | null }
export interface UploadRow {
  id: string; kind: string; filename: string; size_bytes: number; category: string; source_type: string;
  use_for_knowledge: boolean; use_for_style: boolean; status: string; error: string | null;
  stats: { words?: number; chunks?: number; style_chunks?: number; facts?: number; facts_status?: string; truncated?: boolean };
  created_at: string; job?: Job | null;
}
