"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function DataSettings({ aiName }: { aiName: string }) {
  const router = useRouter();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState<"export" | "delete" | null>(null);

  async function exportData() {
    setBusy("export");
    try {
      const res = await fetch("/api/export");
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Export failed");
      const blob = await res.blob();
      const a = Object.assign(document.createElement("a"), {
        href: URL.createObjectURL(blob),
        download: res.headers.get("Content-Disposition")?.match(/filename="(.+)"/)?.[1] ?? "myai-export.zip",
      });
      a.click();
      URL.revokeObjectURL(a.href);
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(null);
    }
  }

  async function deleteAll() {
    setBusy("delete");
    const res = await fetch("/api/account", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ confirm: typed }) });
    if (!res.ok) { setBusy(null); return toast.error((await res.json().catch(() => ({}))).error ?? "Delete failed"); }
    toast.success("Everything was deleted.");
    router.replace("/");
    router.refresh();
  }

  return (
    <div className="space-y-10">
      <div className="space-y-2">
        <p className="text-sm text-muted-foreground">Download everything stored about you as JSON, plus the original files you uploaded.</p>
        <Button variant="outline" onClick={exportData} disabled={busy !== null}>{busy === "export" ? "Preparing zip…" : "Export my data"}</Button>
      </div>
      <div className="space-y-3 rounded-lg border border-destructive/30 p-4">
        <h3 className="text-sm font-medium text-destructive">Delete {aiName} and all data</h3>
        <p className="text-sm text-muted-foreground">
          Permanently deletes your AI, every upload and file, memories, facts, chats and your account. This can&apos;t be undone.
        </p>
        <label className="block space-y-1.5 text-sm">
          <span>Type <strong>{aiName}</strong> to confirm</span>
          <Input value={typed} onChange={(e) => setTyped(e.target.value)} className="max-w-xs" autoComplete="off" />
        </label>
        <Button variant="destructive" disabled={typed.trim() !== aiName || busy !== null} onClick={deleteAll}>
          {busy === "delete" ? "Deleting…" : "Delete everything"}
        </Button>
      </div>
    </div>
  );
}
