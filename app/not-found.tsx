import Link from "next/link";
import { buttonClass } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-5 py-12">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted">The link may be old. Head back to today to carry on.</p>
      <Link href="/today" className={buttonClass("primary")}>
        Go to today
      </Link>
    </main>
  );
}
