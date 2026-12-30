import { TAG_LABELS, Tag, type TagStatus } from "@playground/ui";
import { RiGovernmentLine } from "@playground/ui/icons";
import type { Meta, StoryObj } from "@storybook/react";
import { expect, fn } from "storybook/test";

const FIGMA_URL =
  "https://www.figma.com/design/mVdElBMCLe9RLRJF9ayP5Z/Wireframes_RCO?node-id=1256-5829";

/**
 * Statut workflow d'une fiche : publication et traitement éditorial.
 *
 * Pour les résultats d'arbitrage (conforme/non conforme) → Conformite.
 *
 * @figma https://www.figma.com/design/mVdElBMCLe9RLRJF9ayP5Z/Wireframes_RCO?node-id=1256-5829
 */
const meta = {
  title: "Primitives/Tag",
  component: Tag,
  parameters: {
    layout: "centered",
    design: {
      type: "figma",
      url: FIGMA_URL,
    },
  },
  tags: ["autodocs"],
  args: {
    status: "a-traiter",
  },
  argTypes: {
    status: {
      control: "inline-radio",
      options: [
        "a-traiter",
        "a-statuer",
        "en-cours",
        "archive",

        "a-relire",
        "publie",
        "na",
      ] satisfies TagStatus[],
    },
  },
} satisfies Meta<typeof Tag>;

export default meta;
type Story = StoryObj<typeof meta>;

// ─────────────────────────────────────────────────────────────────────────────
// Tous les statuts
// ─────────────────────────────────────────────────────────────────────────────

export const TousLesStatuts: Story = {
  name: "Tous les statuts",
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Tag status="a-traiter" />
      <Tag status="a-statuer" />
      <Tag status="en-cours" />
      <Tag status="archive" />
      <Tag status="a-relire" />
      <Tag status="publie" />
      <Tag status="na" />
    </div>
  ),
};

// ─────────────────────────────────────────────────────────────────────────────
// Variants individuels
// ─────────────────────────────────────────────────────────────────────────────

/** Fiche en attente d'action — étape initiale après import */
export const ATraiter: Story = {
  name: "À traiter",
  args: { status: "a-traiter" },
  play: async ({ canvas }) => {
    await expect(canvas.getByText("À traiter")).toBeInTheDocument();
  },
};

/** Needs a decision from the editorial team before processing */
export const AStatuer: Story = {
  name: "À statuer",
  args: { status: "a-statuer" },
};

/** Fiche ouverte par un éditeur */
export const EnCours: Story = {
  name: "En cours",
  args: { status: "en-cours" },
};

/** Fiche retirée de la liste active, conservée en historique */
export const Archive: Story = {
  name: "Archivé",
  args: { status: "archive" },
};

/** Fiche signalée pour relecture */
export const ARelire: Story = {
  name: "À relire",
  args: { status: "a-relire" },
};

/** Fiche visible sur refugies.info */
export const Publie: Story = {
  name: "Publié",
  args: { status: "publie" },
};

/** Aucun statut applicable — affiché comme tiret */
export const NA: Story = {
  name: "NA (vide)",
  args: { status: "na" },
};

// ─────────────────────────────────────────────────────────────────────────────
// Valeur sélectionnée (retirable)
// ─────────────────────────────────────────────────────────────────────────────

const SELECTED_FIGMA_URL =
  "https://www.figma.com/design/JYHSDjSDp1g1D5NxFGs5ox8r/Interfaces-Front?node-id=38426-271491";

/**
 * Valeur choisie dans un champ de recherche : le tag remplace le champ,
 * la croix le retire et fait réapparaître le champ.
 */
export const Selected: Story = {
  name: "Sélectionné (retirable)",
  parameters: { design: { type: "figma", url: SELECTED_FIGMA_URL } },
  args: {
    status: "selected",
    children: "Demander un titre de voyage",
    dismissLabel: "Retirer",
    onDismiss: fn(),
  },
};

export const SelectedWithDetail: Story = {
  name: "Sélectionné avec détail",
  args: {
    ...Selected.args,
    detail: "Ministère de l’Intérieur",
    detailIcon: RiGovernmentLine,
  },
};

export const SelectedLongLabel: Story = {
  name: "Sélectionné, titre long",
  args: {
    ...SelectedWithDetail.args,
    children:
      "Apprendre le français et être accompagné dans son projet professionnel",
    detail: "Paroles voyageuses",
  },
  decorators: [
    (Story) => (
      <div className="w-[360px]">
        <Story />
      </div>
    ),
  ],
};

/** Choix d'un filtre : un tag activable, plein avec une coche une fois choisi. */
export const Choice: Story = {
  name: "Choix (activable)",
  parameters: {
    design: {
      type: "figma",
      url: "https://www.figma.com/design/JYHSDjSDp1g1D5NxFGs5ox8r/Interfaces-Front?node-id=38795-188928",
    },
  },
  args: { status: "choice", children: "Démarches", onToggle: fn() },
  render: (args) => (
    <div className="flex flex-wrap items-center gap-2">
      <Tag {...args} pressed />
      <Tag {...args}>Dispositifs</Tag>
    </div>
  ),
};

// ─────────────────────────────────────────────────────────────────────────────
// Tableau de référence
// ─────────────────────────────────────────────────────────────────────────────

const ALL_STATUSES: TagStatus[] = [
  "a-traiter",
  "a-statuer",
  "en-cours",
  "archive",
  "a-relire",
  "publie",
  "na",
];

export const Reference: Story = {
  name: "Référence — tous les statuts",
  render: () => (
    <table className="border-collapse text-sm">
      <thead>
        <tr className="text-left text-xs text-gray-500 border-b">
          <th className="pb-2 pr-8 font-medium">Statut</th>
          <th className="pb-2 pr-8 font-medium">Tag</th>
          <th className="pb-2 font-medium">Prop</th>
        </tr>
      </thead>
      <tbody>
        {ALL_STATUSES.map((status) => (
          <tr key={status} className="border-b border-gray-100">
            <td className="py-2 pr-8 text-gray-600">{TAG_LABELS[status]}</td>
            <td className="py-2 pr-8">
              <Tag status={status} />
            </td>
            <td className="py-2 font-mono text-xs text-gray-400">
              status="{status}"
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  ),
};
