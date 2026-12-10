import type { InputHTMLAttributes, ReactNode } from "react";

/** A large tappable option backed by a real checkbox or radio, so forms work without JavaScript. */
export function Chip({
  children,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { children: ReactNode }) {
  return (
    <label className="cursor-pointer">
      <input {...props} className="peer sr-only" />
      <span className="flex min-h-12 items-center rounded-2xl border-2 border-border bg-surface px-4 font-semibold peer-checked:border-accent peer-checked:bg-accent-soft peer-checked:font-bold peer-focus-visible:outline-2 peer-focus-visible:outline-accent">
        {children}
      </span>
    </label>
  );
}
