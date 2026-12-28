"use client";

import {
  canManageWidgets,
  WIDGET_ACTIVITY_ACTIONS,
  type WidgetActivityLog,
} from "@playground/shared-types";
import { BoutonFiltre } from "@playground/ui/primitives";
import { usePathname } from "next/navigation";
import { ActivityTimeline } from "@/components/activity-journal/ActivityTimeline";
import { NoteComposer } from "@/components/activity-journal/NoteComposer";
import { useSavedFilters } from "@/hooks/useSavedFilters";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import { displayName, type Profile } from "@/lib/profile";
import { SAVED_FILTERS } from "@/lib/search-params";
import {
  filterWidgetActivity,
  formatWidgetActivity,
  WIDGET_ACTIVITY_META,
} from "@/lib/widget-journal";
import { publishWidgetNoteAction } from "@/services/widget-config-actions";

interface WidgetJournalFilters extends Record<string, string> {
  type: string;
  profile: string;
}

interface WidgetJournalProps {
  widgetId: string;
  logs: WidgetActivityLog[];
  profiles: Profile[];
  initialFilters: WidgetJournalFilters;
}

const TYPE_OPTIONS = WIDGET_ACTIVITY_ACTIONS.map((value) => ({
  value,
  label: WIDGET_ACTIVITY_META[value].label,
}));

export function WidgetJournal({
  widgetId,
  logs,
  profiles,
  initialFilters,
}: WidgetJournalProps) {
  const pathname = usePathname();
  const { filters, updateFilter, hasActiveFilters } =
    useUrlFilters<WidgetJournalFilters>({ basePath: pathname, initialFilters });
  useSavedFilters(SAVED_FILTERS.widgetJournal);

  const profilesByEmail = new Map(profiles.map((p) => [p.email, p]));

  const entries = filterWidgetActivity(logs, filters).map((log) => {
    const { label, badge } = WIDGET_ACTIVITY_META[log.action];
    const author = log.authorEmail
      ? profilesByEmail.get(log.authorEmail)
      : undefined;
    const authorName =
      author?.displayName ?? displayName({ email: log.authorEmail });
    const isNote = log.action === "note";

    return {
      id: log._id,
      createdAt: log.createdAt,
      badge: { ...badge, title: label },
      avatar: log.authorEmail
        ? { displayName: authorName, url: author?.avatarUrl }
        : undefined,
      isHighlighted: isNote,
      content: (
        <p className="fr-text--md min-w-0 whitespace-pre-line break-words text-(--text-default-grey)">
          {isNote && <strong>{authorName} : </strong>}
          {formatWidgetActivity(log, authorName)}
        </p>
      ),
    };
  });

  return (
    <div className="flex flex-col gap-14 pt-10">
      <div className="flex flex-col gap-8">
        <h1 className="fr-h1">Journal d’activités</h1>
        <div className="flex flex-wrap items-center gap-4">
          <BoutonFiltre
            label="Type"
            options={TYPE_OPTIONS}
            value={filters.type}
            onChange={(value) => updateFilter("type", value)}
          />
          <BoutonFiltre
            label="Qui"
            options={profiles
              .filter(({ role }) => canManageWidgets(role))
              .map((p) => ({
                label: p.displayName ?? p.email,
                value: p.email,
              }))}
            value={filters.profile}
            onChange={(value) => updateFilter("profile", value)}
          />
        </div>
      </div>

      <NoteComposer
        publishNote={(note) => publishWidgetNoteAction(widgetId, note)}
      />

      <ActivityTimeline
        entries={entries}
        emptyMessage={
          hasActiveFilters
            ? "Oups ! Il n’y a aucun résultat avec les filtres appliqués."
            : "Aucune activité n’a encore été enregistrée pour ce widget."
        }
      />
    </div>
  );
}
