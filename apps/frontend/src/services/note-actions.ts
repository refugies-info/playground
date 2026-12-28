"use server";

import { logger, TYPE_NOTE } from "@playground/shared-types";
import { createSupabaseServerClient } from "@playground/supabase";
import { recordActivity } from "@playground/workflows";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import type { Profile } from "@/lib/profile";

/** The note is written with the service role: nothing else checks the access to the document. */
async function canPublishNote(
  role: Profile["role"],
  workflowId: string,
): Promise<boolean> {
  if (role === "admin" || role === "editor") return true;
  if (role !== "translator") return false;

  // RLS only returns the translations in the language of the translator
  const { data } = await createSupabaseServerClient(await cookies())
    .from("translation_records")
    .select("id")
    .eq("workflow_id", workflowId)
    .limit(1);
  return Boolean(data?.length);
}

/**
 * Publish a free-form note in a document's activity journal.
 * The note text is carried in the activity payload (`{ note }`).
 */
export async function publishNoteAction(
  workflowId: string,
  note: string,
): Promise<{ success: boolean; error?: string }> {
  const currentUser = await getCurrentUser();

  const trimmed = note.trim();
  if (!trimmed) {
    return { success: false, error: "La note est vide" };
  }

  if (!(await canPublishNote(currentUser.role, workflowId))) {
    logger.warn(
      { userId: currentUser.id, role: currentUser.role, workflowId },
      "Unauthorized attempt to publish a note",
    );
    return { success: false, error: "Accès refusé" };
  }

  const logId = await recordActivity({
    action: TYPE_NOTE,
    authorId: currentUser.id,
    workflowId,
    activity: { note: trimmed },
  });

  if (!logId) {
    return { success: false, error: "La note n'a pas été publiée" };
  }

  return { success: true };
}
