/**
 * Langues du site (demande de Michael, 2026-11-30 : FR, NL et EN).
 *
 * Le français reste la langue par défaut, à la racine et aux URLs du site
 * historique — elles sont un contrat (migration/urls.txt). Le néerlandais vit
 * sous /nl/, l'anglais sous /en/, avec des adresses traduites.
 *
 * Ce module ne lit aucune collection : il dit la langue d'un chemin et donne
 * les libellés de l'interface. La correspondance entre une page française et
 * ses traductions est dans `src/lib/translations.ts`.
 */

export const LOCALES = ["fr", "nl", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "fr";
/** Langues traduites (préfixées), dans l'ordre du sélecteur. */
export const TRANSLATED: readonly Exclude<Locale, "fr">[] = ["nl", "en"];

/** Valeur d'attribut `lang` / hreflang. Le NL visé est celui de Flandre. */
export const HTML_LANG: Record<Locale, string> = { fr: "fr", nl: "nl-BE", en: "en" };
export const OG_LOCALE: Record<Locale, string> = { fr: "fr_BE", nl: "nl_BE", en: "en_GB" };
/** Nom de chaque langue dans sa propre langue (sélecteur). */
export const LOCALE_NAME: Record<Locale, string> = { fr: "Français", nl: "Nederlands", en: "English" };

export function isLocale(value: string | undefined): value is Locale {
  return (LOCALES as readonly string[]).includes(value ?? "");
}

/** Langue d'un chemin : son premier segment s'il est `nl` ou `en`, sinon le français. */
export function localeOf(path: string): Locale {
  const first = path.split("/")[1];
  return first === "nl" || first === "en" ? first : DEFAULT_LOCALE;
}

/**
 * Les libellés d'un composant dans la langue de la page. Chaque composant porte
 * ses propres libellés, dans les trois langues, à côté de leur usage :
 *
 *   const t = pick(Astro.locals.locale, {
 *     fr: { close: "Fermer" }, nl: { close: "Sluiten" }, en: { close: "Close" },
 *   });
 *
 * Le type impose les mêmes clés aux trois langues.
 */
export function pick<T>(locale: Locale, labels: { fr: T; nl: NoInfer<T>; en: NoInfer<T> }): T {
  return labels[locale];
}

/** Un libellé dans les trois langues (navigation, données). */
export type Localized = Record<Locale, string>;

/** Remplace `{nom}` dans un libellé. */
export function fill(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in values ? String(values[k]) : m));
}
