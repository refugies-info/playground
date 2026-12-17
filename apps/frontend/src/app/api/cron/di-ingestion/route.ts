import { logger } from "@playground/shared-types";
import { NextResponse } from "next/server";
import { startActiveSourceIngestion } from "@/lib/ingestion-source";
import { buildWorkflowDashboardUrl } from "@/lib/workflow-utils";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function isAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;

  if (!secret) {
    logger.error("CRON_SECRET is not set, cron cannot run.");
    return false;
  }

  const authHeader = request.headers.get("authorization");
  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.slice("Bearer ".length)
    : authHeader;

  return token === secret;
}

export async function GET(request: Request) {
  if (!isAuthorized(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const result = await startActiveSourceIngestion();
    if (!result.started) {
      return NextResponse.json(
        { message: "An ingestion is already running" },
        { status: 409 },
      );
    }
    return NextResponse.json({
      message: "Ingestion workflow started",
      workflowId: result.runId,
      dashboardUrl: buildWorkflowDashboardUrl(result.runId),
    });
  } catch (error) {
    logger.error(error, "Ingestion cron failed");
    return NextResponse.json(
      { error: "Failed to start ingestion workflow" },
      { status: 500 },
    );
  }
}
