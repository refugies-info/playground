import type {
  WidgetActivityAction,
  WidgetActivityLog,
} from "@playground/shared-types";
import {
  RiAlertLine,
  RiFileTextLine,
  RiGlobalLine,
  RiGlobalOffLine,
  RiPencilLine,
} from "@playground/ui/icons";
import {
  BADGE_ERROR,
  BADGE_INFO,
  BADGE_SUCCESS,
  BADGE_WARNING,
} from "@playground/ui/primitives";
import type { TypeBadge } from "./activity-log-badge";
import { formatDateFr } from "./format-date";

export const WIDGET_ACTIVITY_META: Record<
  WidgetActivityAction,
  { label: string; badge: TypeBadge }
> = {
  creation: { label: "Création", badge: { icon: RiFileTextLine } },
  disabled: {
    label: "Désactivation",
    badge: { icon: RiGlobalOffLine, colors: BADGE_ERROR },
  },
  reactivated: {
    label: "Réactivation",
    badge: { icon: RiGlobalLine, colors: BADGE_INFO },
  },
  traffic_detected: {
    label: "Trafic détecté",
    badge: { icon: RiGlobalLine, colors: BADGE_SUCCESS },
  },
  inactive: {
    label: "Inactif",
    badge: { icon: RiAlertLine, colors: BADGE_WARNING },
  },
  note: { label: "Note", badge: { icon: RiPencilLine } },
};

/** The author is unknown on the logs older than the journal. */
export const formatWidgetActivity = (
  { action, payload }: Pick<WidgetActivityLog, "action" | "payload">,
  authorName?: string,
): string => {
  const byAuthor = authorName ? ` par ${authorName}` : "";
  switch (action) {
    case "creation":
      return `Le widget “${payload.title ?? ""}” a été créé${byAuthor}`;
    case "disabled":
      return `Le widget a été désactivé${byAuthor}.`;
    case "reactivated":
      return `Le widget a été réactivé${byAuthor}.`;
    case "traffic_detected":
      return "Du trafic a été détecté. Le widget est désormais actif.";
    case "inactive": {
      const since = formatDateFr(payload.previousTrafficAt, {
        day: "2-digit",
        month: "long",
        year: "numeric",
      });
      return `Aucun trafic n'a été détecté depuis le ${since}. Le widget est désormais inactif.`;
    }
    case "note":
      return payload.note ?? "";
  }
};

export const filterWidgetActivity = (
  logs: WidgetActivityLog[],
  { type, profile }: { type: string; profile: string },
) =>
  logs.filter(
    ({ action, authorEmail }) =>
      (!type || action === type) && (!profile || authorEmail === profile),
  );
