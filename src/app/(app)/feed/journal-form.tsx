"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { CATEGORIES, type Category } from "@/lib/ingest/limits";
import { selectCls } from "./feed-client";

export function JournalForm() {
  const [text, setText] = useState("");
  const [date, setDate] = useState("");
  const [category, setCategory] = useState<Category>("other");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const res = await fetch("/api/journal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text, date: date || null, category }),
    });
    setBusy(false);
    if (!res.ok) return toast.error((await res.json().catch(() => ({}))).error ?? "Couldn't save");
    setText("");
    setDate("");
    toast.success("Memory saved");
  }

  return (
    <Card className="h-fit">
      <CardHeader>
        <CardTitle>Memory journal</CardTitle>
        <CardDescription>Tell your AI things about your life, e.g. &quot;My dog&apos;s name is Max&quot;.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="space-y-3">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={5} maxLength={5000} placeholder="I grew up in Brooklyn and moved to Boston for college…" required />
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1.5">
              <Label htmlFor="jdate">Date (optional)</Label>
              <Input id="jdate" value={date} onChange={(e) => setDate(e.target.value)} placeholder="Summer 2019" maxLength={40} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="jcat">Category</Label>
              <select id="jcat" className={`${selectCls} h-9 w-full`} value={category} onChange={(e) => setCategory(e.target.value as Category)}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>
          <Button type="submit" className="w-full" disabled={busy || text.trim().length < 3}>{busy ? "Saving…" : "Save memory"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}
