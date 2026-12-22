import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-1 flex-col items-start justify-center gap-4 px-6 py-24">
      <p className="text-sm text-muted-foreground">404</p>
      <h1 className="text-2xl font-medium tracking-tight">Your AI doesn&apos;t remember this page.</h1>
      <Link href="/" className="text-sm underline underline-offset-4">Back home</Link>
    </main>
  );
}
