"use server";

import { logger } from "@playground/shared-types";
import { assertAdmin } from "@/lib/authz";
import { startActiveSourceIngestion } from "@/lib/ingestion-source";
import { buildWorkflowDashboardUrl } from "@/lib/workflow-utils";

export async function triggerIngestionAction() {
  try {
    await assertAdmin();
    const result = await startActiveSourceIngestion();
    if (!result.started) {
      throw new Error(
        `Un import ${result.running.source.toUpperCase()} est déjà en cours (${result.running.id})`,
      );
    }
    return {
      success: true,
      workflowId: result.runId,
      dashboardUrl: buildWorkflowDashboardUrl(result.runId),
    };
  } catch (error) {
    logger.error(error, "Failed to trigger ingestion workflow");
    return {
      success: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
