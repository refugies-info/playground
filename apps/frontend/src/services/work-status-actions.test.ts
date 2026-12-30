import { beforeEach, describe, expect, it, vi } from "vitest";

const { getCurrentUser, from } = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  from: vi.fn(),
}));

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: vi.fn() }));
vi.mock("@/lib/auth", () => ({ getCurrentUser }));
vi.mock("@playground/supabase", () => ({
  createSupabaseServerClient: () => ({ from }),
}));

import { updateWorkStatusAction } from "./work-status-actions";

const writes: unknown[] = [];

function mockDatabase(editorialRecordId: string | null) {
  from.mockImplementation((table: string) => ({
    select: () => ({
      eq: () => ({
        single: async () => ({
          data: {
            editorial_record_id: editorialRecordId,
            ingestion_record_id: "ingestion-1",
          },
          error: null,
        }),
      }),
    }),
    insert: (values: unknown) => {
      writes.push([table, "insert", values]);
      return {
        select: () => ({
          single: async () => ({ data: { id: "new-record" }, error: null }),
        }),
      };
    },
    update: (values: unknown) => ({
      eq: async (_column: string, id: string) => {
        writes.push([table, "update", values, id]);
        return { error: null };
      },
    }),
  }));
}

describe("updateWorkStatusAction", () => {
  beforeEach(() => {
    writes.length = 0;
    getCurrentUser.mockResolvedValue({ id: "user-1", role: "editor" });
  });

  it("creates and links the editorial record of a fiche never edited", async () => {
    mockDatabase(null);

    expect(await updateWorkStatusAction("workflow-1", "to_decide")).toEqual({
      success: true,
    });
    expect(writes).toEqual([
      ["editorial_records", "insert", { ingestion_record_id: "ingestion-1" }],
      [
        "workflows",
        "update",
        { editorial_record_id: "new-record" },
        "workflow-1",
      ],
      [
        "editorial_records",
        "update",
        { work_status: "to_decide" },
        "new-record",
      ],
    ]);
  });

  it("reuses the existing editorial record", async () => {
    mockDatabase("record-1");

    await updateWorkStatusAction("workflow-1", "to_decide");

    expect(writes).toEqual([
      ["editorial_records", "update", { work_status: "to_decide" }, "record-1"],
    ]);
  });

  it("writes nothing for a translator", async () => {
    getCurrentUser.mockResolvedValue({ id: "user-2", role: "translator" });
    mockDatabase("record-1");

    const result = await updateWorkStatusAction("workflow-1", "to_decide");

    expect(result.success).toBe(false);
    expect(writes).toEqual([]);
  });
});
