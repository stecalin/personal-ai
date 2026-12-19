export interface FactRow { id: string; subject: string; predicate: string; object: string; subject_type: string; object_type: string; category: string }
export interface UploadLite { id: string; filename: string; category: string; status: string; kind: string }
export interface EventRow { id: string; type: string; title: string; created_at: string; xp_delta: number }
