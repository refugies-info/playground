"use client";

import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import type { SavedFilters } from "@/lib/search-params";

/** Remembers the filters of the URL; the page restores them with `getSavedFiltersUrl`. */
export function useSavedFilters({ cookie, path, ignoredParams }: SavedFilters) {
  const searchParams = useSearchParams();

  useEffect(() => {
    const query = new URLSearchParams(searchParams);
    for (const param of ["page", ...ignoredParams]) query.delete(param);
    // biome-ignore lint/suspicious/noDocumentCookie: Cookie Store API is async and missing from older Safari
    document.cookie = `${cookie}=${encodeURIComponent(query.toString())}; path=${path}; max-age=31536000; samesite=lax`;
  }, [searchParams, cookie, path, ignoredParams]);
}
