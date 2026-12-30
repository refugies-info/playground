"use client";

import * as Popover from "@radix-ui/react-popover";
import { RiArrowDownSLine, RiCloseCircleFill } from "@remixicon/react";
import * as React from "react";
import { CheckboxField } from "../../forms/CheckboxField";
import { cn } from "../../utils";
import { Icon } from "../icon/Icon";
import type { FilterOption } from "./BoutonFiltre";
import { triggerVariants } from "./variants";

/**
 * BoutonFiltreMultiple — multi-select BoutonFiltre (checkbox list).
 *
 * @figma https://www.figma.com/design/mVdElBMCLe9RLRJF9ayP5Z/BOMO?node-id=6577-28968
 *
 * Unlike BoutonFiltre, the popover still opens when the filter is active, to
 * extend the selection: only the cross clears it.
 */

export interface BoutonFiltreMultipleProps {
  label: string;
  options: FilterOption[];
  /** Selected values (empty array = none) */
  values: string[];
  onChange: (values: string[]) => void;
  className?: string;
}

function BoutonFiltreMultiple({
  label,
  options,
  values,
  onChange,
  className,
}: BoutonFiltreMultipleProps) {
  const triggerRef = React.useRef<HTMLButtonElement>(null);
  const selectedOptions = options.filter((o) => values.includes(o.value));
  const hasSelection = selectedOptions.length > 0;
  const triggerLabel =
    selectedOptions.length > 1
      ? `${label} (${selectedOptions.length})`
      : (selectedOptions[0]?.label ?? label);

  return (
    <Popover.Root>
      <Popover.Anchor asChild>
        <div
          className={cn(
            triggerVariants({ active: hasSelection }),
            "relative",
            className,
          )}
        >
          {/* after:inset-0 makes the whole pill clickable, not only the text */}
          <Popover.Trigger
            ref={triggerRef}
            aria-label={
              hasSelection
                ? `${label} : ${selectedOptions.map((o) => o.label).join(", ")}`
                : undefined
            }
            className="inline-flex cursor-pointer items-center gap-1 outline-none after:absolute after:inset-0 after:rounded-full focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-(--border-action-high-blue-france)"
          >
            {triggerLabel}
            {!hasSelection && (
              <span className="flex items-center self-stretch pt-1">
                <Icon icon={RiArrowDownSLine} size="sm" />
              </span>
            )}
          </Popover.Trigger>
          {hasSelection && (
            <button
              type="button"
              aria-label={`Effacer le filtre « ${label} »`}
              className="relative z-10 flex cursor-pointer items-center self-stretch"
              onClick={() => {
                onChange([]);
                triggerRef.current?.focus();
              }}
            >
              <Icon icon={RiCloseCircleFill} size="sm" />
            </button>
          )}
        </div>
      </Popover.Anchor>
      <Popover.Portal>
        <Popover.Content
          align="start"
          sideOffset={4}
          aria-label={label}
          className={cn(
            "z-50 flex flex-col gap-2 rounded-[2px] border bg-white p-2 shadow-md",
            "max-h-(--radix-popover-content-available-height) overflow-y-auto",
            "border-(--border-default-grey)",
            "animate-in fade-in-0 zoom-in-95",
          )}
        >
          {options.map(({ label: optionLabel, value }) => (
            <CheckboxField
              key={value}
              label={optionLabel}
              checked={values.includes(value)}
              onChange={(checked) =>
                onChange(
                  checked
                    ? [...values, value]
                    : values.filter((selected) => selected !== value),
                )
              }
              className="px-2 py-0 [&_label]:text-sm [&_label]:leading-6 [&_label]:text-(--text-action-high-grey)"
            />
          ))}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export { BoutonFiltreMultiple };
