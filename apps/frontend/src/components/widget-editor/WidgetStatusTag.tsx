import { RiAlertLine } from "@playground/ui/icons";
import { Tag } from "@playground/ui/primitives";
import {
  WIDGET_STATUS_TAGS,
  type WidgetDisplayedStatus,
} from "@/lib/widget-list";

export function WidgetStatusTag({ status }: { status: WidgetDisplayedStatus }) {
  const { tag, label } = WIDGET_STATUS_TAGS[status];
  if (!label) return <Tag status={tag} />;
  return (
    <Tag status={tag}>
      {label}
      {status === "inactive" && <RiAlertLine size={14} aria-hidden />}
    </Tag>
  );
}
