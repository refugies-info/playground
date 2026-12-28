import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "@/lib/auth";
import type { Profile } from "@/lib/profile";
import {
  getRiWidgetActivityLogs,
  getRiWidgetStats,
  listRiWidgetConfigs,
  publishRiWidgetNote,
} from "./ri/widget-configs";
import {
  getWidgetActivityLogsAction,
  getWidgetStatsAction,
  listWidgetConfigsAction,
  publishWidgetNoteAction,
} from "./widget-config-actions";

vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));
vi.mock("./ri/widget-configs", () => ({
  getRiWidgetActivityLogs: vi.fn(),
  getRiWidgetStats: vi.fn(),
  listRiWidgetConfigs: vi.fn(),
  publishRiWidgetNote: vi.fn(),
}));

const signInAs = (role: Profile["role"]) =>
  vi.mocked(getCurrentUser).mockResolvedValue({
    id: "user-id",
    email: "someone@refugies.info",
    role,
    createdAt: null,
  });

describe("widget config actions access", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(listRiWidgetConfigs).mockResolvedValue([]);
  });

  it.each(["admin", "business"] as const)(
    "lets the %s role in",
    async (role) => {
      signInAs(role);

      await expect(listWidgetConfigsAction()).resolves.toEqual({
        success: true,
        data: [],
      });
    },
  );

  it.each(["editor", "translator"] as const)(
    "refuses the %s role without calling Refugies.info",
    async (role) => {
      signInAs(role);

      await expect(listWidgetConfigsAction()).resolves.toEqual({
        success: false,
        error: "Accès refusé",
      });
      expect(listRiWidgetConfigs).not.toHaveBeenCalled();
    },
  );

  it.each(["editor", "translator"] as const)(
    "refuses the journal and the statistics to the %s role",
    async (role) => {
      signInAs(role);
      const refused = { success: false, error: "Accès refusé" };

      await expect(getWidgetActivityLogsAction("w1")).resolves.toEqual(refused);
      await expect(getWidgetStatsAction("w1")).resolves.toEqual(refused);
      await expect(publishWidgetNoteAction("w1", "Note")).resolves.toEqual(
        refused,
      );
      expect(getRiWidgetActivityLogs).not.toHaveBeenCalled();
      expect(getRiWidgetStats).not.toHaveBeenCalled();
      expect(publishRiWidgetNote).not.toHaveBeenCalled();
    },
  );

  it("signs a note with the email of the session", async () => {
    signInAs("admin");

    await publishWidgetNoteAction("w1", "Note");

    expect(publishRiWidgetNote).toHaveBeenCalledWith(
      "someone@refugies.info",
      "w1",
      "Note",
    );
  });
});
