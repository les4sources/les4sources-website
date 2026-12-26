/**
 * Pages traduites : correspondance entre une page française et ses versions
 * NL et EN, et fusion d'une traduction avec sa page source.
 *
 * Deux sources de correspondance :
 *  - les pages servies par un fichier dédié de `src/pages/` (accueil, agenda,
 *    séjours…) ont leurs adresses traduites ci-dessous, `STATIC_ROUTES` ;
 *  - toute autre page a sa traduction dans `src/translations/<langue>/<collection>/`,
 *    au même chemin relatif que le fichier français ; son `legacyPath` donne
 *    l'adresse traduite.
 *
 * Une page sans traduction n'existe qu'en français : un lien vers elle depuis
 * une page NL ou EN mène à la page française (`localize`).
 */
import { getCollection, type CollectionEntry } from "astro:content";
import { DEFAULT_LOCALE, TRANSLATED, type Locale } from "./i18n";
import { normalizePath } from "./content";

export type TranslatableCollection = "pages" | "evenements" | "catalogue" | "collectif" | "projets" | "hebergements";
type TranslationCollection = `${TranslatableCollection}_${Exclude<Locale, "fr">}`;

/**
 * Adresses traduites des pages à fichier dédié. Les fiches de ces sections
 * (événement, activité, membre, projet, hébergement) ont leur propre
 * `legacyPath` traduit, sous ces mêmes préfixes.
 */
export const STATIC_ROUTES: Record<string, Record<Exclude<Locale, "fr">, string>> = {
  "/": { nl: "/nl", en: "/en" },
  "/agenda": { nl: "/nl/agenda", en: "/en/calendar" },
  "/evenements": { nl: "/nl/evenementen", en: "/en/events" },
  "/catalogue": { nl: "/nl/catalogus", en: "/en/catalogue" },
  "/collectif": { nl: "/nl/collectief", en: "/en/collective" },
  "/projets": { nl: "/nl/projecten", en: "/en/projects" },
  "/sejours": { nl: "/nl/verblijven", en: "/en/stays" },
  "/activites": { nl: "/nl/activiteiten", en: "/en/activities" },
  "/le-bar-des-4-sources": { nl: "/nl/de-bar-van-les-4-sources", en: "/en/the-4-sources-bar" },
};

export { sourceHash } from "./source-hash";
import { isPastEvent } from "./events";

const datesOf = (d: { start?: Date; end?: Date }) => ({ start: d.start?.toISOString(), end: d.end?.toISOString() });
import { sourceHash } from "./source-hash";

export interface Translated<C extends TranslatableCollection> {
  /** La page française, telle quelle. */
  source: CollectionEntry<C>;
  /**
   * L'entrée à afficher : données françaises recouvertes par la traduction,
   * corps et id de la traduction (c'est elle que `render()` rend).
   */
  entry: CollectionEntry<C>;
  /** Le français a changé depuis la traduction. */
  stale: boolean;
}

const cache = new Map<string, Promise<unknown>>();
function memo<T>(key: string, fn: () => Promise<T>): Promise<T> {
  if (!cache.has(key)) cache.set(key, fn());
  return cache.get(key) as Promise<T>;
}

/** Les traductions d'une collection dans une langue, fusionnées avec leur source. */
export function translatedEntries<C extends TranslatableCollection>(
  collection: C,
  locale: Exclude<Locale, "fr">,
): Promise<Translated<C>[]> {
  return memo(`${collection}:${locale}`, async () => {
    const [sources, translations] = await Promise.all([
      getCollection(collection),
      getCollection(`${collection}_${locale}` as TranslationCollection),
    ]);
    const byId = new Map(sources.map((s) => [s.id, s]));
    const out: Translated<C>[] = [];
    for (const t of translations) {
      const source = byId.get(t.id) as CollectionEntry<C> | undefined;
      if (!source) {
        console.warn(`[i18n] ${collection}_${locale}/${t.id} : aucune page française de même chemin, traduction ignorée.`);
        continue;
      }
      const tdata = Object.fromEntries(Object.entries(t.data).filter(([k, v]) => v !== undefined && k !== "source"));
      const entry = {
        ...t,
        data: {
          ...source.data,
          ...tdata,
          // Les propriétés traduites recouvrent les françaises clé par clé.
          properties: { ...(source.data as { properties?: Record<string, string> }).properties, ...(t.data.properties ?? {}) },
          // Une description fabriquée en français l'est aussi traduite.
          generatedDescription: (source.data as { generatedDescription?: boolean }).generatedDescription ?? false,
        },
      } as unknown as CollectionEntry<C>;
      out.push({ source, entry, stale: t.data.source !== sourceHash(source as never) });
    }
    return out;
  });
}

/**
 * Les entrées d'une collection dans une langue : les françaises telles quelles,
 * ou seulement celles qui ont une traduction.
 */
export async function localizedEntries<C extends TranslatableCollection>(
  collection: C,
  locale: Locale,
): Promise<CollectionEntry<C>[]> {
  if (locale === DEFAULT_LOCALE) return getCollection(collection);
  return (await translatedEntries(collection, locale as Exclude<Locale, "fr">)).map((t) => t.entry);
}

export interface RouteMap {
  /** Chemin français → chemins traduits existants. */
  alternates: Map<string, Partial<Record<Locale, string>>>;
  /** Tout chemin (FR, NL ou EN) → son chemin français. */
  toFrench: Map<string, string>;
}

/** Toutes les correspondances du site, calculées une fois par build. */
export function routeMap(): Promise<RouteMap> {
  return memo("routes", async () => {
    const alternates = new Map<string, Partial<Record<Locale, string>>>();
    const toFrench = new Map<string, string>();
    const add = (fr: string, locale: Locale, path: string) => {
      const f = normalizePath(fr);
      const p = normalizePath(path);
      alternates.set(f, { ...alternates.get(f), fr: f, [locale]: p });
      toFrench.set(p, f);
      toFrench.set(f, f);
    };
    for (const [fr, paths] of Object.entries(STATIC_ROUTES)) {
      for (const locale of TRANSLATED) add(fr, locale, paths[locale]);
    }
    const collections: TranslatableCollection[] = ["pages", "evenements", "catalogue", "collectif", "projets", "hebergements"];
    for (const locale of TRANSLATED) {
      for (const c of collections) {
        for (const t of await translatedEntries(c, locale)) {
          // Une page à fichier dédié (accueil, agenda…) garde l'adresse de STATIC_ROUTES.
          if (t.entry.data.draft || normalizePath(t.source.data.legacyPath) in STATIC_ROUTES) continue;
          // Un événement passé n'a pas de version NL/EN (src/lib/localized/events.ts) : ses liens restent au français.
          if (c === "evenements" && isPastEvent(datesOf(t.source.data as { start?: Date; end?: Date }))) continue;
          add(t.source.data.legacyPath, locale, t.entry.data.legacyPath);
        }
      }
    }
    return { alternates, toFrench };
  });
}

/**
 * Le chemin d'une page dans une langue, à partir de son chemin français. Sans
 * traduction, la page française. Une ancre (`/#pour-qui`) est conservée.
 */
export function localize(routes: RouteMap, frPath: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE || /^[a-z]+:/i.test(frPath)) return frPath;
  const [path, hash] = frPath.split("#", 2) as [string, string | undefined];
  const target = routes.alternates.get(normalizePath(path || "/"))?.[locale] ?? path;
  return hash !== undefined ? `${target}#${hash}` : target;
}

/** Les versions d'une page (quelle que soit sa langue) : `{ fr, nl?, en? }`. */
export function alternatesOf(routes: RouteMap, path: string): Partial<Record<Locale, string>> {
  const fr = routes.toFrench.get(normalizePath(path));
  if (!fr) return {};
  return routes.alternates.get(fr) ?? { fr };
}

/** Pour un composant : `const href = await localizer(Astro.locals.locale)` puis `href("/sejours/tarifs")`. */
export async function localizer(locale: Locale): Promise<(frPath: string) => string> {
  const routes = await routeMap();
  return (frPath: string) => localize(routes, frPath, locale);
}

/** Le chemin français d'une page, quelle que soit sa langue (une page sans équivalent : elle-même). */
export async function frenchPathOf(path: string): Promise<string> {
  const routes = await routeMap();
  return routes.toFrench.get(normalizePath(path)) ?? normalizePath(path);
}
