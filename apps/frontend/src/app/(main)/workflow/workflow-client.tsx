"use client";

import {
  DATE_FILTER_CONDITION_OPTIONS,
  DATE_FILTER_TYPE_OPTIONS,
  DEFAULT_DATE_FILTER_CONDITION,
  type Document,
  type DocumentSortField,
  logger,
  SEARCH_SCOPE_OPTIONS,
  SOURCE_FILTER_OPTIONS,
} from "@playground/shared-types";
import { BoutonFiltre, Button, FiltreDate, SearchInput } from "@playground/ui";
import { DataTable } from "@playground/ui/composites";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { triggerIngestionAction } from "@/app/actions/ingestion";
import { AppPaginationControls } from "@/components/common/AppPagination";
import { useUrlFilters } from "@/hooks/useUrlFilters";
import type { IngestionRunSummary } from "@/lib/ingestion-run";
import type { IngestionSource } from "@/lib/ingestion-source";
import { WORKFLOW_FILTERS_COOKIE } from "@/lib/search-params";
import { createClient } from "@/lib/supabase/client";
import { getDocumentPreviewAction } from "@/services/document-actions";
import { inProgressColumns } from "./columns";
import { DocumentPreviewDrawer } from "./document-preview-drawer";
import { LatestIngestionRunCard } from "./latest-ingestion-run-card";

// Duration must match the Tailwind animation duration used in getRowClassName (duration-1000)
const HIGHLIGHT_ANIMATION_DURATION_MS = 1000;
const REALTIME_REFRESH_THROTTLE_MS = 2000;

// L'onglet Importer ne liste que des fiches non arbitrées (pending/error/null) :
// report_created_at, archived_at et latest_publication y sont nuls par
// construction. Proposer ces types de date ne renverrait jamais de résultat.
const WORKFLOW_DATE_TYPES: string[] = [
  "session_start",
  "session_end",
  "import",
];
const WORKFLOW_DATE_TYPE_OPTIONS = DATE_FILTER_TYPE_OPTIONS.filter((option) =>
  WORKFLOW_DATE_TYPES.includes(option.value),
);

interface WorkflowFilters extends Record<string, string> {
  search: string;
  searchField: string;
  dateType: string;
  dateCondition: string;
  dateFrom: string;
  dateTo: string;
  modalitesEntreesSorties: string;
  origin: string;
  excludedContent: string;
}

interface WorkflowClientProps {
  inProgressDocuments: Document[];
  totalCount: number;
  currentPage: number;
  totalPages: number;
  pageSize: number;
  sortBy: DocumentSortField;
  sortOrder: "asc" | "desc";
  initialFilters: WorkflowFilters;
  ingestionSource: IngestionSource;
  latestIngestionRun: IngestionRunSummary | null;
}

export function WorkflowClient(props: WorkflowClientProps) {
  const {
    inProgressDocuments,
    totalCount,
    currentPage,
    totalPages,
    pageSize,
    sortBy,
    sortOrder,
    initialFilters,
  } = props;
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [launch, setLaunch] = useState<{
    workflowId: string;
    dashboardUrl?: string;
  } | null>(null);
  const [arbitrationLoading, setArbitrationLoading] = useState<string | null>(
    null,
  );

  const [selectedDocument, setSelectedDocument] = useState<Document | null>(
    null,
  );
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Filters synced with URL (reuse shared hook)
  const { filters, updateFilter, updateFilters } =
    useUrlFilters<WorkflowFilters>({
      basePath: "/workflow",
      initialFilters,
    });

  const searchParams = useSearchParams();
  useEffect(() => {
    const query = new URLSearchParams(searchParams);
    query.delete("page");
    // biome-ignore lint/suspicious/noDocumentCookie: Cookie Store API is async and missing from older Safari
    document.cookie = `${WORKFLOW_FILTERS_COOKIE}=${encodeURIComponent(query.toString())}; path=/workflow; max-age=31536000; samesite=lax`;
  }, [searchParams]);

  // Track documents locally to detect changes for animation
  const [documents, setDocuments] = useState(inProgressDocuments);
  const [highlightedIds, setHighlightedIds] = useState<Set<string>>(new Set());
  const prevDocumentsRef = useRef<Document[]>(inProgressDocuments);
  const skipHighlightRef = useRef(false);
  const lastRealtimeRefreshRef = useRef(0);
  const realtimeRefreshTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );

  const scheduleRealtimeRefresh = useCallback(() => {
    const now = Date.now();
    const elapsed = now - lastRealtimeRefreshRef.current;

    if (elapsed >= REALTIME_REFRESH_THROTTLE_MS) {
      if (realtimeRefreshTimerRef.current) {
        clearTimeout(realtimeRefreshTimerRef.current);
        realtimeRefreshTimerRef.current = null;
      }
      lastRealtimeRefreshRef.current = now;
      router.refresh();
      return;
    }

    if (realtimeRefreshTimerRef.current) return;

    realtimeRefreshTimerRef.current = setTimeout(() => {
      lastRealtimeRefreshRef.current = Date.now();
      realtimeRefreshTimerRef.current = null;
      router.refresh();
    }, REALTIME_REFRESH_THROTTLE_MS - elapsed);
  }, [router]);

  // Detect document changes and trigger animations
  useEffect(() => {
    const prevDocs = prevDocumentsRef.current;
    const newDocs = inProgressDocuments;

    // Skip highlight after navigation (search/page change)
    if (skipHighlightRef.current) {
      skipHighlightRef.current = false;
      setDocuments(newDocs);
      prevDocumentsRef.current = newDocs;
      return;
    }

    // Find IDs that changed or are new
    const changedIds = new Set<string>();
    const prevDocsMap = new Map(prevDocs.map((doc) => [doc.id, doc]));

    for (const doc of newDocs) {
      const prevDoc = prevDocsMap.get(doc.id);
      if (!prevDoc) {
        // New document
        changedIds.add(doc.id);
      } else if (
        prevDoc.complianceStatus !== doc.complianceStatus ||
        prevDoc.title !== doc.title
      ) {
        // Modified document
        changedIds.add(doc.id);
      }
    }

    if (changedIds.size > 0) {
      setHighlightedIds(changedIds);
      setDocuments(newDocs);
      prevDocumentsRef.current = newDocs;

      // Clear highlight after animation completes
      const timer = setTimeout(() => {
        setHighlightedIds(new Set());
      }, HIGHLIGHT_ANIMATION_DURATION_MS);

      return () => clearTimeout(timer);
    } else {
      setDocuments(newDocs);
      prevDocumentsRef.current = newDocs;
    }
  }, [inProgressDocuments]);

  useEffect(() => {
    if (!arbitrationLoading) return;

    const currentDocument = inProgressDocuments.find(
      (doc) => doc.id === arbitrationLoading,
    );

    if (!currentDocument || currentDocument.complianceStatus !== "pending") {
      setArbitrationLoading(null);
    }
  }, [arbitrationLoading, inProgressDocuments]);

  // Supabase Realtime: refresh when workflows change
  useEffect(() => {
    const supabase = createClient();

    const channel = supabase
      .channel("workflow-realtime")
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "workflows",
        },
        scheduleRealtimeRefresh,
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "workflows",
        },
        scheduleRealtimeRefresh,
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "ingestion_records",
        },
        scheduleRealtimeRefresh,
      )
      .subscribe();

    return () => {
      if (realtimeRefreshTimerRef.current) {
        clearTimeout(realtimeRefreshTimerRef.current);
        realtimeRefreshTimerRef.current = null;
      }
      supabase.removeChannel(channel);
    };
  }, [scheduleRealtimeRefresh]);

  // Any filter change is a navigation → skip the row-change animation.
  const handleFilterChange = (key: keyof WorkflowFilters, value: string) => {
    skipHighlightRef.current = true;
    updateFilter(key, value);
  };

  const handleFiltersChange = (updates: Partial<WorkflowFilters>) => {
    skipHighlightRef.current = true;
    updateFilters(updates);
  };

  const handleOpenDrawer = async (doc: Document) => {
    setSelectedDocument(doc);
    setIsDrawerOpen(true);
    const fullDocument = await getDocumentPreviewAction(doc.id);
    if (!fullDocument) return;
    setSelectedDocument((current) =>
      current?.id === doc.id ? fullDocument : current,
    );
  };

  const handleRunIngestion = async () => {
    setIsLoading(true);
    setError(null);
    setLaunch(null);

    try {
      const result = await triggerIngestionAction();

      if (!result.success) {
        setError(result.error ?? "Échec du lancement de l'import");
      } else {
        setLaunch({
          workflowId: result.workflowId ?? "",
          dashboardUrl: result.dashboardUrl,
        });
        router.refresh();
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Échec du lancement de l'import",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleForceArbitration = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (arbitrationLoading) return;

    setArbitrationLoading(id);
    try {
      const { forceArbitrationAction } = await import("@/app/actions/di");
      const result = await forceArbitrationAction(id);

      if (result.success) {
        router.refresh();
      } else {
        setArbitrationLoading(null);
        logger.error({ error: result.error }, "Arbitration failed");
        alert(`Arbitration failed: ${result.error}`);
      }
    } catch (err) {
      setArbitrationLoading(null);
      logger.error({ error: err }, "Error forcing arbitration");
      alert("Error forcing arbitration");
    }
  };

  const columns = [
    ...inProgressColumns,
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }: { row: { original: Document } }) => {
        const isPending = row.original.complianceStatus === "pending";
        const isLoading = arbitrationLoading === row.original.id || isPending;
        return (
          <div className="flex items-center justify-end gap-2 whitespace-nowrap">
            <Button
              variant="tertiaire"
              size="sm"
              className="shrink-0"
              onClick={(e) => {
                e.stopPropagation();
                handleOpenDrawer(row.original);
              }}
            >
              Voir
            </Button>
            <Button
              variant="primaire"
              size="sm"
              className="min-w-[104px] shrink-0 whitespace-nowrap"
              onClick={(e) => handleForceArbitration(row.original.id, e)}
              disabled={isLoading}
              isLoading={isLoading}
              title="Forcer l'arbitrage (générer le rapport IA)"
            >
              {isLoading ? "En cours…" : "Arbitrer"}
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="w-full flex flex-col">
      <div>
        <LatestIngestionRunCard
          run={props.latestIngestionRun}
          notice={
            error ? (
              <p className="text-sm text-(--text-default-error)">{error}</p>
            ) : (
              launch && (
                <p className="text-sm text-(--text-mention-grey)">
                  Import lancé ({launch.workflowId})
                  {launch.dashboardUrl && (
                    <>
                      {" · "}
                      <a
                        href={launch.dashboardUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="underline"
                      >
                        Suivre dans le dashboard
                      </a>
                    </>
                  )}
                </p>
              )
            )
          }
        />
        <div className="mb-6 flex flex-wrap items-end gap-4">
          <SearchInput
            value={filters.search}
            onChange={(value) => handleFilterChange("search", value)}
            placeholder="Titre, ID, structure, etc."
            wrapperClassName="max-w-[420px] w-full"
            scopeOptions={SEARCH_SCOPE_OPTIONS}
            scope={filters.searchField}
            onScopeChange={(value) => handleFilterChange("searchField", value)}
          />

          <FiltreDate
            value={{
              type: filters.dateType,
              condition: filters.dateCondition,
              from: filters.dateFrom,
              to: filters.dateTo,
            }}
            onChange={({ type, condition, from, to }) =>
              handleFiltersChange({
                dateType: type,
                dateCondition: condition,
                dateFrom: from,
                dateTo: to,
              })
            }
            typeOptions={WORKFLOW_DATE_TYPE_OPTIONS}
            conditionOptions={DATE_FILTER_CONDITION_OPTIONS}
            defaultCondition={DEFAULT_DATE_FILTER_CONDITION}
            rangeCondition="between"
            upperBoundConditions={["until"]}
          />

          <BoutonFiltre
            label="Type d'entrée"
            options={[
              { label: "À dates fixes", value: "0" },
              { label: "À tout moment", value: "1" },
            ]}
            value={filters.modalitesEntreesSorties}
            onChange={(value) =>
              handleFilterChange("modalitesEntreesSorties", value)
            }
          />

          <BoutonFiltre
            label="Source"
            options={SOURCE_FILTER_OPTIONS}
            value={filters.origin}
            onChange={(value) => handleFilterChange("origin", value)}
          />

          <BoutonFiltre
            label="Contenu"
            options={[{ label: "Sans OEPRE", value: "oepre" }]}
            value={filters.excludedContent}
            onChange={(value) => handleFilterChange("excludedContent", value)}
          />

          {/* Bouton aligné à droite dans le même conteneur que la recherche */}
          <Button
            className="ml-auto"
            onClick={handleRunIngestion}
            disabled={isLoading}
            isLoading={isLoading}
          >
            {isLoading
              ? "En cours…"
              : props.ingestionSource === "rco"
                ? "Importer les fiches RCO"
                : "Lancer l'import DI"}
          </Button>
        </div>

        <div className="flex justify-between items-center mb-4">
          <h2 className="text-lg font-semibold text-gray-900">
            Fiches en cours de traitement ({totalCount})
          </h2>
          {totalPages > 1 && (
            <AppPaginationControls
              currentPage={currentPage}
              pageSize={pageSize}
              totalCount={totalCount}
            />
          )}
        </div>
        {documents.length > 0 ? (
          <>
            <DataTable
              columns={columns}
              data={documents}
              pageSize={pageSize}
              getRowHref={(row) => `/documents/${row.id}`}
              onRowClick={(row) => router.push(`/documents/${row.id}`)}
              manualPagination
              manualSorting
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={(newSortBy, newSortOrder) => {
                // Sort change is a navigation → skip the row-change animation.
                skipHighlightRef.current = true;
                const params = new URLSearchParams(window.location.search);
                params.set("sortBy", newSortBy);
                params.set("sortOrder", newSortOrder);
                params.set("page", "1");
                router.push(`/workflow?${params.toString()}`, {
                  scroll: false,
                });
              }}
              getRowClassName={(row) =>
                highlightedIds.has(row.id)
                  ? "animate-highlight bg-yellow-50 transition-colors duration-1000"
                  : undefined
              }
            />

            {totalPages > 1 && (
              <div className="flex justify-center py-4">
                <AppPaginationControls
                  currentPage={currentPage}
                  pageSize={pageSize}
                  totalCount={totalCount}
                  numbered
                />
              </div>
            )}
          </>
        ) : (
          <p className="text-gray-500 italic">Aucune fiche en cours.</p>
        )}
      </div>
      <DocumentPreviewDrawer
        document={selectedDocument}
        open={isDrawerOpen}
        onOpenChange={setIsDrawerOpen}
      />
    </div>
  );
}
