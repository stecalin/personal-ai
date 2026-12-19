"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/chat", label: "Chat" },
  { href: "/write", label: "Write like me" },
  { href: "/feed", label: "Feed" },
  { href: "/memory", label: "Memory" },
  { href: "/settings", label: "Settings" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="flex gap-1 overflow-x-auto">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href}
          className={cn("whitespace-nowrap rounded-md px-3 py-1.5 text-sm transition hover:bg-accent", path.startsWith(l.href) ? "bg-accent font-medium" : "text-muted-foreground")}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
