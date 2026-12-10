"use client";

import { Button } from "@/components/ui/button";

/** Opens the browser's print window, where the page can also be saved as a PDF. */
export function PrintButton({ label = "Print or save PDF" }: { label?: string }) {
  return (
    <Button className="text-sm" onClick={() => window.print()}>
      {label}
    </Button>
  );
}
