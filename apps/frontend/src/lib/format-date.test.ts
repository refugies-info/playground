import { describe, expect, it } from "vitest";
import { formatDateFr, formatTimeFr } from "./format-date";

describe("format-date", () => {
  it("uses the Paris time zone, whatever the one of the machine", () => {
    expect(formatTimeFr("2026-10-15T22:30:00Z")).toBe("00h30");
    expect(formatDateFr("2026-10-15T22:30:00Z")).toBe("16/10/2026");
  });

  it("keeps the day of a date without time", () => {
    expect(formatDateFr("2026-10-15")).toBe("15/10/2026");
  });
});
