"use client";

import { cn, SaveIndicator } from "@playground/ui";
import { HeaderFiche } from "@playground/ui/composites";
import { RiArrowLeftSLine } from "@playground/ui/icons";
import { Badge, Button } from "@playground/ui/primitives";
import Link from "next/link";
import { type ComponentProps, useState } from "react";
import type { WidgetDisplayedStatus } from "@/lib/widget-list";
import {
  WidgetEditorNavigation,
  type WidgetEditorTab,
} from "./WidgetEditorNavigation";
import { WidgetEmbedPopover } from "./WidgetEmbedPopover";
import { WidgetPreviewPanel } from "./WidgetPreviewPanel";
import { WidgetStatusTag } from "./WidgetStatusTag";

interface WidgetEditorLayoutProps {
  widgetId: string;
  displayedStatus: WidgetDisplayedStatus;
  isDeletable: boolean;
  title: string;
  typeLabel: string;
  activeTab?: WidgetEditorTab;
  saveStatus?: ComponentProps<typeof SaveIndicator>["status"];
  onSave?: () => void;
  previewSrc?: string;
  embedUrl?: string;
  children: React.ReactNode;
}

export function WidgetEditorLayout({
  widgetId,
  displayedStatus,
  isDeletable,
  title,
  typeLabel,
  activeTab = "widget",
  saveStatus,
  onSave,
  previewSrc,
  embedUrl,
  children,
}: WidgetEditorLayoutProps) {
  const [isPreviewOpen, setIsPreviewOpen] = useState(true);
  const isPreviewShown = Boolean(previewSrc) && isPreviewOpen;

  return (
    <div className="flex flex-1 flex-col">
      <HeaderFiche
        left={
          <>
            <Link href="/widgets">
              <Button
                variant="quatrieme"
                size="sm"
                className="px-2"
                aria-label="Retour à la liste des widgets"
              >
                <RiArrowLeftSLine className="h-4 w-4" />
              </Button>
            </Link>
            {saveStatus && onSave && (
              <SaveIndicator status={saveStatus} onSave={onSave} />
            )}
            {displayedStatus !== "none" && (
              <WidgetStatusTag status={displayedStatus} />
            )}
          </>
        }
        right={embedUrl && <WidgetEmbedPopover embedUrl={embedUrl} />}
        center={
          <span className="inline-flex items-center gap-2">
            {title}
            <Badge
              variant="info"
              size="sm"
              className="rounded-xs bg-(--background-contrast-info) px-1.5 py-0 leading-5 tracking-normal text-(--text-default-info)"
            >
              {typeLabel}
            </Badge>
          </span>
        }
      />
      <div className="flex flex-1 flex-row">
        <WidgetEditorNavigation
          widgetId={widgetId}
          activeTab={activeTab}
          displayedStatus={displayedStatus}
          isDeletable={isDeletable}
        />
        {/* Same split as the document editor: without the preview, the right padding
            makes up for the navigation so the form stays centred on the page */}
        <div
          className={cn(
            "min-w-0 flex-1 p-10 transition-[padding] duration-300",
            activeTab === "widget"
              ? "bg-(--background-contrast-info)"
              : "bg-white",
            !isPreviewShown && (activeTab === "widget" ? "pr-65" : "pr-50"),
          )}
        >
          <div className="mx-auto flex w-full max-w-[720px] flex-col gap-6">
            {children}
          </div>
        </div>
        {previewSrc && (
          <WidgetPreviewPanel
            src={previewSrc}
            isOpen={isPreviewOpen}
            onOpenChange={setIsPreviewOpen}
          />
        )}
      </div>
    </div>
  );
}
