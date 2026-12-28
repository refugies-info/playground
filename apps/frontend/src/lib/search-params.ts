/**
 * Helpers for coercing Next.js `searchParams` values.
 *
 * A single query param can arrive as `string`, `string[]` (repeated key) or
 * `undefined`. This normalizes those shapes at the page boundary.
 */

/**
 * Returns the param as a string, or `""` when absent.
 * Repeated keys (`?k=a&k=b`) collapse to the first value.
 */
export const getQueryParam = (value: string | string[] | undefined): string =>
  (Array.isArray(value) ? value[0] : value) ?? "";

export interface SavedFilters {
  cookie: string;
  /** Pages the cookie is sent to: they share the same filters. */
  path: string;
  /** Params that are not filters: never saved, kept when the filters are restored. */
  ignoredParams: readonly string[];
}

export const SAVED_FILTERS = {
  workflow: {
    cookie: "workflow-filters",
    path: "/workflow",
    ignoredParams: [],
  },
  widgetJournal: {
    cookie: "widget-journal-filters",
    path: "/widgets",
    ignoredParams: [],
  },
  documentJournal: {
    cookie: "document-journal-filters",
    path: "/",
    ignoredParams: ["from"],
  },
} as const satisfies Record<string, SavedFilters>;

/**
 * URL restoring the filters saved by `useSavedFilters`, or `null` when there is nothing to restore.
 *
 * `page` counts as a filter on purpose: removing the last filter leaves `?page=1`, which must not
 * bring back the cookie, not updated yet at that time.
 */
export const getSavedFiltersUrl = (
  pathname: string,
  searchParams: Record<string, string | string[] | undefined>,
  cookies: { get: (name: string) => { value: string } | undefined },
  { cookie, ignoredParams }: SavedFilters,
): string | null => {
  const savedQuery = cookies.get(cookie)?.value;
  const hasFilters = Object.keys(searchParams).some(
    (param) => !ignoredParams.includes(param),
  );
  if (!savedQuery || hasFilters) return null;

  const query = new URLSearchParams(savedQuery);
  for (const param of ignoredParams) {
    const value = getQueryParam(searchParams[param]);
    if (value) query.set(param, value);
  }
  return `${pathname}?${query}`;
};
