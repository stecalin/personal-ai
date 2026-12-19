import { requireAI } from "@/lib/auth";
import { isAccentId, isBackgroundId } from "@/lib/avatars";
import { AppearanceSettings } from "./appearance-settings";
import { BaseSettings } from "./base-settings";

export default async function SettingsPage() {
  const { ai } = await requireAI();
  return (
    <div className="max-w-2xl space-y-14 pt-6">
      <h1 className="text-2xl font-medium tracking-tight">Settings</h1>
      <section className="space-y-4">
        <h2 className="text-sm font-medium">Name & look</h2>
        <AppearanceSettings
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
    </div>
  );
}
