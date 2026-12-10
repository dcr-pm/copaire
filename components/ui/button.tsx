import type { ButtonHTMLAttributes } from "react";

type Variant = "primary" | "secondary" | "quiet";

const styles: Record<Variant, string> = {
  primary: "bg-accent text-accent-foreground",
  secondary: "border-2 border-border bg-surface text-foreground",
  quiet: "text-accent underline-offset-4 hover:underline",
};

export function buttonClass(variant: Variant = "primary", extra = ""): string {
  const size = variant === "quiet" ? "min-h-11 px-2 font-bold" : "min-h-12 px-5 rounded-2xl font-extrabold";
  return `inline-flex items-center justify-center gap-2 text-base transition active:scale-[0.97] disabled:opacity-60 disabled:active:scale-100 ${size} ${styles[variant]} ${extra}`;
}

export function Button({
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant }) {
  return <button className={buttonClass(variant, className)} {...props} />;
}
