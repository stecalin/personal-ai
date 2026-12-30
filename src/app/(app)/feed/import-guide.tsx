"use client";
import { useState } from "react";
import { cn } from "@/lib/utils";

interface Connector { id: string; name: string; emoji: string; file: string; steps: string[]; tip?: string }

const CONNECTORS: Connector[] = [
  { id: "instagram", name: "Instagram", emoji: "📸", file: ".zip or message_1.json",
    steps: ["Instagram → Settings → Accounts Center → Your information and permissions → Download your information.", "Choose Messages, format JSON, then create the file.", "When it's ready, download the .zip and drop it here."],
    tip: "Put your Instagram display name in “Your name” so your own messages become style samples." },
  { id: "messenger", name: "Messenger", emoji: "💬", file: ".zip or message_1.json",
    steps: ["Facebook → Settings → Accounts Center → Download your information.", "Pick Messages, format JSON.", "Download the .zip and drop it here."] },
  { id: "whatsapp", name: "WhatsApp", emoji: "🟢", file: ".zip or .txt",
    steps: ["Open a chat → tap the name → Export chat → Without media.", "Save or email the file to yourself and drop it here."] },
  { id: "telegram", name: "Telegram", emoji: "✈️", file: "result.json",
    steps: ["Telegram Desktop → Settings → Advanced → Export Telegram data.", "Choose Personal chats, format Machine-readable JSON.", "Drop result.json (or the zipped folder) here."] },
  { id: "discord", name: "Discord", emoji: "🎮", file: ".zip",
    steps: ["Discord → User Settings → Data & Privacy → Request your data (include Messages).", "Discord emails a link in a few days. Download the package.", "Drop the .zip here. Every message in it is yours, so it's great for your writing style."] },
  { id: "imessage", name: "iMessage", emoji: "🍏", file: ".txt",
    steps: ["On a Mac, install the free open-source tool imessage-exporter.", "Run: imessage-exporter -f txt", "Drop the .txt files (or a zip of the folder) here."],
    tip: "Your own messages appear as “Me”, so they're picked up automatically." },
  { id: "sms", name: "Android SMS", emoji: "📱", file: ".xml",
    steps: ["Install the free app SMS Backup & Restore.", "Back up messages to a local file.", "Drop the sms-….xml file here."] },
  { id: "gmail", name: "Gmail", emoji: "✉️", file: ".mbox",
    steps: ["Go to takeout.google.com and select only Mail.", "Download the export and unzip it.", "Drop the .mbox file here (50 MB max; pick a label to keep it small)."] },
];

export function ImportGuide({ onPick }: { onPick: () => void }) {
  const [open, setOpen] = useState<string | null>(null);
  const c = CONNECTORS.find((x) => x.id === open);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-4 gap-2 sm:grid-cols-8">
        {CONNECTORS.map((x) => (
          <button key={x.id} type="button" onClick={() => setOpen(open === x.id ? null : x.id)} aria-expanded={open === x.id}
            className={cn("flex flex-col items-center gap-1 rounded-xl border px-1 py-2.5 text-[11px] transition",
              open === x.id ? "border-primary/50 bg-primary/8 text-foreground" : "text-muted-foreground hover:border-primary/30 hover:text-foreground")}>
            <span className="text-xl leading-none">{x.emoji}</span>
            {x.name}
          </button>
        ))}
      </div>
      {c && (
        <div className="rounded-xl border bg-muted/40 p-4 text-sm">
          <p className="font-medium">Import from {c.name} <span className="font-normal text-muted-foreground">· {c.file}</span></p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted-foreground">
            {c.steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          {c.tip && <p className="mt-2 text-xs text-muted-foreground">💡 {c.tip}</p>}
          <button type="button" onClick={onPick} className="mt-3 text-sm font-medium text-primary hover:underline">Choose file…</button>
          <p className="mt-2 text-xs text-muted-foreground">Everything is read on our server for your AI only. Photos and videos in exports are skipped.</p>
        </div>
      )}
    </div>
  );
}
