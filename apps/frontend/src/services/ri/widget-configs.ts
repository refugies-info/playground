import type {
  CreatedWidgetConfigResponse,
  RiDispositifSummary,
  WidgetActivityLog,
  WidgetConfig,
  WidgetConfigFields,
  WidgetConfigFilters,
  WidgetConfigSummary,
  WidgetConfigUpdateInput,
} from "@playground/shared-types";
import { riWebhookRequest } from "./webhook-client";

const WIDGET_CONFIG_PATH = "/api/webhook/widget-config";
const DISPOSITIF_SEARCH_PATH = "/api/webhook/dispositif/search";

export const searchRiDispositifs = (text: string) =>
  riWebhookRequest<RiDispositifSummary[]>(DISPOSITIF_SEARCH_PATH, {
    query: { q: text },
  });

export const getRiDispositifsByIds = async (ids: string[]) =>
  ids.length === 0
    ? []
    : riWebhookRequest<RiDispositifSummary[]>(DISPOSITIF_SEARCH_PATH, {
        query: { ids: ids.join(",") },
      });

export const countRiFilterMatches = async (filters: WidgetConfigFilters) =>
  (
    await riWebhookRequest<{ count: number }>(
      `${WIDGET_CONFIG_PATH}/preview-count`,
      { method: "POST", body: { filters } },
    )
  ).count;

export const listRiWidgetConfigs = () =>
  riWebhookRequest<WidgetConfigSummary[]>(WIDGET_CONFIG_PATH);

export const getRiWidgetConfigById = (id: string) =>
  riWebhookRequest<WidgetConfig>(`${WIDGET_CONFIG_PATH}/${id}`);

/** Event totals keyed by event type, or "filterApply:<filter>" for the filter bar */
export type WidgetStats = Partial<Record<string, number>>;

export const getRiWidgetStats = (id: string) =>
  riWebhookRequest<WidgetStats>(`${WIDGET_CONFIG_PATH}/${id}/stats`);

export const getRiWidgetActivityLogs = (id: string) =>
  riWebhookRequest<WidgetActivityLog[]>(
    `${WIDGET_CONFIG_PATH}/${id}/activity-logs`,
  );

export const publishRiWidgetNote = (email: string, id: string, note: string) =>
  riWebhookRequest<{ id: string }>(`${WIDGET_CONFIG_PATH}/${id}/notes`, {
    method: "POST",
    body: { email, note },
  });

export const createRiWidgetConfig = (
  email: string,
  widgetConfig: WidgetConfigFields,
) =>
  riWebhookRequest<CreatedWidgetConfigResponse>(
    `${WIDGET_CONFIG_PATH}/create`,
    {
      method: "POST",
      body: { email, widgetConfig },
    },
  );

export const updateRiWidgetConfig = (
  email: string,
  id: string,
  changes: WidgetConfigUpdateInput,
) =>
  riWebhookRequest<{ id: string }>(`${WIDGET_CONFIG_PATH}/update`, {
    method: "PATCH",
    body: { email, widgetConfig: { _id: id, ...changes } },
  });

export const deleteRiWidgetConfig = (email: string, id: string) =>
  riWebhookRequest<{ id: string }>(`${WIDGET_CONFIG_PATH}/delete`, {
    method: "DELETE",
    body: { email, widgetConfig: { _id: id } },
  });
