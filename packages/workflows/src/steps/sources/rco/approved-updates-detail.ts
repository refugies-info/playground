import {
  fetchActionDetail,
  getRcoClientFromEnv,
} from "@playground/rco-offre-info";
import { logger } from "@playground/shared-types";
import { getSupabaseClient } from "../../common/supabase";
import { type RcoIngestionMetadata, saveRcoActionDetail } from "./arbitrate";

// Compliant records of a run are updates that inherited an approval
// (handle_new_ingestion_record): they skip arbitration, so their text is
// fetched from /offre here.
export async function fetchRcoDetailForApprovedUpdatesStep(runId: string) {
  "use step";
  const supabase = getSupabaseClient();
  const { data: records, error } = await supabase
    .from("ingestion_records")
    .select("id, metadata, services!inner(ingestion_run_id)")
    .eq("services.ingestion_run_id", runId)
    .eq("compliance_status", "compliant");
  if (error)
    throw new Error(`Approved records lookup failed: ${error.message}`);

  const client = getRcoClientFromEnv();
  let refreshed = 0;
  let failed = 0;
  for (const record of records) {
    const stored = record.metadata as RcoIngestionMetadata;
    try {
      await saveRcoActionDetail(
        record.id,
        stored,
        await fetchActionDetail(client, stored),
      );
      refreshed++;
    } catch (detailError) {
      // Not fatal: the fiche keeps its /recherche content.
      failed++;
      logger.error(
        { runId, ingestionRecordId: record.id, error: detailError },
        "RCO detail refresh failed",
      );
    }
  }
  return { refreshed, failed };
}
