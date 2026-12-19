import Link from "next/link";
export default function AuthLayout({ children }: LayoutProps<"/">) {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-8 p-6">
      <Link href="/" className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-3xl font-bold text-transparent">MyAI</Link>
      {children}
    </main>
  );
}
