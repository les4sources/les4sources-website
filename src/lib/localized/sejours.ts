/**
 * Séjours et hébergements traduits : le hub (/nl/verblijven, /en/stays, rendu
 * par `views/Sejours.astro`) et chaque page traduite de la collection
 * `hebergements` (gîtes, chambres, photos, biodiversité), à l'adresse de sa
 * traduction (`legacyPath`), rendue par `views/Hebergement.astro`.
 * La page « Nos hébergements » elle-même est une page éditoriale (pages.ts).
 */
import { pathOf, visible } from "../content";
import { STATIC_ROUTES, translatedEntries } from "../translations";
import type { LocalizedPage, RoutesOf } from "./types";

const BASE = "/sejours/hebergements-yvoir";

export const routes: RoutesOf = async (locale) => {
  const out: LocalizedPage[] = [];

  const hub = (await translatedEntries("pages", locale)).find((t) => pathOf(t.source) === "/sejours");
  if (hub && !hub.source.data.draft) {
    out.push({ path: STATIC_ROUTES["/sejours"][locale], view: "Sejours", props: { entry: hub.entry } });
  }

  for (const t of await translatedEntries("hebergements", locale)) {
    if (visible([t.source]).length === 0) continue;
    const frPath = pathOf(t.source);
    if (!frPath.startsWith(`${BASE}/`)) continue;
    out.push({ path: pathOf(t.entry), view: "Hebergement", props: { entry: t.entry, frPath } });
  }
  return out;
};
