import { getCollection, type CollectionEntry } from "astro:content";
import type { Locale } from "./i18n";

export type Temoignage = CollectionEntry<"temoignages">["data"] & { id: string };

/** Clé de tri : le mois de la newsletter, sinon l'année du livre d'or, sinon rien (en dernier). */
const when = (t: Temoignage) => t.newsletter?.month ?? (t.livreDor?.year ? `${t.livreDor.year}-00` : "");

/** Tous les témoignages, du plus récent au plus ancien. */
export async function allTemoignages(): Promise<Temoignage[]> {
  const entries = await getCollection("temoignages");
  return entries.map((e) => ({ id: e.id, ...e.data })).sort((a, b) => when(b).localeCompare(when(a)));
}

const clean = (path: string) => path.replace(/\/+$/, "") || "/";

/** Les témoignages à afficher sur une page, d'après son legacyPath (français). */
export async function temoignagesFor(path: string): Promise<Temoignage[]> {
  const at = clean(path);
  return (await allTemoignages()).filter((t) => t.pages.some((p) => clean(p) === at));
}

/** La sélection de la page d'accueil. */
export async function homeTemoignages(): Promise<Temoignage[]> {
  return (await allTemoignages()).filter((t) => t.home);
}

/**
 * La citation dans une langue : le texte d'origine quand il est déjà dans
 * cette langue, sinon sa traduction (`quote_nl`, `quote_en`) si elle existe,
 * sinon le texte d'origine. `lang` est la langue du texte rendu, pour qu'une
 * citation restée en VO garde son `lang` dans la page.
 */
export function quoteIn(t: Temoignage, locale: Locale): { text: string; lang: Locale } {
  if (locale === t.lang || locale === "fr") return { text: t.quote, lang: t.lang };
  const translation = locale === "nl" ? t.quote_nl : t.quote_en;
  return translation ? { text: translation, lang: locale } : { text: t.quote, lang: t.lang };
}
