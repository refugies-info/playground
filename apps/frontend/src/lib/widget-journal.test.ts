import type { WidgetActivityLog } from "@playground/shared-types";
import { describe, expect, it } from "vitest";
import { filterWidgetActivity, formatWidgetActivity } from "./widget-journal";

describe("formatWidgetActivity", () => {
  it("writes the sentences of the spec", () => {
    expect(
      formatWidgetActivity(
        { action: "creation", payload: { title: "Cours" } },
        "Fatma",
      ),
    ).toBe("Le widget “Cours” a été créé par Fatma");
    expect(
      formatWidgetActivity({ action: "disabled", payload: {} }, "Julie"),
    ).toBe("Le widget a été désactivé par Julie.");
    expect(
      formatWidgetActivity({
        action: "inactive",
        payload: { previousTrafficAt: "2026-09-30T12:00:00.000Z" },
      }),
    ).toBe(
      "Aucun trafic n'a été détecté depuis le 30 septembre 2026. Le widget est désormais inactif.",
    );
  });

  it("leaves out an unknown author", () => {
    expect(formatWidgetActivity({ action: "disabled", payload: {} })).toBe(
      "Le widget a été désactivé.",
    );
  });
});

describe("filterWidgetActivity", () => {
  const log = (
    _id: string,
    action: WidgetActivityLog["action"],
    authorEmail?: string,
  ): WidgetActivityLog => ({
    _id,
    action,
    authorEmail,
    payload: {},
    createdAt: "2026-10-01T12:00:00.000Z",
  });
  const logs = [
    log("1", "note", "a@b.fr"),
    log("2", "note", "c@d.fr"),
    log("3", "disabled", "a@b.fr"),
    log("4", "inactive"),
  ];
  const ids = (type: string, profile: string) =>
    filterWidgetActivity(logs, { type, profile }).map(({ _id }) => _id);

  it("combines the filters", () => {
    expect(ids("", "")).toEqual(["1", "2", "3", "4"]);
    expect(ids("note", "")).toEqual(["1", "2"]);
    expect(ids("", "a@b.fr")).toEqual(["1", "3"]);
    expect(ids("note", "a@b.fr")).toEqual(["1"]);
  });
});
