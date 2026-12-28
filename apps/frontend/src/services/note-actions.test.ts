import { createSupabaseServerClient } from "@playground/supabase";
import { recordActivity } from "@playground/workflows";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { getCurrentUser } from "@/lib/auth";
import type { Profile } from "@/lib/profile";
import { publishNoteAction } from "./note-actions";

vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentUser: vi.fn() }));
vi.mock("@playground/supabase", () => ({
  createSupabaseServerClient: vi.fn(),
}));
vi.mock("@playground/workflows", () => ({ recordActivity: vi.fn() }));

const signInAs = (role: Profile["role"]) =>
  vi.mocked(getCurrentUser).mockResolvedValue({
    id: "user-id",
    email: "someone@refugies.info",
    role,
    createdAt: null,
  });

const mockVisibleTranslations = (translations: { id: string }[]) => {
  const query = {
    from: () => query,
    select: () => query,
    eq: () => query,
    limit: async () => ({ data: translations }),
  };
  vi.mocked(createSupabaseServerClient).mockReturnValue(query as never);
};

describe("publishNoteAction access", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    vi.mocked(recordActivity).mockResolvedValue("log-id");
    mockVisibleTranslations([]);
  });

  it.each(["admin", "editor"] as const)("lets the %s role in", async (role) => {
    signInAs(role);

    await expect(publishNoteAction("w1", " Note ")).resolves.toEqual({
      success: true,
    });
    expect(recordActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        authorId: "user-id",
        workflowId: "w1",
        activity: { note: "Note" },
      }),
    );
  });

  it("lets a translator in when they can see a translation of the document", async () => {
    signInAs("translator");
    mockVisibleTranslations([{ id: "t1" }]);

    await expect(publishNoteAction("w1", "Note")).resolves.toEqual({
      success: true,
    });
  });

  it.each(["translator", "business"] as const)(
    "refuses the %s role without access to the document",
    async (role) => {
      signInAs(role);

      await expect(publishNoteAction("w1", "Note")).resolves.toEqual({
        success: false,
        error: "Accès refusé",
      });
      expect(recordActivity).not.toHaveBeenCalled();
    },
  );
});
