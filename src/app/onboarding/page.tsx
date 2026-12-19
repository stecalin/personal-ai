import { redirect } from "next/navigation";
import { getAI, requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { OnboardingForm } from "./onboarding-form";

export default async function OnboardingPage() {
  const user = await requireUser();
  if (await getAI()) redirect("/dashboard");
  const supabase = await createClient();
  const { data: profile } = await supabase.from("profiles").select("first_name").maybeSingle();
  const first = profile?.first_name || (user.user_metadata?.first_name as string | undefined) || "My";
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 p-6 py-12">
      <h1 className="text-3xl font-bold">Let&apos;s build your AI</h1>
      <p className="mb-8 mt-2 text-muted-foreground">A few quick choices and it&apos;s born.</p>
      <OnboardingForm defaultName={`${first}AI`} />
    </main>
  );
}
