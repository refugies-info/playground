"use client";

import {
  FrErrorFill,
  FrSuccessFill,
  RiCloseLine,
  RiSendPlaneLine,
} from "@playground/ui/icons";
import { Button } from "@playground/ui/primitives";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface NoteComposerProps {
  publishNote: (note: string) => Promise<{ success: boolean }>;
}

/**
 * Composeur de note du journal d'activités.
 *
 * @figma https://www.figma.com/design/mVdElBMCLe9RLRJF9ayP5Z/BOMO?node-id=1788-7239
 */
export function NoteComposer({ publishNote }: NoteComposerProps) {
  const router = useRouter();
  const [note, setNote] = useState("");
  const [outcome, setOutcome] = useState<"published" | "failed" | null>(null);
  const [isPending, startTransition] = useTransition();

  const reset = () => {
    setNote("");
    setOutcome(null);
  };

  const publish = () => {
    startTransition(async () => {
      const result = await publishNote(note);
      if (result.success) {
        setNote("");
        setOutcome("published");
        // Re-fetch the server-rendered logs so the new note appears.
        router.refresh();
      } else {
        setOutcome("failed");
      }
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col items-end gap-4 rounded-t-xs border border-(--border-default-grey) bg-white p-[15px] outline-[#0974F6] has-[textarea:focus]:border-transparent has-[textarea:focus]:outline-2">
        <textarea
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setOutcome(null);
          }}
          placeholder="Laisser une note..."
          aria-label="Laisser une note"
          rows={1}
          disabled={isPending}
          className="w-full resize-none field-sizing-content fr-text--md text-(--text-default-grey) placeholder:text-(--text-mention-grey) outline-none disabled:text-(--text-disabled-grey)"
        />
        <div className="flex items-center gap-4">
          <Button
            variant="tertiaire"
            size="sm"
            rightIcon={RiCloseLine}
            className="enabled:text-(--text-action-high-blue-france)"
            onClick={reset}
            disabled={isPending || !note}
          >
            Annuler
          </Button>
          <Button
            variant="primaire"
            size="sm"
            rightIcon={RiSendPlaneLine}
            onClick={publish}
            isLoading={isPending}
            disabled={!note.trim()}
          >
            Publier
          </Button>
        </div>
      </div>
      {/* Always rendered, so that screen readers announce the outcome */}
      <div role="status" className="empty:hidden">
        {outcome === "failed" && (
          <p className="flex items-center gap-1 fr-text--xs text-(--text-default-error)">
            <FrErrorFill size={16} />
            La note n’a pas été publiée, veuillez réessayer.
          </p>
        )}
        {outcome === "published" && (
          <p className="flex items-center gap-1 fr-text--xs text-(--text-default-success)">
            <FrSuccessFill size={16} />
            La note a bien été publiée !
          </p>
        )}
      </div>
    </div>
  );
}
