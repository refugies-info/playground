import {
  fetchActionDetail,
  getRcoClientFromEnv,
} from "@playground/rco-offre-info";
import { logger } from "@playground/shared-types";
import { getSupabaseClient } from "../common/supabase";
import { saveRcoActionDetail } from "../sources/rco/arbitrate";

type StoredRcoMetadata = Parameters<typeof saveRcoActionDetail>[1];

// A new version inherits the arbitration only when the fiche has no editorial
// work (handle_new_ingestion_record), so a compliant record of this run is an
// approved, untouched fiche. /recherche omits its text: read it from /offre
// like arbitration does.
export async function refreshApprovedRcoDetailsStep(
  runId: string,
): Promise<{ refreshed: number; failed: number }> {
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
    const stored = record.metadata as StoredRcoMetadata;
    try {
      await saveRcoActionDetail(
        record.id,
        stored,
        await fetchActionDetail(client, stored),
      );
      refreshed++;
    } catch (detailError) {
      // The fiche keeps its /recherche content; the next update retries.
      failed++;
      logger.error(
        { runId, ingestionRecordId: record.id, error: detailError },
        "RCO detail refresh failed",
      );
    }
  }
  return { refreshed, failed };
}
