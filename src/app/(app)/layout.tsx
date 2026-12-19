import { AIAvatar } from "@/components/ai/ai-avatar";
import { ThemeToggle } from "@/components/theme-toggle";
import { Button } from "@/components/ui/button";
import { requireAI } from "@/lib/auth";
import { NavLinks } from "./nav-links";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { ai } = await requireAI();
  return (
    <div className="flex flex-1 flex-col">
      <header className="sticky top-0 z-10 border-b bg-background/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-2">
          <AIAvatar avatar={ai.avatar} color={ai.color} className="size-8 text-base" />
          <span className="hidden font-semibold sm:inline">{ai.name}</span>
          <div className="mx-2 min-w-0 flex-1"><NavLinks /></div>
          <ThemeToggle />
          <form action="/auth/signout" method="post">
            <Button variant="ghost" size="sm" type="submit">Sign out</Button>
          </form>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
    </div>
  );
}
