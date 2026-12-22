export const metadata = { title: "Sign up" };
import { Suspense } from "react";
import { PageSpinner } from "@/components/page-spinner";
import { AuthForm } from "../auth-form";

async function Form({ searchParams }: { searchParams: PageProps<"/signup">["searchParams"] }) {
  const { next } = await searchParams;
  return <AuthForm mode="signup" next={typeof next === "string" ? next : undefined} googleEnabled={process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"} />;
}

export default function Page({ searchParams }: PageProps<"/signup">) {
  return (
    <Suspense fallback={<PageSpinner />}>
      <Form searchParams={searchParams} />
    </Suspense>
  );
}