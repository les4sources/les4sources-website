/**
 * Les cartes du catalogue d'activités, partagées par /catalogue et par les
 * pages par public (qui listent les activités de leur public), dans les trois
 * langues.
 */
import { getCollection } from "astro:content";
import type { CardItem } from "@components/ui/CardGrid.astro";
import { activityByPath } from "@components/home/events";
import { siteData } from "./data";
import { displayDescription } from "./text";
import { DEFAULT_LOCALE, type Locale } from "./i18n";
import { translatedEntries, type Translated } from "./translations";
import type { MergedExperience } from "./claudy";
import type { PublicSlug } from "./publics";

const participantsOf = (x: MergedExperience): string | undefined =>
  x.minParticipants && x.maxParticipants
    ? `${x.minParticipants} à ${x.maxParticipants} personnes`
    : x.maxParticipants
      ? `Jusqu'à ${x.maxParticipants} personnes`
      : x.minParticipants
        ? `À partir de ${x.minParticipants} personnes`
        : undefined;

/** La taille de groupe d'une carte, dans la langue (le français : `participantsOf`). */
export function participantsLabel(min: number | undefined, max: number | undefined, locale: Locale): string | undefined {
  if (locale === DEFAULT_LOCALE) return participantsOf({ minParticipants: min, maxParticipants: max } as MergedExperience);
  const t =
    locale === "nl"
      ? { range: (a: number, b: number) => `${a} tot ${b} personen`, upTo: (b: number) => `Tot ${b} personen`, from: (a: number) => `Vanaf ${a} personen` }
      : { range: (a: number, b: number) => `${a} to ${b} people`, upTo: (b: number) => `Up to ${b} people`, from: (a: number) => `From ${a} people` };
  if (min && max) return t.range(min, max);
  if (max) return t.upTo(max);
  if (min) return t.from(min);
  return undefined;
}

/**
 * Une durée venue de Claudy ou de la fiche migrée (« 1h à 2h ») : seule la forme
 * « Xh à Yh » se traduit ; tout autre texte reste tel quel (en français).
 */
export function durationLabel(text: string | undefined, locale: Locale): string | undefined {
  if (!text || locale === DEFAULT_LOCALE) return text;
  const m = /^(\d+)\s*h\s*à\s*(\d+)\s*h$/i.exec(text.trim());
  if (!m) return text;
  return locale === "nl" ? `${m[1]}u tot ${m[2]}u` : `${m[1]}h to ${m[2]}h`;
}

/**
 * Le tarif construit par `priceTextOf` (src/lib/claudy.ts) : seuls les mots
 * autour du montant se traduisent, le montant reste celui de Claudy.
 */
export function priceLabel(text: string | undefined, locale: Locale): string | undefined {
  if (!text || locale === DEFAULT_LOCALE) return text;
  const words =
    locale === "nl"
      ? { group: "per groep", person: "per persoon", flat: "Forfait" }
      : { group: "per group", person: "per person", flat: "Flat rate" };
  return text
    .replace(/ par groupe$/, ` ${words.group}`)
    .replace(/ par personne$/, ` ${words.person}`)
    .replace(/^Forfait /, `${words.flat} `);
}

/** Une activité telle qu'une page dans une langue la montre. */
export interface ExperienceText {
  title: string;
  seoTitle?: string;
  description: string;
  generatedDescription?: boolean;
  /** Son adresse dans la langue : la fiche traduite, sinon la fiche française. */
  href: string;
  /** La fiche migrée traduite, quand elle existe (NL/EN). */
  translation?: Translated<"catalogue">;
}

/**
 * Le texte d'une activité dans une langue. En NL/EN : la traduction de sa
 * fiche migrée (titre, description, adresse) ; sans traduction, une activité
 * née dans Claudy garde son texte français et mène à sa page française ; une
 * fiche migrée non traduite n'est pas montrée (`undefined`).
 */
export async function experienceText(x: MergedExperience, locale: Locale): Promise<ExperienceText | undefined> {
  if (locale === "fr") {
    return { title: x.title, seoTitle: x.seoTitle, description: x.description, generatedDescription: x.generatedDescription, href: x.path };
  }
  const translations = await translatedEntries("catalogue", locale);
  const t = x.legacyId ? translations.find((tr) => tr.source.id === x.legacyId) : undefined;
  if (t) {
    const d = t.entry.data;
    return {
      title: d.title,
      seoTitle: d.seoTitle,
      description: d.description,
      generatedDescription: d.generatedDescription,
      href: d.legacyPath,
      translation: t,
    };
  }
  if (x.source === "claudy") {
    return { title: x.title, seoTitle: x.seoTitle, description: x.description, generatedDescription: x.generatedDescription, href: x.path };
  }
  return undefined;
}

/** Les activités listées (hors fiches archivées), par ordre alphabétique. */
export async function listedExperiences(): Promise<MergedExperience[]> {
  const { experiences } = await siteData();
  return experiences
    .filter((x) => x.archived !== true)
    .sort((a, b) => a.title.localeCompare(b.title, "fr"));
}

/** Les activités listées montrables dans une langue, avec leur texte, par ordre alphabétique de la langue. */
export async function listedExperiencesIn(locale: Locale): Promise<{ x: MergedExperience; text: ExperienceText }[]> {
  const listed = await listedExperiences();
  const out: { x: MergedExperience; text: ExperienceText }[] = [];
  for (const x of listed) {
    const text = await experienceText(x, locale);
    if (text) out.push({ x, text });
  }
  if (locale !== DEFAULT_LOCALE) out.sort((a, b) => a.text.title.localeCompare(b.text.title, locale));
  return out;
}

/**
 * Les cartes des activités listées, éventuellement réduites à un ou plusieurs publics.
 * `only` : les adresses françaises des seules fiches à garder (ex. les activités
 * que propose le formulaire des mises au vert).
 */
export async function catalogueItems(
  publics?: PublicSlug[],
  locale: Locale = DEFAULT_LOCALE,
  only?: readonly string[],
): Promise<CardItem[]> {
  // Les couvertures des fiches migrées sont des images locales optimisées.
  const legacyCatalogue = await getCollection("catalogue");
  const coverById = new Map(legacyCatalogue.map((e) => [e.id, e.data.cover]));

  const listed = (await listedExperiencesIn(locale)).filter(
    ({ x }) => (!publics || x.publics.some((p) => publics.includes(p))) && (!only || only.includes(x.path)),
  );

  return Promise.all(
    listed.map(async ({ x, text }) => ({
      title: text.title,
      href: text.href,
      description: displayDescription(text.description, text.generatedDescription),
      eyebrow: durationLabel(x.duration, locale),
      meta:
        [participantsLabel(x.minParticipants, x.maxParticipants, locale), priceLabel(x.priceText, locale)]
          .filter(Boolean)
          .join(" · ") || undefined,
      icon: x.icon,
      pole: x.pole,
      publics: x.publics,
      // La photo de la carte : l'image Claudy rapatriée, sinon la couverture migrée.
      image:
        (await activityByPath(x.path))?.cover ?? (x.legacyId ? coverById.get(x.legacyId) : undefined),
    })),
  );
}
