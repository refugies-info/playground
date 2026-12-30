"use server";

import { logger, validateField } from "@playground/shared-types";
import { createSupabaseServerClient, type Json } from "@playground/supabase";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { getCurrentUser } from "../lib/auth";
import { getOrCreateEditorialRecord } from "./editorial-record";
import { verifyWorkflowPermission } from "./permission-helper";

/**
 * Save a single metadata field to the editorial_records table.
 * Uses RPC for partial JSONB update.
 *
 * @param workflowId - The workflow ID (documentId)
 * @param key - The metadata field key
 * @param value - The metadata field value
 * @returns { success: boolean; error?: string }
 */
export async function saveMetadataFieldAction(
  workflowId: string,
  key: string,
  value: unknown,
): Promise<{ success: boolean; error?: string }> {
  // 1. Validate input
  if (!workflowId || !key) {
    return { success: false, error: "Paramètres manquants" };
  }

  // 2. Validate field value with Zod
  const validation = validateField(key, value);
  if (!validation.success) {
    return { success: false, error: validation.error };
  }
  // On enregistre la valeur telle que le schéma la rend, pas telle qu'elle est
  // arrivée : c'est ce qui applique le trim de l'email d'un point d'intérêt
  // (RI-1424) quel que soit l'appelant. Identique à l'entrée pour tout champ
  // sans transformation.
  const valueToSave = validation.data;

  // 3. Authenticate user
  const [currentUser, cookieStore] = await Promise.all([
    getCurrentUser(),
    cookies(),
  ]);
  const supabase = createSupabaseServerClient(cookieStore);

  // 4. Verify permission
  const hasPermission = await verifyWorkflowPermission(
    supabase,
    workflowId,
    currentUser.id,
    currentUser.role ?? undefined,
  );

  if (!hasPermission) {
    logger.warn(
      { userId: currentUser.id, workflowId },
      "Unauthorized attempt to modify metadata",
    );
    return {
      success: false,
      error: "Vous n'avez pas la permission de modifier ce document",
    };
  }

  // 5. Ensure editorial_record exists
  const recordResult = await getOrCreateEditorialRecord(supabase, workflowId);

  if (!recordResult.success) {
    return { success: false, error: recordResult.error };
  }

  const editorialRecordId = recordResult.editorialRecordId;

  // 6. Use RPC to update only the specific key
  // Distinguish between null (explicit clear) and undefined (delete key)
  const shouldDeleteKey = valueToSave === undefined;
  const jsonValue = valueToSave === undefined ? null : (valueToSave as Json);

  const { error: rpcError } = await supabase.rpc("update_metadata_field", {
    record_id: editorialRecordId,
    field_key: key,
    field_value: jsonValue,
    delete_key: shouldDeleteKey,
  });

  if (rpcError) {
    logger.error(rpcError, "Error saving metadata via RPC");
    return { success: false, error: "Erreur lors de la sauvegarde" };
  }

  // 6. Revalidate the metadata page
  revalidatePath(`/documents/${workflowId}/metadata`);

  logger.info({ workflowId, key }, "Metadata field saved successfully");

  return { success: true };
}
