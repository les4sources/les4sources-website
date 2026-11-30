/**
 * Les événements et activités tels que les cartes du site les consomment.
 *
 * `siteData()` fusionne Claudy et le contenu migré, mais ne porte pas l'image
 * locale optimisée d'une fiche migrée (elle vit dans la collection, en
 * `ImageMetadata`). On la rattache ici, une fois, par l'id de l'entrée migrée.
 *
 * En néerlandais et en anglais (`eventItems("nl")`…), un élément dont la fiche
 * migrée a sa traduction (même id) prend le titre, la description et l'adresse
 * de la traduction ; sans traduction, il garde son texte français et son lien
 * vers la page française (un événement passé aussi : il n'a pas de version
 * NL/EN). Les dates et les thématiques des pôles suivent la langue. `frPath`
 * garde toujours le chemin français, celui par lequel on désigne un élément.
 */
import { getCollection } from "astro:content";
import type { Locale } from "@lib/i18n";
import { translatedEntries } from "@lib/translations";
import type { ImageMetadata } from "astro";
import { currentYearBrussels, expiresAt, formatDateRange } from "@lib/content";
import { siteData } from "@lib/data";
import { eventPole, isPastEvent } from "@lib/events";
import { isPole, POLE_SLUGS, POLES, poleCategory, type PoleSlug } from "@lib/poles";
import { claudyImage, type RemoteImage } from "@lib/remote-image";
import { cardTitle, displayDescription } from "@lib/text";

export interface EventItem {
  /** Titre tel qu'une carte l'affiche : sans « COMPLET ! » (le badge le dit), emoji de tête espacé. */
  title: string;
  /** Adresse de la fiche dans la langue (la française quand elle n'a pas de traduction). */
  path: string;
  /** Chemin français de la fiche. */
  frPath?: string;
  /** Date déjà formatée (« samedi 6 septembre », l'année seulement si ce n'est pas celle en cours). */
  dateLabel?: string;
  start?: string;
  end?: string;
  /** Instant ISO après lequel la carte n'est plus « à venir » (garde côté navigateur). */
  until?: string;
  pole: PoleSlug;
  /** Thématiques de l'événement, découpées (« Ressourcement, Artisanat »). */
  categories: string[];
  /** Complet — jamais pour un événement passé : sa carte ne dit pas « complet ». */
  soldOut: boolean;
  cover?: ImageMetadata | RemoteImage;
}

export interface ActivityItem {
  title: string;
  /** Adresse de la fiche dans la langue (la française quand elle n'a pas de traduction). */
  path: string;
  /** Chemin français de la fiche. */
  frPath?: string;
  /** Emoji de la fiche (« 🐎 »), affiché devant le titre. */
  icon?: string;
  /** Taille de groupe (« 3 à 8 personnes »). */
  participants?: string;
  description?: string;
  pole: PoleSlug;
  cover?: ImageMetadata | RemoteImage;
}

const splitCategories = (value?: string): string[] =>
  (value ?? "")
    .split(/\s*,\s*/)
    .map((c) => c.trim())
    .filter(Boolean);

/** Un titre qui crie « COMPLET » l'est. */
const isSoldOut = (title: string): boolean => /complet/i.test(title);

/** « VOLZET! » / « FULL! » d'un titre traduit : le badge de la carte le dit déjà. */
const stripTranslatedSoldOut = (title: string): string =>
  title.replace(/\(?\b(?:VOLZET|FULL)\b\)?\s*!?/g, " ").replace(/\s+/g, " ").trim();

/** « 3 à 8 personnes », « Jusqu'à 15 personnes », « À partir de 6 personnes ». */
export function participantsOf(min?: number, max?: number, locale: Locale = "fr"): string | undefined {
  const t = {
    fr: { range: "{min} à {max} personnes", exact: "{n} personnes", upTo: "Jusqu'à {n} personnes", from: "À partir de {n} personnes" },
    nl: { range: "{min} tot {max} personen", exact: "{n} personen", upTo: "Tot {n} personen", from: "Vanaf {n} personen" },
    en: { range: "{min} to {max} people", exact: "{n} people", upTo: "Up to {n} people", from: "From {n} people" },
  }[locale];
  const put = (tpl: string, v: Record<string, number>) => tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k]));
  if (min && max) return min === max ? put(t.exact, { n: max }) : put(t.range, { min, max });
  if (max) return put(t.upTo, { n: max });
  if (min) return put(t.from, { n: min });
  return undefined;
}

/** Une thématique française (« Artisanat ») dans la langue, quand c'est celle d'un pôle. */
function categoryIn(category: string, locale: Locale): string {
  if (locale === "fr") return category;
  const slug = POLE_SLUGS.find((p) => POLES[p].category.toLowerCase() === category.toLowerCase());
  return slug ? poleCategory(slug, locale) : category;
}

/** Les traductions d'une collection par id de l'entrée française (rien en français). */
async function twinsOf(collection: "evenements" | "catalogue", locale: Locale) {
  const out = new Map<string, { title: string; description?: string; path: string; generatedDescription?: boolean }>();
  if (locale === "fr") return out;
  for (const t of await translatedEntries(collection, locale)) {
    const d = t.entry.data as { title: string; description?: string; legacyPath: string; draft?: boolean; generatedDescription?: boolean };
    if (d.draft) continue;
    out.set(t.source.id, { title: d.title, description: d.description, path: d.legacyPath, generatedDescription: d.generatedDescription });
  }
  return out;
}

/** Largeurs des variantes d'une photo de carte (380 px affichés au plus, écrans denses compris). */
const CARD_WIDTHS = [400, 640, 960];

const cachedEvents = new Map<Locale, Promise<EventItem[]>>();
const cachedActivities = new Map<Locale, Promise<ActivityItem[]>>();

async function buildEvents(locale: Locale): Promise<EventItem[]> {
  const [{ events }, entries, twins] = await Promise.all([siteData(), getCollection("evenements"), twinsOf("evenements", locale)]);
  const covers = new Map<string, ImageMetadata>();
  for (const entry of entries) {
    const cover = (entry.data as { cover?: ImageMetadata }).cover;
    if (cover) covers.set(entry.id, cover);
  }

  const currentYear = currentYearBrussels();
  // Une fiche retirée du programme reste servie à son URL, jamais listée.
  return Promise.all(events.filter((e) => e.archived !== true).map(async (e) => {
    const titledSoldOut = isSoldOut(e.title);
    // Le pôle de la fiche, sinon celui de sa thématique (Environnement → nature…).
    const pole: PoleSlug = eventPole(e);
    // L'image publiée dans Claudy l'emporte : c'est celle que l'éditrice a choisie.
    const remote = e.source === "claudy" ? await claudyImage(e.image?.url, CARD_WIDTHS) : undefined;
    // Un événement passé n'a pas de version traduite : il reste en français.
    const twin = e.legacyId && !isPastEvent(e) ? twins.get(e.legacyId) : undefined;
    return {
      title: twin
        ? cardTitle(titledSoldOut ? stripTranslatedSoldOut(twin.title) : twin.title, false)
        : cardTitle(e.title, titledSoldOut),
      path: twin?.path ?? e.path,
      frPath: e.path,
      dateLabel: formatDateRange(e.start, e.end, { currentYear, locale }),
      start: e.start,
      end: e.end,
      until: expiresAt(e),
      pole,
      // Un événement Claudy rattaché à un pôle se filtre sous le nom du pôle, comme
      // les fiches migrées — pas sous la catégorie interne de Claudy (« Parties »).
      categories:
        e.source === "claudy" && isPole(e.pole)
          ? [poleCategory(e.pole, locale)]
          : splitCategories(e.categoryName).map((c) => categoryIn(c, locale)),
      soldOut: titledSoldOut && !isPastEvent(e),
      cover: remote ?? (e.legacyId ? covers.get(e.legacyId) : undefined),
    };
  }));
}

async function buildActivities(locale: Locale): Promise<ActivityItem[]> {
  const [{ experiences }, entries, twins] = await Promise.all([siteData(), getCollection("catalogue"), twinsOf("catalogue", locale)]);
  const covers = new Map<string, ImageMetadata>();
  for (const entry of entries) {
    const cover = (entry.data as { cover?: ImageMetadata }).cover;
    if (cover) covers.set(entry.id, cover);
  }

  return Promise.all(experiences.map(async (x) => {
    const remote = x.source === "claudy" ? await claudyImage(x.image?.url, CARD_WIDTHS) : undefined;
    const twin = x.legacyId ? twins.get(x.legacyId) : undefined;
    return {
      title: twin?.title ?? x.title,
      path: twin?.path ?? x.path,
      frPath: x.path,
      icon: x.icon,
      participants: participantsOf(x.minParticipants, x.maxParticipants, locale),
      // Une description fabriquée au build sert au SEO, jamais d'accroche de carte.
      description: twin
        ? displayDescription(twin.description, x.generatedDescription || twin.generatedDescription)
        : displayDescription(x.description, x.generatedDescription),
      pole: isPole(x.pole) ? x.pole : "nature",
      cover: remote ?? (x.legacyId ? covers.get(x.legacyId) : undefined),
    };
  }));
}

/** Les événements dans une langue (le français par défaut). */
export function eventItems(locale: Locale = "fr"): Promise<EventItem[]> {
  let p = cachedEvents.get(locale);
  if (!p) cachedEvents.set(locale, (p = buildEvents(locale)));
  return p;
}

/** Les activités du catalogue dans une langue (le français par défaut). */
export function activityItems(locale: Locale = "fr"): Promise<ActivityItem[]> {
  let p = cachedActivities.get(locale);
  if (!p) cachedActivities.set(locale, (p = buildActivities(locale)));
  return p;
}

/**
 * Retrouve une activité par son chemin FRANÇAIS — les cartes de l'accueil sont
 * nommées par lien. Avec `locale`, l'activité dans cette langue.
 */
export async function activityByPath(path: string, locale: Locale = "fr"): Promise<ActivityItem | undefined> {
  const all = await activityItems(locale);
  const clean = path.replace(/\/+$/, "");
  return all.find((a) => (a.frPath ?? a.path).replace(/\/+$/, "") === clean);
}

/** Toutes les thématiques rencontrées, dédupliquées, dans l'ordre alphabétique. */
export function categoriesOf(events: EventItem[], locale: Locale = "fr"): string[] {
  const set = new Set<string>();
  for (const e of events) for (const c of e.categories) set.add(c);
  return [...set].sort((a, b) => a.localeCompare(b, locale));
}
