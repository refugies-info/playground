import { describe, expect, it } from "vitest";
import { getSavedFiltersUrl, SAVED_FILTERS } from "./search-params";

const cookies = (value?: string) => ({
  get: () => (value === undefined ? undefined : { value }),
});

describe("getSavedFiltersUrl", () => {
  it("restores the saved filters when the URL has none", () => {
    expect(
      getSavedFiltersUrl(
        "/workflow",
        {},
        cookies("search=a%26b&sortBy=title"),
        SAVED_FILTERS.workflow,
      ),
    ).toBe("/workflow?search=a%26b&sortBy=title");
  });

  it("does nothing without saved filters", () => {
    for (const value of [undefined, ""]) {
      expect(
        getSavedFiltersUrl("/w", {}, cookies(value), SAVED_FILTERS.workflow),
      ).toBeNull();
    }
  });

  it("gives priority to the URL, even when the last filter was just removed", () => {
    for (const searchParams of [{ type: "note" }, { page: "1" }]) {
      expect(
        getSavedFiltersUrl(
          "/widgets/1/journal",
          searchParams,
          cookies("type=creation"),
          SAVED_FILTERS.widgetJournal,
        ),
      ).toBeNull();
    }
  });

  it("restores the filters of the fiches despite `from`, and keeps it", () => {
    expect(
      getSavedFiltersUrl(
        "/documents/1/activity-logs",
        { from: "page=2&search=x" },
        cookies("type=note"),
        SAVED_FILTERS.documentJournal,
      ),
    ).toBe("/documents/1/activity-logs?type=note&from=page%3D2%26search%3Dx");
  });
});
