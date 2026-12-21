import { Search } from "lucide-react";
import type { ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** GET filter form for list pages: search box plus optional selects. Works without JavaScript. */
export function ListFilters({
  label,
  q,
  placeholder,
  children,
  submitLabel = "Filter",
}: {
  label: string;
  q?: string;
  placeholder: string;
  children?: ReactNode;
  submitLabel?: string;
}) {
  return (
    <form role="search" aria-label={label} className="flex flex-wrap items-end gap-2">
      <div className="relative min-w-56 flex-1">
        <label htmlFor="q" className="sr-only">
          Search
        </label>
        <Search
          aria-hidden="true"
          className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
        />
        <Input
          key={q}
          id="q"
          name="q"
          type="search"
          defaultValue={q}
          placeholder={placeholder}
          className="bg-white pl-9"
        />
      </div>
      {children}
      <Button type="submit" variant="outline">
        {submitLabel}
      </Button>
    </form>
  );
}
