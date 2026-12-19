import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 p-8 text-center">
      <div className="absolute right-4 top-4"><ThemeToggle /></div>
      <h1 className="bg-gradient-to-r from-violet-400 to-cyan-400 bg-clip-text text-5xl font-bold tracking-tight text-transparent">
        MyAI
      </h1>
      <p className="max-w-md text-muted-foreground">Build an AI that knows you. Scaffold is running — features arrive phase by phase.</p>
    </main>
  );
}
