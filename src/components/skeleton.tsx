import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("animate-pulse rounded-md bg-muted", className)} />;
}

/** Generic page skeleton: title, a stats row, and content blocks. */
export function PageSkeleton() {
  return (
    <div className="space-y-10 pt-8" role="status" aria-label="Loading">
      <div className="flex items-center gap-4">
        <Skeleton className="size-14 rounded-full" />
        <div className="space-y-2"><Skeleton className="h-6 w-40" /><Skeleton className="h-4 w-56" /></div>
      </div>
      <div className="grid grid-cols-3 gap-6 sm:grid-cols-6">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} className="h-10" />)}</div>
      <Skeleton className="h-64 w-full rounded-lg" />
      <div className="grid gap-6 sm:grid-cols-2"><Skeleton className="h-32" /><Skeleton className="h-32" /></div>
    </div>
  );
}
