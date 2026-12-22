import Link from "next/link";
import { AIAvatar } from "@/components/ai/ai-avatar";
import { ThemeScope } from "@/components/ai/theme-scope";
import { requireAI } from "@/lib/auth";
import { BottomTabs, MobileHeaderLinks, NavLinks } from "./nav-links";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { ai } = await requireAI();
  return (
    <ThemeScope bg={ai.theme_bg} accent={ai.color} className="min-h-screen">
      <header className="mx-auto flex w-full max-w-5xl items-center gap-4 px-5 py-5">
        <Link href="/dashboard" className="flex items-center gap-2.5">
          <AIAvatar avatar={ai.avatar} className="size-8 text-base" />
          <span className="text-sm font-medium">{ai.name}</span>
        </Link>
        <div className="min-w-0 flex-1"><NavLinks /><MobileHeaderLinks /></div>
        <form action="/auth/signout" method="post" className="hidden md:block">
          <button type="submit" className="text-sm text-muted-foreground transition hover:text-foreground">Sign out</button>
        </form>
      </header>
      <main className="mx-auto w-full max-w-5xl flex-1 px-5 pb-28 md:pb-16">{children}</main>
      <footer className="mx-auto hidden w-full max-w-5xl px-5 pb-8 text-xs text-muted-foreground md:block">
        <Link href="/privacy" className="hover:text-foreground">Privacy</Link>
      </footer>
      <BottomTabs />
    </ThemeScope>
  );
}
