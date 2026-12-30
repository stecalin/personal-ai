export const MAX_FILE_BYTES = 50 * 1024 * 1024; // matches the storage bucket limit
export const MAX_TEXT_CHARS = 3_000_000; // ~750K tokens of extracted text per upload
export const MAX_CHUNKS_PER_UPLOAD = 1500;
export const MAX_EMAILS_PER_MBOX = 5000;
export const MAX_FACT_CHUNKS_PER_UPLOAD = 48; // caps Claude cost per upload (~30K input tokens)
export const UPLOADS_PER_HOUR = 40;

export const ALLOWED_EXTENSIONS = ["txt", "md", "docx", "pdf", "eml", "mbox", "json", "csv", "xml", "zip"] as const;
export type AllowedExt = (typeof ALLOWED_EXTENSIONS)[number];
export const ACCEPT_ATTR = ALLOWED_EXTENSIONS.map((e) => `.${e}`).join(",");

export const CATEGORIES = ["family", "work", "school", "hobbies", "health", "goals", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const extOf = (name: string) => name.toLowerCase().split(".").pop() ?? "";
export const isAllowedExt = (e: string): e is AllowedExt => (ALLOWED_EXTENSIONS as readonly string[]).includes(e);
