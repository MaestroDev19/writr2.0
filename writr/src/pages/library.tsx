import { SearchIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export default function LibraryPage() {
  return (
    <section
      aria-label="Library"
      className=" flex w-full  flex-1 flex-col gap-4 px-4 py-6 sm:px-6 sm:py-10 lg:px-8"
    >
      <div className="flex items-center gap-3 mt-4">
        <div className="relative w-full max-w-sm lg:max-w-md shadow-sm">
          <label className="sr-only" htmlFor="library-search">
            Search archive
          </label>
          <SearchIcon
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            className="pl-9"
            id="library-search"
            placeholder="Search archive..."
            type="search"
          />
        </div>

        <div className="ml-auto flex items-center gap-2">
          <Button size="sm" className={"text-sm"}>
            Add to Library
          </Button>
          <Button variant="outline" size="sm">
            Create story document
          </Button>
        </div>
      </div>
    </section>
  );
}
