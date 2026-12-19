"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/dashboard", label: "Home" },
  { href: "/profile", label: "Profile" },
  { href: "/chat", label: "Chat" },
  { href: "/write", label: "Write" },
  { href: "/feed", label: "Feed" },
  { href: "/memory", label: "Memory" },
  { href: "/settings", label: "Settings" },
];

export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="flex justify-end gap-5 overflow-x-auto">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href}
          className={cn("whitespace-nowrap text-sm transition hover:text-foreground", path.startsWith(l.href) ? "text-foreground" : "text-muted-foreground")}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}
