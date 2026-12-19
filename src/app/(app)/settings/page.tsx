import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { requireAI } from "@/lib/auth";
import { BaseSettings } from "./base-settings";

export default async function SettingsPage() {
  const { ai } = await requireAI();
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold">Settings</h1>
      <Card>
        <CardHeader>
          <CardTitle>Starting base</CardTitle>
          <CardDescription>Changes how {ai.name} approaches answers. Memories and style stay the same.</CardDescription>
        </CardHeader>
        <CardContent><BaseSettings initial={ai.base} /></CardContent>
      </Card>
    </div>
  );
}
