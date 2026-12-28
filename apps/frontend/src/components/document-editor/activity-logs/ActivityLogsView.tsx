"use client";

import {
  ACTIVITY_LOG_TYPES,
  formatCarbonImpact,
  LANGUAGES,
  SOURCE_SYSTEM_LABELS,
  TYPE_ASSIGNMENT,
  TYPE_COMPLIANCE_HUMAN,
  TYPE_COMPLIANCE_IA,
  TYPE_NOTE,
  TYPE_PUBLICATION_LANGUE,
  TYPE_SOURCE_MIGRATION,
  TYPE_TRANSLATION_ERROR,
  TYPE_UPDATE_COMPLIANCE,
} from "@playground/shared-types";
import { BoutonFiltre } from "@playground/ui/primitives";
import { usePathname } from "next/navigation";
import {
  ActivityTimeline,
  type ActivityTimelineEntry,
} from "@/components/activity-journal/ActivityTimeline";
import { NoteComposer } from "@/components/activity-journal/NoteComposer";
import { useSavedFilters } from "@/hooks/useSavedFilters";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { getTypeBadge } from "@/lib/activity-log-badge";
import type { Profile } from "@/lib/profile";
import { SAVED_FILTERS } from "@/lib/search-params";
import type { ActivityLogEntry } from "@/services/activity-logs";
import { publishNoteAction } from "@/services/note-actions";

interface ActivityLogsFilters extends Record<string, string> {
  type: string;
  profile: string;
  language: string;
}

interface ActivityLogsViewProps {
  workflowId: string;
  logs: ActivityLogEntry[];
  profiles: Profile[];
  initialFilters: ActivityLogsFilters;
}

const UNASSIGNED = "__unassigned__";

const TYPE_META = new Map(ACTIVITY_LOG_TYPES.map((t) => [t.value, t]));
const LANGUAGE_LABELS = new Map<string, string>(
  LANGUAGES.map((l) => [l.code, l.label]),
);

// Compliance verdict → human label, fills the "%s" in the jugement templates.
const COMPLIANCE_LABELS: Record<string, string> = {
  compliant: "conforme",
  non_compliant: "non conforme",
  error: "en erreur",
};

function formatActivityText(entry: ActivityLogEntry): string {
  const meta = TYPE_META.get(entry.action);
  if (!meta) return entry.action;

  const author = entry.authorName ?? "PapaIA";
  const langLabel = entry.language
    ? (LANGUAGE_LABELS.get(entry.language) ?? entry.language)
    : "";
  const verdict = entry.complianceStatus
    ? (COMPLIANCE_LABELS[entry.complianceStatus] ?? entry.complianceStatus)
    : "";

  let values: string[];
  switch (entry.action) {
    case TYPE_ASSIGNMENT:
      values = [author, entry.targetName ?? "personne"];
      break;
    case TYPE_COMPLIANCE_IA:
      // "PapaIA a jugé cette fiche %s"
      values = [verdict];
      break;
    case TYPE_COMPLIANCE_HUMAN:
    case TYPE_UPDATE_COMPLIANCE:
      // "%s a … jugé cette fiche %s"
      values = [author, verdict];
      break;
    case TYPE_PUBLICATION_LANGUE:
      // "%s a publié la fiche en %s"
      values = [author, langLabel];
      break;
    case TYPE_SOURCE_MIGRATION:
      // "Ce dispositif a été migré de l'API %s vers l'API %s"
      values = entry.sourceMigration
        ? [
            SOURCE_SYSTEM_LABELS[entry.sourceMigration.from],
            SOURCE_SYSTEM_LABELS[entry.sourceMigration.to],
          ]
        : [];
      break;
    case TYPE_TRANSLATION_ERROR:
      // "La traduction en %s n'a pas fonctionné"
      values = [langLabel];
      break;
    default:
      values = [author];
  }

  let i = 0;
  return meta.display.replace(/%s/g, () => values[i++] ?? "");
}

function formatAiConsumption(entry: ActivityLogEntry): string | null {
  const report = entry.lettaReport;
  if (!report) return null;

  const model = report.model?.trim();
  const details = [
    report.tokenCost != null &&
      `${report.tokenCost.toLocaleString("fr-FR")} tokens`,
    report.carbonImpact && formatCarbonImpact(report.carbonImpact),
  ]
    .filter(Boolean)
    .join(", ");

  if (!model) return details || null;
  return details ? `${model} (${details})` : model;
}

function toTimelineEntry(entry: ActivityLogEntry): ActivityTimelineEntry {
  const aiConsumption = formatAiConsumption(entry);
  return {
    id: entry.id,
    createdAt: entry.createdAt,
    badge: {
      ...getTypeBadge(entry.action),
      title: TYPE_META.get(entry.action)?.label ?? entry.action,
    },
    avatar: { displayName: entry.authorName, url: entry.authorAvatar },
    isHighlighted: entry.action === TYPE_NOTE,
    content: (
      <>
        <p className="fr-text--md text-(--text-default-grey)">
          {entry.action === TYPE_NOTE ? (
            <>
              <strong>{entry.authorName ?? "PapaIA"} : </strong>
              {entry.note}
            </>
          ) : (
            formatActivityText(entry)
          )}
        </p>
        {aiConsumption ? (
          <span className="inline-flex w-fit items-center justify-center rounded-full bg-[#EEEEEE] px-3 py-0.5 text-xs font-normal leading-5 text-[#929292]">
            {aiConsumption}
          </span>
        ) : null}
      </>
    ),
  };
}

export function ActivityLogsView({
  workflowId,
  logs,
  profiles,
  initialFilters,
}: ActivityLogsViewProps) {
  const pathname = usePathname();

  // Shared filter hook: keeps state in sync with the URL search params.
  const { filters, updateFilter } = useUrlFilters<ActivityLogsFilters>({
    basePath: pathname,
    initialFilters,
  });
  useSavedFilters(SAVED_FILTERS.documentJournal);

  const typeOptions = ACTIVITY_LOG_TYPES.map(({ value, label }) => ({
    value,
    label,
  }));

  const profileOptions = [
    { label: "PapaIA", value: UNASSIGNED },
    ...profiles.map((p) => ({
      label: p.displayName ?? p.email,
      value: p.email,
    })),
  ];

  const languageOptions = LANGUAGES.map((l) => ({
    label: l.label,
    value: l.code,
  }));

  const hasActiveFilters = Boolean(
    filters.type || filters.profile || filters.language,
  );

  const entries = logs
    .filter((log) => {
      if (filters.type && log.action !== filters.type) return false;
      if (filters.profile) {
        if (filters.profile === UNASSIGNED) {
          if (log.authorEmail) return false;
        } else if (log.authorEmail !== filters.profile) {
          return false;
        }
      }
      return !filters.language || log.language === filters.language;
    })
    .map(toTimelineEntry);

  return (
    <div className="flex-1 flex flex-col h-full bg-white overflow-hidden">
      <div className="flex-1 overflow-auto">
        <div className="mx-auto max-w-[800px] space-y-6">
          <div className="w-full flex flex-col gap-8">
            <h1 className="fr-h1">Journal d'activités</h1>
            <div className="flex flex-wrap items-center gap-4">
              <BoutonFiltre
                label="Type"
                options={typeOptions}
                value={filters.type}
                onChange={(value) => updateFilter("type", value)}
              />
              <BoutonFiltre
                label="Qui"
                options={profileOptions}
                value={filters.profile}
                onChange={(value) => updateFilter("profile", value)}
              />
              <BoutonFiltre
                label="Langue"
                options={languageOptions}
                value={filters.language}
                onChange={(value) => updateFilter("language", value)}
              />
            </div>

            <NoteComposer
              publishNote={(note) => publishNoteAction(workflowId, note)}
            />

            <ActivityTimeline
              entries={entries}
              emptyMessage={
                hasActiveFilters
                  ? "Oups ! Il n'y a aucun résultat avec les filtres appliqués."
                  : "Aucune activité n'a encore été enregistrée pour cette fiche."
              }
            />
          </div>
        </div>
      </div>
    </div>
  );
}
