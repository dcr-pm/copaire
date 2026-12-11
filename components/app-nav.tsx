import Link from "next/link";
import { MedalIcon, MoneyIcon, PeopleIcon, SunIcon, TrophyIcon } from "@/components/ui/icons";

const TABS = [
  { key: "today", href: "/today", label: "Today", Icon: SunIcon },
  { key: "scores", href: "/scores", label: "Scores", Icon: TrophyIcon },
  { key: "money", href: "/money", label: "Money", Icon: MoneyIcon },
  { key: "awards", href: "/awards", label: "Awards", Icon: MedalIcon },
  { key: "family", href: "/family", label: "Family", Icon: PeopleIcon },
] as const;

/** Screens without their own tab light up the tab they open from (NAV-2). */
const PARENT_TAB = { calendar: "today", log: "today", recap: "scores" } as const;

export type Tab = (typeof TABS)[number]["key"] | keyof typeof PARENT_TAB;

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
          const active = key === (current in PARENT_TAB ? PARENT_TAB[current as keyof typeof PARENT_TAB] : current);
          return (
            <li key={key} className="flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-0.5 text-xs font-bold ${
                  active ? "text-accent" : "text-muted"
                }`}
              >
                <span className={`flex h-8 w-12 items-center justify-center rounded-full ${active ? "bg-accent-soft" : ""}`}>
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
