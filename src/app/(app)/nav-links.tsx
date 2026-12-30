"use client";
import { BookOpen, Home, MessageCircle, PenLine, Plus, Search, Settings, UserRound, Users } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const LINKS = [
  { href: "/dashboard", label: "Home", icon: Home, mobile: true },
  { href: "/profile", label: "Profile", icon: UserRound, mobile: true },
  { href: "/chat", label: "Chat", icon: MessageCircle, mobile: true },
  { href: "/write", label: "Write", icon: PenLine, mobile: true },
  { href: "/feed", label: "Feed", icon: Plus, mobile: true },
  { href: "/people", label: "People", icon: Users, mobile: false },
  { href: "/search", label: "Search", icon: Search, mobile: false },
  { href: "/memory", label: "Memory", icon: BookOpen, mobile: false },
  { href: "/settings", label: "Settings", icon: Settings, mobile: false },
];

/** Desktop: text links in the header. */
export function NavLinks() {
  const path = usePathname();
  return (
    <nav className="hidden justify-end gap-4 lg:gap-5 md:flex">
      {LINKS.map((l) => (
        <Link key={l.href} href={l.href}
          className={cn("whitespace-nowrap text-sm transition hover:text-foreground", path.startsWith(l.href) ? "text-foreground" : "text-muted-foreground")}>
          {l.label}
        </Link>
      ))}
    </nav>
  );
}

/** Mobile: Memory + Settings icons in the header. */
export function MobileHeaderLinks() {
  const path = usePathname();
  return (
    <nav className="flex justify-end gap-4 md:hidden">
      {LINKS.filter((l) => !l.mobile).map((l) => (
        <Link key={l.href} href={l.href} aria-label={l.label} className={cn(path.startsWith(l.href) ? "text-foreground" : "text-muted-foreground")}>
          <l.icon className="size-5" />
        </Link>
      ))}
    </nav>
  );
}

/** Mobile: bottom tab bar. */
export function BottomTabs() {
  const path = usePathname();
  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="mx-auto flex max-w-md justify-around">
        {LINKS.filter((l) => l.mobile).map((l) => {
          const active = path.startsWith(l.href);
          return (
            <Link key={l.href} href={l.href} className={cn("flex flex-col items-center gap-0.5 px-3 py-2 text-[10px]", active ? "text-foreground" : "text-muted-foreground")}>
              <l.icon className={cn("size-5", active && "stroke-[2.4]")} />
              {l.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
