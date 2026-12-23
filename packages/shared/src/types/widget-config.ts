export type WidgetConfigStatus = "active" | "inactive";
export type WidgetConfigType = "list" | "thumbnail";
export type WidgetConfigPageSize = 4 | 8 | 12;
export type WidgetConfigSortOption = "date" | "views" | "theme" | "location";
export type WidgetConfigFilterBarOption =
  | "keyword"
  | "location"
  | "theme"
  | "public"
  | "status"
  | "frenchLevel"
  | "age"
  | "language";

/**
 * Pre-selected filters. A missing or empty category means "no filter";
 * values of a category are OR-ed, categories are AND-ed.
 */
export interface WidgetConfigFilters {
  contentTypes?: ("dispositif" | "demarche" | "online")[];
  departments?: string[];
  themes?: string[];
  needs?: string[];
  publics?: ("family" | "women" | "youths" | "senior" | "gender")[];
  statuses?: (
    | "asile"
    | "refugie"
    | "subsidiaire"
    | "temporaire"
    | "apatride"
    | "french"
  )[];
  frenchLevels?: ("alpha" | "a" | "b" | "c")[];
  ages?: ("-18" | "18-25" | "+25")[];
  languages?: ("fr" | "en" | "uk" | "ti" | "ar" | "ps" | "ru" | "fa")[];
}

interface WidgetConfigCommonFields {
  internalTitle: string;
  structureName: string;
  authorizedDomains: string[];
  externalTitle: string;
  status: WidgetConfigStatus;
}

export interface ListWidgetConfigFields extends WidgetConfigCommonFields {
  type: "list";
  description?: string;
  displayDescription: boolean;
  filters: WidgetConfigFilters;
  selectedDispositifIds: string[];
  excludedDispositifIds: string[];
  pageSize: WidgetConfigPageSize;
  sortBy: WidgetConfigSortOption;
  displayShareModule: boolean;
  displayFilterBar: boolean;
  filterBarOptions: WidgetConfigFilterBarOption[];
}

export interface ThumbnailWidgetConfigFields extends WidgetConfigCommonFields {
  type: "thumbnail";
  dispositifId?: string;
}

export type WidgetConfigFields =
  | ListWidgetConfigFields
  | ThumbnailWidgetConfigFields;

export type WidgetConfigUpdateInput =
  | Partial<Omit<ListWidgetConfigFields, "type">>
  | Partial<Omit<ThumbnailWidgetConfigFields, "type">>;

interface WidgetConfigMetadata {
  _id: string;
  publicId: string;
  statusUpdatedAt: string;
  lastTrafficAt?: string;
  activeSinceAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type WidgetConfig = WidgetConfigFields & WidgetConfigMetadata;

export type WidgetConfigSummary = Pick<
  WidgetConfig,
  | "_id"
  | "publicId"
  | "internalTitle"
  | "type"
  | "status"
  | "structureName"
  | "createdAt"
  | "updatedAt"
  | "statusUpdatedAt"
  | "lastTrafficAt"
  | "activeSinceAt"
>;

export interface CreatedWidgetConfigResponse {
  id: string;
  publicId: string;
}

export interface RiDispositifSummary {
  id: string;
  type: "dispositif" | "demarche";
  status: string;
  titreInformatif?: string;
  titreMarque?: string;
  sponsorName?: string;
}

export const WIDGET_ACTIVITY_ACTIONS = [
  "creation",
  "disabled",
  "reactivated",
  "traffic_detected",
  "inactive",
  "note",
] as const;
export type WidgetActivityAction = (typeof WIDGET_ACTIVITY_ACTIONS)[number];

export interface WidgetActivityLog {
  _id: string;
  action: WidgetActivityAction;
  /** Absent on automatic logs, and on logs older than the journal */
  authorEmail?: string;
  payload: { title?: string; note?: string; previousTrafficAt?: string };
  createdAt: string;
}
