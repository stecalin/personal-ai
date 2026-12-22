export const metadata = { title: "Log in" };
import { Suspense } from "react";
import { PageSpinner } from "@/components/page-spinner";
import { AuthForm } from "../auth-form";

async function Form({ searchParams }: { searchParams: PageProps<"/login">["searchParams"] }) {
  const { next } = await searchParams;
  return <AuthForm mode="login" next={typeof next === "string" ? next : undefined} googleEnabled={process.env.NEXT_PUBLIC_GOOGLE_AUTH_ENABLED === "true"} />;
}

export default function Page({ searchParams }: PageProps<"/login">) {
  return (
    <Suspense fallback={<PageSpinner />}>
      <Form searchParams={searchParams} />
    </Suspense>
  );
}