/**
 * Toutes les pages d'une langue traduite (NL, EN), pour les routes
 * `src/pages/nl/[...path].astro` et `src/pages/en/[...path].astro`.
 *
 * Chaque domaine du site (pages éditoriales, accueil, séjours, événements,
 * catalogue…) a son module dans `src/lib/localized/`, qui dit quelles pages
 * existent dans la langue et quelle vue de `src/views/` les rend. Une page
 * française sans traduction n'a pas de version NL/EN : ses liens mènent au
 * français (src/lib/translations.ts).
 */
import type { Locale } from "./i18n";
import type { LocalizedPage, RoutesOf } from "./localized/types";

const MODULES = import.meta.glob<{ routes: RoutesOf }>("./localized/*.ts", { eager: true });

export async function localizedRoutes(locale: Exclude<Locale, "fr">) {
  const pages: LocalizedPage[] = (
    await Promise.all(Object.values(MODULES).filter((m) => typeof m.routes === "function").map((m) => m.routes(locale)))
  ).flat();
  const prefix = `/${locale}`;
  const seen = new Map<string, string>();
  for (const p of pages) {
    if (p.path !== prefix && !p.path.startsWith(`${prefix}/`)) throw new Error(`[i18n] ${p.path} n'est pas sous ${prefix}/`);
    if (seen.has(p.path)) throw new Error(`[i18n] ${p.path} est produite deux fois (${seen.get(p.path)} et ${p.view})`);
    seen.set(p.path, p.view);
  }
  return pages.map((p) => ({
    // L'accueil de la langue (« /nl ») a un chemin vide.
    params: { path: p.path === prefix ? undefined : p.path.slice(prefix.length + 1) },
    props: { view: p.view, props: p.props },
  }));
}
