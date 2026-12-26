/** Pages éditoriales (collection `pages`) traduites, rendues par `views/ContentPage.astro`. */
import { pathOf } from "../content";
import { isReservedPath } from "../routes";
import { translatedEntries } from "../translations";
import type { RoutesOf } from "./types";

export const routes: RoutesOf = async (locale) =>
  (await translatedEntries("pages", locale))
    .filter((t) => !t.source.data.draft && !isReservedPath(pathOf(t.source)))
    .map((t) => ({ path: pathOf(t.entry), view: "ContentPage", props: { entry: t.entry, frPath: pathOf(t.source) } }));
