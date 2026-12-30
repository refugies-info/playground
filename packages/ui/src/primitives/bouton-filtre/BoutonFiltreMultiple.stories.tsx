import { BoutonFiltreMultiple } from "@playground/ui";
import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";

/**
 * Multi-select filter — Radix Popover with a checkbox list.
 *
 * @figma https://www.figma.com/design/mVdElBMCLe9RLRJF9ayP5Z/BOMO?node-id=6577-28968
 */
const meta: Meta<typeof BoutonFiltreMultiple> = {
  component: BoutonFiltreMultiple,
  title: "Primitives/BoutonFiltreMultiple",
  tags: ["autodocs"],
  args: {
    label: "Traduit en",
    options: [
      { label: "Anglais", value: "en" },
      { label: "Arabe", value: "ar" },
      { label: "Ukrainien", value: "uk" },
    ],
    values: [],
    onChange: () => {},
  },
};

export default meta;
type Story = StoryObj<typeof meta>;

export const Inactif: Story = {};

/** One option: its label replaces the filter label */
export const UneSelection: Story = { args: { values: ["en"] } };

/** Several options: their count is shown next to the label */
export const PlusieursSelections: Story = { args: { values: ["en", "ar"] } };

export const Interactif: Story = {
  render: (args) => {
    const [values, setValues] = useState<string[]>([]);
    return (
      <BoutonFiltreMultiple {...args} values={values} onChange={setValues} />
    );
  },
};
