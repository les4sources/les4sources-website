/**
 * Collectif et projets traduits : les hubs (/nl/collectief, /en/collective,
 * /nl/projecten, /en/projects) et les fiches des membres et des projets qui ont
 * une traduction. Une fiche sans traduction n'a pas de version NL/EN.
 */
import { pathOf } from "../content";
import { STATIC_ROUTES, translatedEntries } from "../translations";
import type { LocalizedPage, RoutesOf } from "./types";

export const routes: RoutesOf = async (locale) => {
  const [pages, members, projets] = await Promise.all([
    translatedEntries("pages", locale),
    translatedEntries("collectif", locale),
    translatedEntries("projets", locale),
  ]);
  // La page migrée qui coiffe un hub, traduite ; sans traduction, le hub garde ses libellés de repli.
  const hub = (frPath: string) =>
    pages.find((t) => !t.source.data.draft && pathOf(t.source) === frPath)?.entry;

  const out: LocalizedPage[] = [
    { path: STATIC_ROUTES["/collectif"]![locale], view: "CollectifIndex", props: { entry: hub("/collectif") } },
    { path: STATIC_ROUTES["/projets"]![locale], view: "ProjetsIndex", props: { entry: hub("/projets") } },
  ];
  for (const t of members.filter((m) => !m.source.data.draft)) {
    out.push({ path: pathOf(t.entry), view: "CollectifMember", props: { entry: t.entry } });
  }
  for (const t of projets.filter((p) => !p.source.data.draft)) {
    out.push({ path: pathOf(t.entry), view: "ProjetDetail", props: { entry: t.entry, frPath: pathOf(t.source) } });
  }
  return out;
};
