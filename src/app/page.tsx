import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { getUser } from "@/lib/auth";

export default async function Home() {
  const user = process.env.NEXT_PUBLIC_SUPABASE_URL ? await getUser() : null;
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <h1 className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-5xl font-bold tracking-tight text-transparent">MyAI</h1>
      <p className="max-w-md text-muted-foreground">Build an AI that knows you.</p>
      <div className="flex gap-3">
        {user ? (
          <Button render={<Link href="/dashboard" />}>Go to dashboard</Button>
        ) : (
          <>
            <Button render={<Link href="/signup" />}>Get started</Button>
            <Button variant="outline" render={<Link href="/login" />}>Log in</Button>
          </>
        )}
      </div>
    </main>
  );
}
