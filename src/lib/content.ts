/**
 * Aides de lecture des collections.
 *
 * Le pivot est `legacyPath` : la route d'une entrée est TOUJOURS son chemin
 * d'origine, jamais son nom de fichier. Ces aides évitent que chaque page
 * refasse la manipulation de chaîne à sa manière.
 */

/** Toute entrée de collection porte au minimum ces champs. */
export interface PathedEntry {
  id: string;
  data: {
    legacyPath: string;
    draft?: boolean;
    archived?: boolean;
    start?: Date;
  };
}

/** Normalise un chemin : slash de tête garanti, pas de slash final (sauf "/"). */
export function normalizePath(path: string): string {
  const withLead = path.startsWith("/") ? path : `/${path}`;
  return withLead.replace(/\/+$/, "") || "/";
}

/** Chemin public d'une entrée — son `legacyPath`, normalisé. */
export function pathOf(entry: PathedEntry): string {
  return normalizePath(entry.data.legacyPath);
}

/** Retrouve une entrée par son chemin d'origine. */
export function byPath<T extends PathedEntry>(collection: T[], path: string): T | undefined {
  const target = normalizePath(path);
  return collection.find((e) => pathOf(e) === target);
}

/** Retire les brouillons. Les entrées archivées restent servies (URL préservée). */
export function visible<T extends PathedEntry>(entries: T[]): T[] {
  return entries.filter((e) => e.data.draft !== true);
}

/** Retire les brouillons ET les archives — pour les listings. */
export function listable<T extends PathedEntry>(entries: T[]): T[] {
  return entries.filter((e) => e.data.draft !== true && e.data.archived !== true);
}

/**
 * Aujourd'hui à minuit, heure de Bruxelles, en instant UTC. Un événement du jour
 * compte comme « à venir » jusqu'à la fin de sa journée locale.
 */
export function startOfTodayBrussels(now: Date = new Date()): Date {
  // `en-CA` donne un YYYY-MM-DD ; on lit la date civile telle qu'elle est à Bruxelles.
  const civil = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Brussels",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
  // Minuit local ≈ 22:00 ou 23:00 UTC la veille ; on reste volontairement à minuit
  // UTC, ce qui suffit au tri à-venir/passé à l'échelle de la journée.
  return new Date(`${civil}T00:00:00Z`);
}

interface Datable {
  start?: string | Date;
  end?: string | Date;
}

function instant(value: string | Date | undefined): number | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.getTime();
}

function startInstant(item: Datable): number | null {
  return instant(item.start);
}

/**
 * Dernier instant où l'événement a lieu : sa fin si elle est connue, sinon son
 * début. Un stage « du 8 au 10 octobre » reste à venir tant qu'il se déroule.
 */
function lastInstant(item: Datable): number | null {
  const start = startInstant(item);
  const end = instant(item.end);
  return end !== null && start !== null && end > start ? end : start;
}

/**
 * Fin de la dernière journée civile (Bruxelles) d'un événement, en ISO — la
 * date au-delà de laquelle le navigateur retire la carte d'une liste « à
 * venir » construite il y a quelques jours (voir `data-until`, BaseLayout).
 * Minuit UTC du lendemain : une à deux heures de grâce après minuit à Bruxelles.
 */
export function expiresAt(item: Datable): string | undefined {
  const last = lastInstant(item);
  if (last === null) return undefined;
  const civil = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Brussels",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date(last));
  const next = new Date(`${civil}T00:00:00Z`);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString();
}

/** Événements à venir ou en cours (date absente = considéré à venir), du plus proche au plus lointain. */
export function upcomingEvents<T extends Datable>(events: T[], now: Date = new Date()): T[] {
  const floor = startOfTodayBrussels(now).getTime();
  return events
    .filter((e) => {
      const t = lastInstant(e);
      return t === null || t >= floor;
    })
    .sort((a, b) => (startInstant(a) ?? Infinity) - (startInstant(b) ?? Infinity));
}

/**
 * Événements datés des `months` prochains mois calendaires, aujourd'hui inclus,
 * du plus proche au plus lointain — c'est la fenêtre de l'accueil. Une fiche
 * sans date ne peut pas s'y placer : elle reste servie à son URL et dans
 * l'agenda, jamais dans ce ruban.
 */
export function upcomingEventsWithin<T extends Datable>(
  events: T[],
  months = 2,
  now: Date = new Date(),
): T[] {
  const floor = startOfTodayBrussels(now);
  const ceiling = new Date(floor);
  ceiling.setUTCMonth(ceiling.getUTCMonth() + months);
  const min = floor.getTime();
  const max = ceiling.getTime();
  return events
    .filter((e) => {
      const t = startInstant(e);
      const last = lastInstant(e);
      return t !== null && last !== null && last >= min && t < max;
    })
    .sort((a, b) => (startInstant(a) ?? 0) - (startInstant(b) ?? 0));
}

/** Événements passés, du plus récent au plus ancien. */
export function pastEvents<T extends Datable>(events: T[], now: Date = new Date()): T[] {
  const floor = startOfTodayBrussels(now).getTime();
  return events
    .filter((e) => {
      const t = lastInstant(e);
      return t !== null && t < floor;
    })
    .sort((a, b) => (startInstant(b) ?? 0) - (startInstant(a) ?? 0));
}

/* ─────────────────────────── Dates FR, NL, EN ───────────────────────────
 * Français : « samedi 12 septembre 2026 » (minuscules, pas de zéro de tête),
 * les heures « 18h30 » — cf. design/README.md. Néerlandais (Flandre) :
 * « zaterdag 12 september 2026 », « 18.30 u ». Anglais (britannique) :
 * « Saturday 12 September 2026 », « 18:30 ». La langue se passe en option
 * (`{ locale }`), le français par défaut.
 *
 * Les libellés sont écrits ici plutôt que délégués à `Intl` avec la locale
 * `fr-BE` : le build a déjà rendu des dates en anglais faute de données de
 * locale complètes dans l'exécutable. Seul le découpage civil (quel jour,
 * quelle heure à Bruxelles) passe par `Intl`, qui n'a besoin d'aucune donnée
 * de langue pour cela.
 */

const TZ = "Europe/Brussels";

type DateLocale = "fr" | "nl" | "en";

const WEEKDAYS_BY: Record<DateLocale, readonly string[]> = {
  fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"],
  nl: ["zondag", "maandag", "dinsdag", "woensdag", "donderdag", "vrijdag", "zaterdag"],
  en: ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
};

const MONTHS_BY: Record<DateLocale, readonly string[]> = {
  nl: ["januari", "februari", "maart", "april", "mei", "juni", "juli", "augustus", "september", "oktober", "november", "december"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
  fr: [] as string[],
};

const MONTHS_FR = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
] as const;
MONTHS_BY.fr = MONTHS_FR;

interface CivilDate {
  year: number;
  /** 1–12 */
  month: number;
  day: number;
  /** 0 = dimanche */
  weekday: number;
  hour: number;
  minute: number;
}

const CIVIL = new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function toDate(value: string | Date | undefined): Date | undefined {
  if (!value) return undefined;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? undefined : d;
}

/** Découpe un instant en date civile bruxelloise (sans dépendre d'une locale). */
function civil(d: Date): CivilDate {
  const part: Record<string, string> = {};
  for (const p of CIVIL.formatToParts(d)) part[p.type] = p.value;
  const year = Number(part.year);
  const month = Number(part.month);
  const day = Number(part.day);
  return {
    year,
    month,
    day,
    // Jour de la semaine calculé, pas traduit : pure arithmétique de calendrier.
    weekday: new Date(Date.UTC(year, month - 1, day)).getUTCDay(),
    hour: Number(part.hour),
    minute: Number(part.minute),
  };
}

const sameDay = (a: CivilDate, b: CivilDate) =>
  a.year === b.year && a.month === b.month && a.day === b.day;

/**
 * Options d'affichage : `currentYear` fait taire l'année quand c'est celle en
 * cours (« samedi 12 septembre », comme le veut la charte) — les cartes
 * l'utilisent, les fiches et le JSON-LD gardent la date complète.
 */
export interface DateFormatOptions {
  currentYear?: number;
  /** Langue du libellé ; français par défaut. */
  locale?: DateLocale;
}

const weekdays = (o?: { locale?: DateLocale }) => WEEKDAYS_BY[o?.locale ?? "fr"];
const months = (o?: { locale?: DateLocale }) => MONTHS_BY[o?.locale ?? "fr"];

/** Année civile (Bruxelles) d'un instant — pour grouper ou pour taire l'année en cours. */
export function yearOf(value: string | Date | undefined): number | undefined {
  const d = toDate(value);
  return d ? civil(d).year : undefined;
}

/** L'année en cours à Bruxelles, au moment du build. */
export function currentYearBrussels(now: Date = new Date()): number {
  return civil(now).year;
}

const yearSuffix = (year: number, opts?: DateFormatOptions) =>
  opts?.currentYear === year ? "" : ` ${year}`;

/** Date lisible en français, ex. « samedi 12 septembre 2026 ». */
export function formatDate(
  value: string | Date | undefined,
  opts?: DateFormatOptions,
): string | undefined {
  const d = toDate(value);
  if (!d) return undefined;
  const c = civil(d);
  return `${weekdays(opts)[c.weekday]} ${c.day} ${months(opts)[c.month - 1]}${yearSuffix(c.year, opts)}`;
}

/** Date courte, sans le jour de la semaine : « 12 septembre 2026 ». */
export function formatDateShort(value: string | Date | undefined, opts?: { locale?: DateLocale }): string | undefined {
  const d = toDate(value);
  if (!d) return undefined;
  const c = civil(d);
  return `${c.day} ${months(opts)[c.month - 1]} ${c.year}`;
}

/**
 * Période lisible : une seule date quand la fin manque ou tombe le même jour,
 * sinon « du 3 au 5 octobre 2026 » — le mois et l'année ne sont répétés que
 * lorsqu'ils changent.
 */
export function formatDateRange(
  start: string | Date | undefined,
  end?: string | Date | undefined,
  opts?: DateFormatOptions,
): string | undefined {
  const from = toDate(start);
  if (!from) return undefined;
  const to = toDate(end);
  if (!to) return formatDate(from, opts);
  const a = civil(from);
  const b = civil(to);
  if (sameDay(a, b)) return formatDate(from, opts);
  const M = months(opts);
  // « du 3 au 5 octobre » · « van 3 tot 5 oktober » · « 3 to 5 October »
  const [pre, mid] = ({ fr: ["du ", " au "], nl: ["van ", " tot "], en: ["", " to "] } as const)[opts?.locale ?? "fr"];

  if (a.year !== b.year) {
    return `${pre}${a.day} ${M[a.month - 1]} ${a.year}${mid}${b.day} ${M[b.month - 1]} ${b.year}`;
  }
  if (a.month !== b.month) {
    return `${pre}${a.day} ${M[a.month - 1]}${mid}${b.day} ${M[b.month - 1]}${yearSuffix(b.year, opts)}`;
  }
  return `${pre}${a.day}${mid}${b.day} ${M[a.month - 1]}${yearSuffix(a.year, opts)}`;
}

/**
 * Heure lisible, ex. « 18h30 » (« 18h » à l'heure pile).
 * Minuit vaut « pas d'heure connue » : les fiches sans horaire sont datées à
 * 00:00, afficher « 0h » inventerait une information.
 */
export function formatTime(value: string | Date | undefined, opts?: { locale?: DateLocale }): string | undefined {
  const d = toDate(value);
  if (!d) return undefined;
  const c = civil(d);
  if (c.hour === 0 && c.minute === 0) return undefined;
  const mm = String(c.minute).padStart(2, "0");
  if (opts?.locale === "nl") return `${c.hour}.${mm} u`;
  if (opts?.locale === "en") return `${c.hour}:${mm}`;
  return c.minute === 0 ? `${c.hour}h` : `${c.hour}h${mm}`;
}
