/**
 * Catalogue, activités et bar en NL et EN : /nl/catalogus, /en/catalogue,
 * /nl/activiteiten, /en/activities, le bar, et chaque fiche du catalogue dont
 * la fiche migrée est traduite (adresse = `legacyPath` de la traduction).
 * Une activité sans traduction n'a pas de page NL/EN : ses liens mènent au français.
 */
import { experienceText } from "../catalogue";
import { normalizePath, pathOf } from "../content";
import { siteData } from "../data";
import { STATIC_ROUTES, translatedEntries } from "../translations";
import type { LocalizedPage, RoutesOf } from "./types";

export const routes: RoutesOf = async (locale) => {
  const pages = (await translatedEntries("pages", locale)).filter((t) => !t.source.data.draft);
  const pageOf = (frPath: string) => pages.find((t) => pathOf(t.source) === frPath)?.entry;
  const out: LocalizedPage[] = [];

  // Le listing existe même sans page éditoriale traduite : la vue a ses propres titres.
  out.push({ path: STATIC_ROUTES["/catalogue"][locale], view: "Catalogue", props: { entry: pageOf("/catalogue") } });

  const activites = pageOf("/activites");
  if (activites) out.push({ path: STATIC_ROUTES["/activites"][locale], view: "Activites", props: { entry: activites } });

  const bar = pageOf("/le-bar-des-4-sources");
  if (bar) {
    out.push({
      path: STATIC_ROUTES["/le-bar-des-4-sources"][locale],
      view: "LeBar",
      props: { entry: bar, frPath: "/le-bar-des-4-sources" },
    });
  }

  // Deux fiches françaises peuvent avoir reçu la même adresse traduite (une fiche
  // retirée et celle qui la remplace) : la fiche active la garde, l'autre n'a
  // pas de version dans la langue.
  const { experiences } = await siteData();
  const fiches = experiences
    .filter((x) => x.path.startsWith("/catalogue/"))
    .sort((a, b) => Number(a.archived === true) - Number(b.archived === true));
  const taken = new Set<string>();
  for (const experience of fiches) {
    const text = await experienceText(experience, locale);
    if (!text?.translation) continue;
    const path = normalizePath(text.href);
    if (taken.has(path)) {
      console.warn(`[i18n] ${path} : déjà prise par une autre fiche, ${experience.path} n'a pas de version ${locale}.`);
      continue;
    }
    taken.add(path);
    out.push({ path, view: "CatalogueFiche", props: { experience } });
  }
  return out;
};
