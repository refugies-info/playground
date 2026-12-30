import { logger } from "@playground/shared-types";
import type { SupabaseClient } from "@supabase/supabase-js";

/**
 * Ensures an editorial_record exists for the given workflow.
 * - If editorial_record_id exists, returns it
 * - If not, creates a new editorial_record
 * - Updates the workflow with the new editorial_record_id
 *
 * @param supabase - Supabase client
 * @param workflowId - The workflow ID
 * @returns The editorial_record_id or an error response
 */
export async function getOrCreateEditorialRecord(
  supabase: SupabaseClient,
  workflowId: string,
): Promise<
  | { success: true; editorialRecordId: string }
  | { success: false; error: string }
> {
  // 1. Fetch workflow to get current editorial_record_id and ingestion_record_id
  const { data: workflow, error: workflowError } = await supabase
    .from("workflows")
    .select("editorial_record_id, ingestion_record_id")
    .eq("id", workflowId)
    .single();

  if (workflowError || !workflow) {
    logger.error(workflowError, "Error fetching workflow");
    return { success: false, error: "Workflow non trouvé" };
  }

  // 2. If editorial_record already exists, return it
  if (workflow.editorial_record_id) {
    return { success: true, editorialRecordId: workflow.editorial_record_id };
  }

  // 3. Need to create editorial_record — check ingestion_record exists
  if (!workflow.ingestion_record_id) {
    return {
      success: false,
      error: "Aucun enregistrement d'ingestion trouvé",
    };
  }

  logger.info({ workflowId }, "Creating missing editorial_record");

  // 4. Create editorial_record
  const { data: newRecord, error: createError } = await supabase
    .from("editorial_records")
    .insert({
      ingestion_record_id: workflow.ingestion_record_id,
    })
    .select("id")
    .single();

  if (createError || !newRecord) {
    logger.error(createError, "Error creating editorial_record");
    return {
      success: false,
      error: "Erreur lors de la création de l'enregistrement éditorial",
    };
  }

  const editorialRecordId = newRecord.id;

  // 5. Update workflow with new editorial_record_id (with error handling)
  const { error: updateError } = await supabase
    .from("workflows")
    .update({ editorial_record_id: editorialRecordId })
    .eq("id", workflowId);

  if (updateError) {
    logger.error(
      { workflowId, editorialRecordId, error: updateError },
      "Failed to update workflow with new editorial_record_id — orphaned record created",
    );
    // Note: We still return the editorialRecordId because the record was created
    // The next request will find it via the workflow query (if the update eventually succeeds)
    // This is a recoverable state, but should be monitored
  }

  return { success: true, editorialRecordId };
}
