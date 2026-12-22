import Link from "next/link";
import { Button } from "@/components/ui/button";
import { getUser } from "@/lib/auth";

export default async function Home() {
  const user = process.env.NEXT_PUBLIC_SUPABASE_URL ? await getUser() : null;
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 px-6 py-24">
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">MyAI</p>
        <h1 className="text-4xl font-medium tracking-tight">An AI that knows you.</h1>
        <p className="text-muted-foreground">Feed it your writing, messages and memories. It learns your life and your voice.</p>
      </div>
      <div className="flex gap-3">
        {user ? (
          <Button nativeButton={false} render={<Link href="/dashboard" />}>Open</Button>
        ) : (
          <>
            <Button nativeButton={false} render={<Link href="/signup" />}>Get started</Button>
            <Button variant="ghost" nativeButton={false} render={<Link href="/login" />}>Log in</Button>
          </>
        )}
      </div>
      <Link href="/privacy" className="text-xs text-muted-foreground hover:text-foreground">Privacy</Link>
    </main>
  );
}
