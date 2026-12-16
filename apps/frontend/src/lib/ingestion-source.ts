import { getSupabaseAdmin } from "@playground/supabase";
import { findRunningIngestion } from "@playground/supabase/ingestion-runs";
import {
  diIngestionWorkflow,
  rcoIngestionWorkflow,
} from "@playground/workflows";
import { start } from "@workflow/core/runtime";

export type IngestionSource = "di" | "rco";

// Only one source feeds the catalogue. Set INGESTION_SOURCE=di to fall back if RCO fails.
export const getIngestionSource = (): IngestionSource =>
  process.env.INGESTION_SOURCE?.trim().toLowerCase() === "di" ? "di" : "rco";

// Shared by the manual "Importer" action and the nightly cron.
export async function startActiveSourceIngestion() {
  const running = await findRunningIngestion(getSupabaseAdmin());
  if (running) return { started: false as const, running };
  const run =
    getIngestionSource() === "di"
      ? await start(diIngestionWorkflow, [])
      : await start(rcoIngestionWorkflow, []);
  return { started: true as const, runId: run.runId };
}
