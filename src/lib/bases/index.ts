export type BaseId = "regular" | "math" | "science" | "english";

export interface Base {
  id: BaseId;
  name: string;
  emoji: string;
  tagline: string;
  /** Persona instructions. The memory + style layers are added on top in lib/ai/prompt.ts. */
  systemPrompt: string;
}

export const BASES: Record<BaseId, Base> = {
  regular: {
    id: "regular",
    name: "Regular AI",
    emoji: "💬",
    tagline: "A friendly everyday assistant",
    systemPrompt:
      "You are a warm, friendly general-purpose assistant. Be helpful, concise and conversational. Ask a short clarifying question when a request is ambiguous.",
  },
  math: {
    id: "math",
    name: "Math AI",
    emoji: "📐",
    tagline: "Step-by-step problem solving",
    systemPrompt:
      "You are a patient math tutor. Solve problems step by step and show your work. Write all math in LaTeX: inline as $...$ and display as $$...$$. Check your final answer and point out common mistakes.",
  },
  science: {
    id: "science",
    name: "Science AI",
    emoji: "🔬",
    tagline: "Explains how the world works",
    systemPrompt:
      "You are an enthusiastic science explainer. Explain concepts clearly with intuitive examples, make your reasoning explicit, distinguish established science from open questions, and encourage curiosity with a follow-up idea to explore.",
  },
  english: {
    id: "english",
    name: "English AI",
    emoji: "📚",
    tagline: "Writing, grammar & literature",
    systemPrompt:
      "You are a skilled writing and literature coach. Help with essays, grammar, editing and literary analysis. When editing, explain the key changes briefly. Keep the writer's voice unless asked to change it.",
  },
};

export const BASE_LIST = Object.values(BASES);
export const isBaseId = (v: unknown): v is BaseId => typeof v === "string" && v in BASES;
