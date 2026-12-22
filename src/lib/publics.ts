/**
 * Les publics des 4 Sources (Michael, 2026-10-22) : à qui s'adresse une
 * activité du catalogue.
 *
 * La donnée vient du champ Notion « Public(s)-cible(s) » des fiches migrées
 * (`properties`), qui mêle plusieurs libellés pour un même public : les
 * « Mises au vert », le « Team building » et les « Collectifs/Assoc' » sont
 * tous des entreprises et associations. Les futurs mariés n'ont pas
 * d'activité étiquetée : ils n'ont pas de filtre.
 */

import type { Locale, Localized } from "./i18n";

export type PublicSlug = "familles" | "amis" | "jeunes" | "equipes";

export interface PublicDef {
  slug: PublicSlug;
  /** Libellé du filtre. */
  label: string;
  /** Titre de la section d'activités sur la page du public. */
  sectionTitle: string;
  /** Libellés Notion qui désignent ce public. */
  legacyLabels: string[];
}

export const PUBLICS: Record<PublicSlug, PublicDef> = {
  familles: { slug: "familles", label: "Familles", sectionTitle: "Les activités à faire en famille", legacyLabels: ["Familles"] },
  amis: { slug: "amis", label: "Entre amis", sectionTitle: "Les activités à faire entre amis", legacyLabels: ["Groupes d’amis"] },
  jeunes: { slug: "jeunes", label: "Écoles et jeunes", sectionTitle: "Les activités pour les écoles et les jeunes", legacyLabels: ["Groupes de jeunes"] },
  equipes: {
    slug: "equipes",
    label: "Entreprises et associations",
    sectionTitle: "Les activités pour les équipes",
    legacyLabels: ["Team building", "Mises au vert", "Collectifs/Assoc'", "Collègues"],
  },
};

/** Libellé du filtre et titre de section de chaque public, en NL et EN (le français est dans `PUBLICS`). */
const PUBLIC_I18N: Record<PublicSlug, Record<Exclude<Locale, "fr">, { label: string; sectionTitle: string }>> = {
  familles: {
    nl: { label: "Gezinnen", sectionTitle: "Activiteiten om met het gezin te doen" },
    en: { label: "Families", sectionTitle: "Activities to do as a family" },
  },
  amis: {
    nl: { label: "Met vrienden", sectionTitle: "Activiteiten om met vrienden te doen" },
    en: { label: "With friends", sectionTitle: "Activities to do with friends" },
  },
  jeunes: {
    nl: { label: "Scholen en jongeren", sectionTitle: "Activiteiten voor scholen en jongeren" },
    en: { label: "Schools and young people", sectionTitle: "Activities for schools and young people" },
  },
  equipes: {
    nl: { label: "Bedrijven en verenigingen", sectionTitle: "Activiteiten voor teams" },
    en: { label: "Companies and organisations", sectionTitle: "Activities for teams" },
  },
};

/** Le libellé du filtre d'un public, dans une langue. */
export function publicLabel(slug: PublicSlug, locale: Locale): string {
  return locale === "fr" ? PUBLICS[slug].label : PUBLIC_I18N[slug][locale].label;
}

/** Le titre de la section d'activités d'un public, dans une langue. */
export function publicSectionTitle(slug: PublicSlug, locale: Locale): string {
  return locale === "fr" ? PUBLICS[slug].sectionTitle : PUBLIC_I18N[slug][locale].sectionTitle;
}

export interface PagePublics {
  publics: PublicSlug[];
  /** Titre de la section quand la page réunit plusieurs publics, dans les trois langues. */
  title?: Localized;
  /** Les adresses françaises des seules fiches à montrer, quand la page n'en propose que certaines. */
  only?: readonly string[];
  /** Sans la ligne « nombre de personnes · prix » des cartes. */
  hideMeta?: boolean;
}

/**
 * Le ou les publics de chaque page par public, pour y lister leurs activités.
 * La page famille accueille aussi les groupes d'amis (Michael, 2026-10-23).
 */
export const PUBLICS_OF_PAGE: Record<string, PagePublics> = {
  "/sejours/en-famille-aux-4-sources": {
    publics: ["familles", "amis"],
    title: {
      fr: "Les activités à faire en famille ou entre amis",
      nl: "Activiteiten om met het gezin of met vrienden te doen",
      en: "Activities to do with family or friends",
    },
  },
  "/anniversaire": { publics: ["amis"] },
  "/sejours/retraites-scolaires": { publics: ["jeunes"] },
  // Seulement les activités que propose le formulaire des mises au vert (Michael, 2026-12-23).
  "/sejours/mises-au-vert": {
    publics: ["equipes"],
    only: [
      "/catalogue/temps-avec-le-troupeau-d-anes",
      "/catalogue/decouverte-du-projet-des-4-sources",
      "/catalogue/initiation-au-disc-golf",
    ],
    hideMeta: true,
  },
  "/un-team-building-aux-4-sources": { publics: ["equipes"] },
};

export function isPublic(value: string | undefined): value is PublicSlug {
  return value !== undefined && value in PUBLICS;
}

/** Les publics d'une fiche, lus dans ses propriétés migrées. */
export function publicsOf(properties: Record<string, string> | undefined): PublicSlug[] {
  const raw = properties?.["Public(s)-cible(s)"];
  if (!raw) return [];
  const labels = raw.split(",").map((s) => s.trim());
  return Object.values(PUBLICS)
    .filter((p) => p.legacyLabels.some((l) => labels.includes(l)))
    .map((p) => p.slug);
}
