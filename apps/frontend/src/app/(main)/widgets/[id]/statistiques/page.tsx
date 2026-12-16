import { canManageWidgets } from "@playground/shared-types";
import { redirect } from "next/navigation";
import { WidgetEditorLayout } from "@/components/widget-editor/WidgetEditorLayout";
import { getCurrentUser } from "@/lib/auth";
import { buildEmbedUrl } from "@/lib/widget-embed";
import {
  canDeleteWidget,
  getDisplayedStatus,
  WIDGET_TYPE_LABELS,
} from "@/lib/widget-list";
import type { WidgetStats } from "@/services/ri/widget-configs";
import {
  getWidgetConfigAction,
  getWidgetStatsAction,
} from "@/services/widget-config-actions";
import { WidgetLoadError } from "../../widget-load-error";

// @figma https://www.figma.com/design/JYHSDjSDp1g1D5NxFGs5ox8r/Interfaces-Front?node-id=39297-263533

interface StatsRow {
  label: string;
  keys: string[];
}

const TRAFFIC_ROWS: StatsRow[] = [{ label: "Nombre de vues", keys: ["view"] }];

const ACTION_ROWS: StatsRow[] = [
  { label: "Clics sur une fiche", keys: ["contentClick"] },
  { label: "Changement de page", keys: ["pageChange"] },
  { label: "Sélecteur de langues", keys: ["thumbnailLanguage"] },
  { label: "Barre de recherche", keys: ["search"] },
  {
    label: "Localisation",
    keys: ["filterApply:departments", "filterApply:cities"],
  },
  { label: "Thème", keys: ["filterApply:themes"] },
  { label: "Statut", keys: ["filterApply:statuses"] },
  { label: "Public spécifique", keys: ["filterApply:publics"] },
  { label: "Âge", keys: ["filterApply:ages"] },
  { label: "Niveau de français", keys: ["filterApply:frenchLevels"] },
  { label: "Traduit en", keys: ["filterApply:languages"] },
];

const CELL = "border border-(--border-default-grey) px-4 text-sm";

function StatsTable({
  title,
  valueHeader,
  rows,
  stats,
}: {
  title: string;
  valueHeader: string;
  rows: StatsRow[];
  stats: WidgetStats;
}) {
  return (
    <table className="w-fit border-collapse bg-white">
      <thead>
        <tr className="h-14 bg-(--background-alt-blue-france) text-left font-medium text-(--text-title-blue-france)">
          <th scope="col" className={`${CELL} w-[279px] font-medium`}>
            {title}
          </th>
          <th scope="col" className={`${CELL} w-[84px] font-medium`}>
            {valueHeader}
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ label, keys }) => (
          <tr key={label}>
            <th scope="row" className={`${CELL} py-4 text-left font-medium`}>
              {label}
            </th>
            <td className={`${CELL} py-3 align-top tabular-nums`}>
              {keys.reduce((total, key) => total + (stats[key] ?? 0), 0)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

interface PageProps {
  params: Promise<{ id: string }>;
}

export default async function WidgetStatsPage(props: PageProps) {
  const currentUser = await getCurrentUser();
  if (!canManageWidgets(currentUser.role)) redirect("/");

  const { id } = await props.params;
  const [widgetResult, statsResult] = await Promise.all([
    getWidgetConfigAction(id),
    getWidgetStatsAction(id),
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
      activeTab="stats"
      embedUrl={
        widgetBaseUrl
          ? buildEmbedUrl(widgetBaseUrl, widget.publicId)
          : undefined
      }
    >
      <h1 className="text-2xl font-bold">Statistiques du widget</h1>
      {statsResult.success ? (
        <>
          <StatsTable
            title="Données de trafic"
            valueHeader="Valeur"
            rows={TRAFFIC_ROWS}
            stats={statsResult.data}
          />
          <StatsTable
            title="Données d’actions"
            valueHeader="Clics"
            rows={ACTION_ROWS}
            stats={statsResult.data}
          />
        </>
      ) : (
        <p role="alert">{statsResult.error}</p>
      )}
    </WidgetEditorLayout>
  );
}
