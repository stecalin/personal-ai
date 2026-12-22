export const metadata = { title: "Create your AI" };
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
  return <OnboardingForm defaultName={`${first}AI`} />;
}