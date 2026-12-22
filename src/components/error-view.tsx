"use client";
import Link from "next/link";
import { useEffect } from "react";
import { Button } from "@/components/ui/button";

export function ErrorView({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => { console.error(error); }, [error]);
  return (
    <div className="mx-auto flex max-w-md flex-1 flex-col items-start justify-center gap-4 px-6 py-24">
      <p className="text-sm text-muted-foreground">Something went wrong</p>
      <h1 className="text-2xl font-medium tracking-tight">That didn&apos;t work.</h1>
      <p className="text-sm text-muted-foreground">It&apos;s probably temporary. Your data is safe.{error.digest ? ` (ref ${error.digest})` : ""}</p>
      <div className="flex gap-2">
        <Button onClick={reset}>Try again</Button>
        <Button variant="ghost" nativeButton={false} render={<Link href="/dashboard" />}>Go home</Button>
      </div>
    </div>
  );
}
