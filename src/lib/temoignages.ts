import { getCollection, type CollectionEntry } from "astro:content";
import type { Locale } from "./i18n";

export type Temoignage = CollectionEntry<"temoignages">["data"] & { id: string };

/** Tous les témoignages, du plus récent (dans la newsletter) au plus ancien. */
export async function allTemoignages(): Promise<Temoignage[]> {
  const entries = await getCollection("temoignages");
  return entries
    .map((e) => ({ id: e.id, ...e.data }))
    .sort((a, b) => b.newsletter.month.localeCompare(a.newsletter.month));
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
 * La citation dans une langue : sa traduction (`quote_nl`, `quote_en`) si elle
 * existe, sinon le texte d'origine — `fallback` le dit, pour qu'une citation
 * restée en français garde son `lang` dans une page NL/EN.
 */
export function quoteIn(t: Temoignage, locale: Locale): { text: string; fallback: boolean } {
  if (locale === "fr") return { text: t.quote, fallback: false };
  const translation = locale === "nl" ? t.quote_nl : t.quote_en;
  return translation ? { text: translation, fallback: false } : { text: t.quote, fallback: true };
}
