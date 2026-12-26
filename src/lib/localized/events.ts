/**
 * Agenda et événements en néerlandais et en anglais : /nl/agenda, /en/calendar,
 * /nl/evenementen, /en/events, et la fiche traduite de chaque événement À VENIR
 * qui a sa traduction (src/translations/<langue>/evenements/), à l'adresse de
 * son `legacyPath` traduit. Un événement passé, ou sans traduction, n'existe
 * qu'en français. Les fichiers .ics restent français (src/pages/agenda.ics.ts).
 */
import { getCollection, type CollectionEntry } from "astro:content";
import { siteData } from "../data";
import { normalizePath, pathOf, visible } from "../content";
import { isPastEvent } from "../events";
import type { Locale } from "../i18n";
import { STATIC_ROUTES, translatedEntries } from "../translations";
import type { LocalizedPage, RoutesOf } from "./types";

/**
 * La page éditoriale d'une route à fichier dédié (/agenda, /evenements) dans
 * la langue : la française, ou sa traduction fusionnée. Elle donne titre,
 * description et image ; `undefined` sans page (ou sans traduction).
 */
export async function pageEntryOf(frPath: string, locale: Locale): Promise<CollectionEntry<"pages"> | undefined> {
  if (locale === "fr") return visible(await getCollection("pages")).find((p) => pathOf(p) === frPath);
  const t = (await translatedEntries("pages", locale)).find((x) => pathOf(x.source) === frPath && !x.source.data.draft);
  return t?.entry;
}

/** La traduction d'une fiche événement, par l'id de sa fiche migrée française. */
export async function eventTranslations(locale: Exclude<Locale, "fr">) {
  const out = new Map<string, CollectionEntry<"evenements">>();
  for (const t of await translatedEntries("evenements", locale)) {
    if (t.entry.data.draft || t.source.data.draft) continue;
    out.set(t.source.id, t.entry);
  }
  return out;
}

export const routes: RoutesOf = async (locale) => {
  const pages: LocalizedPage[] = [
    { path: STATIC_ROUTES["/agenda"]![locale], view: "Agenda", props: {} },
    { path: STATIC_ROUTES["/evenements"]![locale], view: "EventsIndex", props: {} },
  ];
  const [{ events }, translations] = await Promise.all([siteData(), eventTranslations(locale)]);
  for (const event of events) {
    // Même périmètre que src/pages/evenements/[slug].astro, à venir seulement.
    if (!event.path.startsWith("/evenements/") || !event.legacyId || isPastEvent(event)) continue;
    const translation = translations.get(event.legacyId);
    if (!translation) continue;
    pages.push({
      path: normalizePath(translation.data.legacyPath),
      view: "EventPage",
      props: { event, translation },
    });
  }
  return pages;
};
