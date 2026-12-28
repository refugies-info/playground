import { Avatar, IconBadge } from "@playground/ui/primitives";
import Image from "next/image";
import type { ReactNode } from "react";
import type { TypeBadge } from "@/lib/activity-log-badge";
import { formatDateFr, formatTimeFr } from "@/lib/format-date";

export interface ActivityTimelineEntry {
  id: string;
  /** ISO timestamp of the event. */
  createdAt: string;
  badge: TypeBadge & { title: string };
  /** Omitted when no avatar should be shown. */
  avatar?: { displayName?: string; url?: string };
  content: ReactNode;
  isHighlighted: boolean;
}

interface ActivityTimelineProps {
  /** Newest first. */
  entries: ActivityTimelineEntry[];
  emptyMessage: string;
}

const groupByDay = (entries: ActivityTimelineEntry[]) => {
  const groups = new Map<string, ActivityTimelineEntry[]>();
  for (const entry of entries) {
    const day =
      formatDateFr(entry.createdAt, {
        day: "2-digit",
        month: "long",
        year: "numeric",
      }) ?? "";
    groups.set(day, [...(groups.get(day) ?? []), entry]);
  }
  return [...groups.entries()];
};

export function ActivityTimeline({
  entries,
  emptyMessage,
}: ActivityTimelineProps) {
  if (entries.length === 0) {
    return (
      <div className="flex flex-col items-center gap-8 py-16">
        <Image
          src="/empty-state-no-result.svg"
          alt=""
          width={179}
          height={122}
          priority
        />
        <p className="fr-h6 text-center text-(--text-default-grey)">
          {emptyMessage}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-14">
      {groupByDay(entries).map(([day, dayEntries]) => (
        <section key={day} className="flex flex-col gap-4">
          <h2 className="text-xl leading-8 font-bold text-(--text-default-grey)">
            {day}
          </h2>

          <div className="flex flex-col gap-2">
            {dayEntries.map((entry, idx) => (
              <div key={entry.id} className="flex items-start gap-3 min-h-10">
                <div className="flex shrink-0 items-center gap-3 self-stretch">
                  <span className="fr-text--xs text-(--text-disabled-grey) w-[38px]">
                    {formatTimeFr(entry.createdAt) ?? ""}
                  </span>
                  <div className="flex flex-col items-center self-stretch">
                    <span className="flex flex-1 w-full flex-col items-center justify-end">
                      <span
                        className={`w-[0.5px] flex-1 bg-(--border-default-grey) ${idx === 0 ? "mt-1" : ""}`}
                      />
                    </span>
                    <IconBadge {...entry.badge} />
                    <span className="flex flex-1 w-full flex-col items-center justify-start">
                      <span
                        className={`w-[0.5px] flex-1 bg-(--border-default-grey) ${idx === dayEntries.length - 1 ? "" : "-mb-2"}`}
                      />
                    </span>
                  </div>
                </div>
                <div
                  className={`flex min-w-0 flex-1 items-start gap-3 ${
                    entry.isHighlighted
                      ? "bg-(--background-alt-blue-france) p-[7px] border border-(--border-open-blue-france)"
                      : "p-2"
                  }`}
                >
                  {entry.avatar && (
                    <Avatar
                      displayName={entry.avatar.displayName}
                      avatarUrl={entry.avatar.url}
                      className="size-6 shrink-0"
                    />
                  )}
                  <div className="flex min-w-0 flex-1 flex-row gap-2">
                    {entry.content}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
