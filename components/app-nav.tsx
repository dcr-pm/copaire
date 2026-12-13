import Link from "next/link";
import { CalendarIcon, HomeIcon, ListIcon, PeopleIcon, SparkIcon, SunIcon } from "@/components/ui/icons";

const TABS = [
  { key: "today", href: "/today", label: "Today", Icon: SunIcon },
  { key: "calendar", href: "/calendar", label: "Calendar", Icon: CalendarIcon },
  { key: "log", href: "/log", label: "Log", Icon: ListIcon },
  { key: "recap", href: "/recap", label: "Recap", Icon: SparkIcon },
  { key: "circle", href: "/circle", label: "Circle", Icon: PeopleIcon },
  { key: "family", href: "/family", label: "Family", Icon: HomeIcon },
] as const;

export type Tab = (typeof TABS)[number]["key"];

/** Height of the bar, so fixed content above it can sit clear of it. */
export const NAV_SPACE = "pb-28";

/** The bar along the bottom of every signed-in screen. Hidden when printing. */
export function AppNav({ current }: { current: Tab }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden"
    >
      <ul className="mx-auto flex max-w-md">
        {TABS.map(({ key, href, label, Icon }) => {
          const active = key === current;
          return (
            <li key={key} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                <span className={`flex h-8 w-11 items-center justify-center rounded-full ${active ? "bg-accent-soft" : ""}`}>
                  <Icon />
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
