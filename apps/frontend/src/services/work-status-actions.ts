"use server";

import { logger, type WorkStatus } from "@playground/shared-types";
import { createSupabaseServerClient } from "@playground/supabase";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { getOrCreateEditorialRecord } from "./editorial-record";

/**
 * Change manuel de l'état de traitement d'une fiche.
 *
 * Écrit directement `editorial_records.work_status` (source du
 * `computed_work_status` exposé par la vue `workflows_enriched`).
 */
export async function updateWorkStatusAction(
  workflowId: string,
  workStatus: WorkStatus | null,
): Promise<{ success: boolean; error?: string }> {
  const [currentUser, cookieStore] = await Promise.all([
    getCurrentUser(),
    cookies(),
  ]);

  if (!["admin", "editor"].includes(currentUser.role || "")) {
    return { success: false, error: "Permissions insuffisantes" };
  }

  const supabase = createSupabaseServerClient(cookieStore);

  // work_status lives on editorial_records, which a fiche never edited lacks.
  const record = await getOrCreateEditorialRecord(supabase, workflowId);
  if (!record.success) return record;

  const { error } = await supabase
    .from("editorial_records")
    .update({ work_status: workStatus })
    .eq("id", record.editorialRecordId);

  if (error) {
    logger.error(error, "Error updating work_status");
    return { success: false, error: error.message };
  }

  revalidatePath("/documents/[id]", "page");
  revalidatePath("/documents", "page");

  return { success: true };
}
