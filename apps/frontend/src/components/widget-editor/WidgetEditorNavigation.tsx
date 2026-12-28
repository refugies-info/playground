import {
  RiBarChart2Line,
  RiFileTextLine,
  RiNewspaperLine,
} from "@playground/ui/icons";
import { BoutonMenu } from "@playground/ui/primitives";
import Link from "next/link";
import type { WidgetDisplayedStatus } from "@/lib/widget-list";
import { WidgetLifecycleActions } from "./WidgetLifecycleActions";

const TABS = [
  { tab: "widget", path: "", label: "Widget", icon: RiFileTextLine },
  {
    tab: "journal",
    path: "/journal",
    label: "Journal d’activités",
    icon: RiNewspaperLine,
  },
  {
    tab: "stats",
    path: "/statistiques",
    label: "Statistiques",
    icon: RiBarChart2Line,
  },
] as const;

export type WidgetEditorTab = (typeof TABS)[number]["tab"];

interface WidgetEditorNavigationProps {
  widgetId: string;
  activeTab: WidgetEditorTab;
  displayedStatus: WidgetDisplayedStatus;
  isDeletable: boolean;
}

export function WidgetEditorNavigation({
  widgetId,
  activeTab,
  displayedStatus,
  isDeletable,
}: WidgetEditorNavigationProps) {
  return (
    <div className="sticky top-20 flex h-[calc(100vh-5rem)] w-65 flex-shrink-0 flex-col self-start px-10 py-12">
      <nav className="flex flex-col gap-2" aria-label="Navigation du widget">
        {TABS.map(({ tab, path, label, icon }) => (
          <Link
            key={tab}
            href={`/widgets/${widgetId}${path}`}
            className="flex w-full"
          >
            <BoutonMenu
              icon={icon}
              label={label}
              active={activeTab === tab}
              className="w-full"
            />
          </Link>
        ))}
      </nav>
      <div className="mt-6">
        <WidgetLifecycleActions
          widgetId={widgetId}
          displayedStatus={displayedStatus}
          isDeletable={isDeletable}
        />
      </div>
    </div>
  );
}
