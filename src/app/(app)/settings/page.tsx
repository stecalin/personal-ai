export const metadata = { title: "Settings" };
import { requireAI } from "@/lib/auth";
import { isAccentId, isBackgroundId } from "@/lib/avatars";
import { AppearanceSettings } from "./appearance-settings";
import Link from "next/link";
import { BaseSettings } from "./base-settings";
import { DataSettings } from "./data-settings";

export default async function SettingsPage() {
  const { ai } = await requireAI();
  return (
    <div className="max-w-2xl space-y-14 pt-6">
      <h1 className="text-2xl font-medium tracking-tight">Settings</h1>
      <section className="space-y-4">
        <h2 className="text-sm font-medium">Name & look</h2>
        <AppearanceSettings level={ai.level}
          initialName={ai.name}
          initial={{ avatar: ai.avatar, color: isAccentId(ai.color) ? ai.color : "ink", bg: isBackgroundId(ai.theme_bg) ? ai.theme_bg : "cream" }}
        />
      </section>
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-medium">Starting base</h2>
          <p className="text-sm text-muted-foreground">Changes how {ai.name} approaches answers. Memories and style stay the same.</p>
        </div>
        <BaseSettings initial={ai.base} />
      </section>
      <section className="space-y-4">
        <div>
          <h2 className="text-sm font-medium">Your data</h2>
          <p className="text-sm text-muted-foreground">Read how it&apos;s handled on the <Link href="/privacy" className="underline underline-offset-4">privacy page</Link>.</p>
        </div>
        <DataSettings aiName={ai.name} />
      </section>
      <form action="/auth/signout" method="post">
        <button type="submit" className="text-sm text-muted-foreground underline underline-offset-4 hover:text-foreground">Sign out</button>
      </form>
    </div>
  );
}