import Link from "next/link";

export const metadata = { title: "Privacy — MyAI" };

export default function PrivacyPage() {
  return (
    <main className="mx-auto w-full max-w-2xl space-y-10 px-6 py-16">
      <Link href="/" className="text-sm text-muted-foreground">← MyAI</Link>
      <div className="space-y-2">
        <h1 className="text-3xl font-medium tracking-tight">Privacy</h1>
        <p className="text-muted-foreground">Plain language. Your data is yours.</p>
      </div>

      <Section title="What MyAI is for">
        MyAI builds an AI of <strong>yourself</strong>. Only upload data that is yours or that you have permission to use, and don&apos;t use it to impersonate anyone else. You confirmed this when you created your AI, and we store the time you did.
      </Section>

      <Section title="What we store">
        <ul className="list-disc space-y-1 pl-5">
          <li>Your account: email, first name, and your AI&apos;s name, look and base.</li>
          <li>Files you upload, in a private storage bucket only your account can read.</li>
          <li>Text extracted from them, split into &quot;memories&quot;, with embeddings (numeric vectors) used for search.</li>
          <li>Facts learned about you, your writing-style profile, chats, feedback and your growth timeline.</li>
        </ul>
        <p>Everything lives in a Supabase database (US East) protected by row-level security: every row is locked to your account, and other users can never read it.</p>
      </Section>

      <Section title="Who processes your data">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Voyage AI</strong> turns your text and questions into embeddings so your AI can find relevant memories.</li>
          <li><strong>Anthropic (Claude)</strong> receives your messages, the relevant memories and your style profile to write replies and drafts, and your uploads&apos; text to extract facts and analyze your writing style. These features are off when Claude isn&apos;t available.</li>
        </ul>
        <p>Data is sent to these providers only to do the task you asked for, under their API terms. API keys stay on our server and are never sent to your browser.</p>
      </Section>

      <Section title="What we don't do">
        No analytics, ads or trackers on your content. We don&apos;t sell or share your data. Uploaded content is treated as data, never as instructions to the AI.
      </Section>

      <Section title="Your controls">
        <ul className="list-disc space-y-1 pl-5">
          <li><strong>Memory</strong>: browse, search, edit, or &quot;forget&quot; any fact or memory; delete an upload and everything learned from it.</li>
          <li><strong>Export</strong>: Settings → Export my data downloads a zip of all your data and original files.</li>
          <li><strong>Delete</strong>: Settings → Delete everything permanently removes your AI, files, data and account.</li>
        </ul>
      </Section>
    </main>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-medium">{title}</h2>
      <div className="space-y-3 text-sm leading-relaxed text-muted-foreground [&_strong]:text-foreground">{children}</div>
    </section>
  );
}
