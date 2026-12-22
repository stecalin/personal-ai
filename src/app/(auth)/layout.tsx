import Link from "next/link";
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-6">
      <Link href="/" className="text-sm text-muted-foreground">MyAI</Link>
      {children}
      <Link href="/privacy" className="text-xs text-muted-foreground hover:text-foreground">Privacy</Link>
    </main>
  );
}
