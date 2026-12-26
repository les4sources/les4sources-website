/** L'accueil traduit (/nl, /en), rendu par `views/Home.astro` avec la traduction de `pages/index.md`. */
import { translatedEntries } from "../translations";
import { STATIC_ROUTES } from "../translations";
import type { RoutesOf } from "./types";

export const routes: RoutesOf = async (locale) => {
  const home = (await translatedEntries("pages", locale)).find((t) => t.source.id === "index");
  // Sans traduction de l'accueil, pas de page : jamais un accueil français sous /nl.
  if (!home || home.entry.data.draft) return [];
  return [{ path: STATIC_ROUTES["/"]![locale], view: "Home", props: { entry: home.entry } }];
};
