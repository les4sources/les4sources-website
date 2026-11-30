/**
 * Navigation du site — source de vérité en code.
 *
 * Jusqu'à la revue de l'accueil (2026-09-08), la navigation était la copie
 * conforme de `migration/nav.json` (crawl du site Super.so). L'en-tête garde
 * les six liens du site historique (sauf « Salles », devenu « Pour qui ? ») ; le pied de page est réorganisé pour
 * couvrir les pages que l'ancien site n'atteignait que par sa grappe de liens
 * (événements, catalogue, carte de balades, biodiversité, coworking,
 * newsletter, collectif). `migration/nav.json` reste la trace du crawl, il
 * n'est plus lu.
 *
 * Les URLs sont un contrat : chaque chemin ci-dessous figure dans
 * `migration/urls.txt`. Aucun chemin n'est inventé ni renommé.
 */
import { site, type SocialLink } from "./site";
import type { Locale, Localized } from "./i18n";
import { localize, type RouteMap } from "./translations";

/** Un lien tel qu'il est rendu : libellé dans la langue de la page, chemin traduit. */
export interface NavLink {
  label: string;
  /** Chemin absolu, sans slash final (ex. "/sejours/tarifs") — ou URL complète si `external`. */
  path: string;
  /** Lien hors site (Claudy) : rendu avec `rel="noopener"`. */
  external?: boolean;
}

export interface NavGroup {
  title: string;
  links: NavLink[];
}

/** Lien source : libellé dans les trois langues, chemin français. */
interface SourceLink {
  label: Localized;
  path: string;
  external?: boolean;
}

interface SourceGroup {
  title: Localized;
  links: SourceLink[];
}

function resolveLink(l: SourceLink, locale: Locale, routes: RouteMap): NavLink {
  return { label: l.label[locale], path: l.external ? l.path : localize(routes, l.path, locale), external: l.external };
}

function resolveGroup(g: SourceGroup, locale: Locale, routes: RouteMap): NavGroup {
  return { title: g.title[locale], links: g.links.map((l) => resolveLink(l, locale, routes)) };
}

/**
 * Navigation principale (en-tête) — six entrées. « Pour qui ? » remplace
 * « Salles » (Michael, 2026-10-22) : il mène au bandeau des publics de
 * l’accueil ; les salles restent sous Séjours.
 */
const PRIMARY: SourceLink[] = [
  { label: { fr: "Agenda", nl: "Agenda", en: "Calendar" }, path: "/agenda" },
  { label: { fr: "Séjours", nl: "Verblijven", en: "Stays" }, path: "/sejours" },
  { label: { fr: "Pour qui ?", nl: "Voor wie?", en: "Who is it for?" }, path: "/#pour-qui" },
  { label: { fr: "Activités", nl: "Activiteiten", en: "Activities" }, path: "/activites" },
  { label: { fr: "Projets", nl: "Projecten", en: "Projects" }, path: "/projets" },
  { label: { fr: "À propos", nl: "Over ons", en: "About" }, path: "/a-propos" },
];

/**
 * Appel à l'action de l'en-tête : la demande de réservation dans Claudy
 * (décision de Michael, 2026-09-08 — le bouton jaune envoyait vers le bar).
 */
const HEADER_CTA = { label: { fr: "Réserver", nl: "Reserveren", en: "Book" }, href: site.reservationUrl } as const;

export function headerCta(locale: Locale): { label: string; href: string } {
  return { label: HEADER_CTA.label[locale], href: HEADER_CTA.href };
}

/** Pied de page — quatre groupes, tous les chemins existent sur le site. */
const FOOTER: SourceGroup[] = [
  {
    title: { fr: "Séjours", nl: "Verblijven", en: "Stays" },
    links: [
      { label: { fr: "Séjours et locations", nl: "Verblijven en verhuur", en: "Stays and rentals" }, path: "/sejours" },
      { label: { fr: "Hébergements", nl: "Logies", en: "Accommodation" }, path: "/sejours/hebergements-yvoir" },
      { label: { fr: "Salles et cuisine", nl: "Zalen en keuken", en: "Venues and kitchen" }, path: "/sejours/salles" },
      { label: { fr: "Bivouac et vans", nl: "Bivak en campers", en: "Bivouac and vans" }, path: "/sejours/bivouac" },
      { label: { fr: "Tarifs", nl: "Tarieven", en: "Rates" }, path: "/sejours/tarifs" },
      { label: { fr: "Bons cadeaux", nl: "Cadeaubonnen", en: "Gift vouchers" }, path: "/bons-cadeaux" },
      { label: { fr: "Disponibilités", nl: "Beschikbaarheid", en: "Availability" }, path: "/sejours/disponibilites" },
      { label: { fr: "Espace client", nl: "Klantenzone", en: "Customer area" }, path: site.portalUrl, external: true },
    ],
  },
  {
    title: { fr: "Pour qui ?", nl: "Voor wie?", en: "Who is it for?" },
    links: [
      { label: { fr: "Offrir un bon cadeau", nl: "Een cadeaubon geven", en: "Give a gift voucher" }, path: "/bons-cadeaux" },
      { label: { fr: "Mariages champêtres", nl: "Landelijke bruiloften", en: "Country weddings" }, path: "/mariage-champetre" },
      { label: { fr: "Anniversaires", nl: "Verjaardagen", en: "Birthday parties" }, path: "/anniversaire" },
      { label: { fr: "En famille ou entre amis", nl: "Met familie of vrienden", en: "With family or friends" }, path: "/sejours/en-famille-aux-4-sources" },
      { label: { fr: "Retraites scolaires", nl: "Schoolverblijven", en: "School trips" }, path: "/sejours/retraites-scolaires" },
      { label: { fr: "Stages et formations", nl: "Workshops en opleidingen", en: "Workshops and training" }, path: "/organiser-un-stage" },
      { label: { fr: "Mises au vert", nl: "Offsites in het groen", en: "Green offsites" }, path: "/sejours/mises-au-vert" },
      { label: { fr: "Team buildings", nl: "Teambuildings", en: "Team building" }, path: "/un-team-building-aux-4-sources" },
      { label: { fr: "Bivouac et vans", nl: "Bivak en campers", en: "Bivouac and vans" }, path: "/sejours/bivouac" },
      { label: { fr: "Coworking", nl: "Coworking", en: "Coworking" }, path: "/coworking" },
      { label: { fr: "Retraites de travail", nl: "Werkretraites", en: "Work retreats" }, path: "/sejours/retraite-de-travail" },
    ],
  },
  {
    title: { fr: "Découvrir", nl: "Ontdekken", en: "Discover" },
    links: [
      { label: { fr: "Agenda", nl: "Agenda", en: "Calendar" }, path: "/agenda" },
      { label: { fr: "Événements", nl: "Evenementen", en: "Events" }, path: "/evenements" },
      { label: { fr: "Activités", nl: "Activiteiten", en: "Activities" }, path: "/activites" },
      { label: { fr: "Catalogue des activités", nl: "Activiteitencatalogus", en: "Activity catalogue" }, path: "/catalogue" },
      { label: { fr: "Nos projets", nl: "Onze projecten", en: "Our projects" }, path: "/projets" },
      { label: { fr: "Le Bar des 4 Sources", nl: "De bar van Les 4 Sources", en: "The 4 Sources Bar" }, path: "/le-bar-des-4-sources" },
      { label: { fr: "Carte de balades", nl: "Wandelkaart", en: "Walking map" }, path: "/carte-de-balades-vallee-du-bocq" },
      { label: { fr: "Biodiversité", nl: "Biodiversiteit", en: "Biodiversity" }, path: "/biodiversite" },
    ],
  },
  {
    title: { fr: "À propos", nl: "Over ons", en: "About" },
    links: [
      { label: { fr: "Raison d'être", nl: "Waarom we bestaan", en: "Our purpose" }, path: "/a-propos/notre-projet" },
      { label: { fr: "Notre collectif", nl: "Ons collectief", en: "Our collective" }, path: "/notre-collectif" },
      { label: { fr: "Nous soutenir", nl: "Steun ons", en: "Support us" }, path: "/nous-soutenir" },
      { label: { fr: "Newsletter", nl: "Nieuwsbrief", en: "Newsletter" }, path: "/newsletter" },
      { label: { fr: "Accès et adresse", nl: "Bereikbaarheid en adres", en: "Getting here" }, path: "/a-propos/acces-ahinvaux" },
      { label: { fr: "Contact", nl: "Contact", en: "Contact" }, path: "/contact" },
    ],
  },
];

export function primaryNav(locale: Locale, routes: RouteMap): NavLink[] {
  return PRIMARY.map((l) => resolveLink(l, locale, routes));
}

export function footerGroups(locale: Locale, routes: RouteMap): NavGroup[] {
  return FOOTER.map((g) => resolveGroup(g, locale, routes));
}

/** Réseaux sociaux : uniquement ceux réellement liés depuis le site (jamais inventés). */
export function socials(): SocialLink[] {
  return [...site.socials];
}

/**
 * Menus de section : sur ordinateur, les pages d'une section affichent les
 * autres pages de la même section dans une colonne qui suit le défilement
 * (demande de Michael, 2026-10-02 : la moitié droite de l'écran restait vide).
 * Les libellés sont les titres de la page hub (`/a-propos`).
 */
const SECTIONS: SourceGroup[] = [
  {
    title: { fr: "À propos", nl: "Over ons", en: "About" },
    links: [
      { label: { fr: "À propos des 4 Sources", nl: "Over Les 4 Sources", en: "About Les 4 Sources" }, path: "/a-propos" },
      { label: { fr: "Accéder aux 4 Sources", nl: "Naar Les 4 Sources komen", en: "Getting to Les 4 Sources" }, path: "/a-propos/acces-ahinvaux" },
      { label: { fr: "Raison d’être du projet", nl: "Waarom het project bestaat", en: "Why the project exists" }, path: "/a-propos/notre-projet" },
      { label: { fr: "Soutenir Les 4 Sources", nl: "Les 4 Sources steunen", en: "Support Les 4 Sources" }, path: "/nous-soutenir" },
      { label: { fr: "Notre collectif", nl: "Ons collectief", en: "Our collective" }, path: "/notre-collectif" },
      { label: { fr: "Les animaux", nl: "De dieren", en: "The animals" }, path: "/a-propos/les-animaux-des-4-sources" },
      { label: { fr: "Dans la presse", nl: "In de pers", en: "In the press" }, path: "/a-propos/les-4-sources-dans-la-presse" },
      { label: { fr: "Un tiers-lieu nourricier", nl: "Een voedende ontmoetingsplek", en: "A place that feeds people" }, path: "/a-propos/jardin-foret-et-verger" },
      { label: { fr: "Le Domaine d’Ahinvaux", nl: "Het Domaine d’Ahinvaux", en: "The Domaine d’Ahinvaux" }, path: "/a-propos/domaine-d-ahinvaux" },
    ],
  },
];

/** La section d'une page (hors page hub, qui liste déjà toute la section). */
export function sectionOf(frPath: string, locale: Locale, routes: RouteMap): NavGroup | undefined {
  const clean = frPath.replace(/\/+$/, "") || "/";
  const group = SECTIONS.find((s) => s.links.slice(1).some((l) => l.path === clean));
  return group && resolveGroup(group, locale, routes);
}
