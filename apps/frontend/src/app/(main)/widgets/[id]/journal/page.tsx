import { canManageWidgets } from "@playground/shared-types";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { WidgetEditorLayout } from "@/components/widget-editor/WidgetEditorLayout";
import { WidgetJournal } from "@/components/widget-editor/WidgetJournal";
import { getCurrentUser } from "@/lib/auth";
import {
  getQueryParam,
  getSavedFiltersUrl,
  SAVED_FILTERS,
} from "@/lib/search-params";
import { buildEmbedUrl } from "@/lib/widget-embed";
import {
  canDeleteWidget,
  getDisplayedStatus,
  WIDGET_TYPE_LABELS,
} from "@/lib/widget-list";
import { getProfilesByRoles } from "@/services/profiles";
import {
  getWidgetActivityLogsAction,
  getWidgetConfigAction,
} from "@/services/widget-config-actions";
import { WidgetLoadError } from "../../widget-load-error";

// @figma https://www.figma.com/design/JYHSDjSDp1g1D5NxFGs5ox8r/Interfaces-Front?node-id=38225-37836

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function WidgetJournalPage(props: PageProps) {
  const currentUser = await getCurrentUser();
  if (!canManageWidgets(currentUser.role)) redirect("/");

  const { id } = await props.params;
  const searchParams = await props.searchParams;
  const savedFiltersUrl = getSavedFiltersUrl(
    `/widgets/${id}/journal`,
    searchParams,
    await cookies(),
    SAVED_FILTERS.widgetJournal,
  );
  if (savedFiltersUrl) redirect(savedFiltersUrl);

  const [widgetResult, logsResult, profiles] = await Promise.all([
    getWidgetConfigAction(id),
    getWidgetActivityLogsAction(id),
    getProfilesByRoles(),
  ]);
  if (!widgetResult.success) {
    return <WidgetLoadError message={widgetResult.error} />;
  }

  const widget = widgetResult.data;
  const widgetBaseUrl = process.env.WIDGET_BASE_URL;

  return (
    <WidgetEditorLayout
      widgetId={widget._id}
      displayedStatus={getDisplayedStatus(widget, new Date())}
      isDeletable={canDeleteWidget(widget)}
      title={widget.internalTitle}
      typeLabel={WIDGET_TYPE_LABELS[widget.type]}
      activeTab="journal"
      embedUrl={
        widgetBaseUrl
          ? buildEmbedUrl(widgetBaseUrl, widget.publicId)
          : undefined
      }
    >
      {logsResult.success ? (
        <WidgetJournal
          widgetId={widget._id}
          logs={logsResult.data}
          profiles={profiles}
          initialFilters={{
            type: getQueryParam(searchParams.type),
            profile: getQueryParam(searchParams.profile),
          }}
        />
      ) : (
        <p role="alert">{logsResult.error}</p>
      )}
    </WidgetEditorLayout>
  );
}
