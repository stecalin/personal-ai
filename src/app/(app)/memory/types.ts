export const PAGE = 30;

export interface FactItem { id: string; subject: string; predicate: string; object: string; category: string; source: string | null; created_at: string }
export interface ChunkItem { id: string; content: string; metadata: Record<string, unknown>; is_style_sample: boolean; for_knowledge: boolean; created_at: string }
export interface UploadItem { id: string; kind: string; filename: string; category: string; status: string; size_bytes: number; stats: Record<string, unknown>; created_at: string }
