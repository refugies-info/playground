import {
  parseDateFilterCondition,
  parseDateFilterType,
  parseDocumentSortField,
  parseSearchField,
} from "@playground/shared-types";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { getQueryParam } from "@/lib/search-params";
import { TRANSLATION_LANGUAGE_OPTIONS } from "@/lib/translation-languages";
import { type GetDocumentsParams, getDocuments } from "@/services/documents";
import { getProfilesByRoles } from "@/services/profiles";
import { DocumentsList } from "./documents-list";

interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const DEFAULT_PAGE_SIZE = 50;
const MIN_PAGE_SIZE = 1;
const MAX_PAGE_SIZE = 100;

export default async function DocumentsPage(props: PageProps) {
  // Translators and business users must not access /documents — redirect to their home
  const currentUser = await getCurrentUser();
  if (currentUser.role === "translator") redirect("/translations");
  if (currentUser.role === "business") redirect("/widgets");
  const searchParams = await props.searchParams;

  const currentPage =
    typeof searchParams.page === "string"
      ? Number.parseInt(searchParams.page, 10) || 1
      : 1;

  const pageSizeRaw =
    typeof searchParams.pageSize === "string"
      ? Number.parseInt(searchParams.pageSize, 10) || DEFAULT_PAGE_SIZE
      : DEFAULT_PAGE_SIZE;
  const pageSize = Math.min(
    Math.max(pageSizeRaw, MIN_PAGE_SIZE),
    MAX_PAGE_SIZE,
  );

  // Parse and validate sort parameters
  const sortBy = parseDocumentSortField(
    getQueryParam(searchParams.sortBy),
    "arbitrationDate",
  );

  const sortOrderParam = getQueryParam(searchParams.sortOrder);
  const sortOrder =
    sortOrderParam === "asc" || sortOrderParam === "desc"
      ? sortOrderParam
      : "desc";

  const assigneeEmailParam = getQueryParam(searchParams.assigneeEmail);

  const searchParam = getQueryParam(searchParams.search);
  const searchField = parseSearchField(getQueryParam(searchParams.searchField));

  const dateFilterType = parseDateFilterType(
    getQueryParam(searchParams.dateType),
  );
  const dateFilterCondition = parseDateFilterCondition(
    getQueryParam(searchParams.dateCondition),
  );
  const dateFrom = getQueryParam(searchParams.dateFrom);
  const dateTo = getQueryParam(searchParams.dateTo);
  const requestedLanguages = getQueryParam(searchParams.translatedIn).split(
    ",",
  );
  const translatedIn = TRANSLATION_LANGUAGE_OPTIONS.map(
    ({ value }) => value,
  ).filter((language) => requestedLanguages.includes(language));

  const serviceParams: GetDocumentsParams = {
    page: currentPage,
    pageSize,
    sortBy,
    sortOrder,
    // Support both 'complianceStatus' (new) and 'status' (legacy) query params
    complianceStatus: searchParams.complianceStatus
      ? (searchParams.complianceStatus as string).split(",")
      : searchParams.status
        ? (searchParams.status as string).split(",")
        : undefined,
    workStatus: getQueryParam(searchParams.workStatus),
    onlineStatus: getQueryParam(searchParams.onlineStatus),
    dateFilterType,
    dateFilterCondition,
    dateFrom,
    dateTo,
    assigneeEmail: assigneeEmailParam,
    search: searchParam,
    searchField,
    modalitesEntreesSorties: getQueryParam(
      searchParams.modalitesEntreesSorties,
    ),
    origin: getQueryParam(searchParams.origin),
    translatedIn,
  };

  const [result, editorsList] = await Promise.all([
    getDocuments(serviceParams),
    getProfilesByRoles(["admin", "editor"]),
  ]);

  const initialFilters = {
    complianceStatus:
      getQueryParam(searchParams.complianceStatus) ||
      getQueryParam(searchParams.status),
    workStatus: getQueryParam(searchParams.workStatus),
    onlineStatus: getQueryParam(searchParams.onlineStatus),
    dateType: dateFilterType ?? "",
    dateCondition: dateFilterCondition ?? "",
    dateFrom,
    dateTo,
    assigneeEmail: assigneeEmailParam,
    search: searchParam,
    searchField: searchField ?? "",
    modalitesEntreesSorties: getQueryParam(
      searchParams.modalitesEntreesSorties,
    ),
    origin: getQueryParam(searchParams.origin),
    translatedIn: translatedIn.join(","),
  };

  return (
    <DocumentsList
      initialDocuments={result.data}
      totalCount={result.total}
      currentPage={result.page}
      totalPages={result.totalPages}
      pageSize={result.pageSize}
      sortBy={sortBy}
      sortOrder={sortOrder}
      initialFilters={initialFilters}
      initialAuthors={editorsList}
    />
  );
}
