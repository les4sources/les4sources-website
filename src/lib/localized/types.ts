import type { Locale } from "../i18n";

/**
 * Une page traduite : son adresse complète (« /en/stays/rates »), la vue de
 * `src/views/` qui la rend (nom de fichier sans `.astro`) et les props de cette vue.
 */
export interface LocalizedPage {
  path: string;
  view: string;
  props: Record<string, unknown>;
}

/** Chaque module de `src/lib/localized/` exporte `routes`, les pages traduites de son domaine. */
export type RoutesOf = (locale: Exclude<Locale, "fr">) => Promise<LocalizedPage[]>;
