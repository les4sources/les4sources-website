import { defineMiddleware } from "astro:middleware";
import { dedupeLead } from "@lib/html-tidy";
import { typesetHtml } from "@lib/typo";
import { localeOf, type Locale } from "@lib/i18n";
import { localizeTallyUrl } from "@lib/forms";
import { localize, routeMap, type RouteMap } from "@lib/translations";

/**
 * Chaque page connaît sa langue (`Astro.locals.locale`), tirée de son chemin :
 * /nl/… et /en/… sont traduites, tout le reste est en français.
 *
 * Chaque page HTML française passe par la typographie française (src/lib/typo.ts)
 * avant d'être écrite dans dist/ : une seule règle pour tout le texte du site,
 * qu'il vienne du contenu migré, de Claudy ou d'un gabarit. Les pages NL et EN
 * n'ont pas d'espace avant « ; ! ? » : elles n'y passent pas ; leurs liens
 * internes, eux, sont traduits (`localizeLinks`). Le chapeau n'est jamais
 * répété par le premier paragraphe du texte (src/lib/html-tidy.ts). Les
 * autres réponses (agenda.ics, llms.txt…) ne sont pas touchées.
 */
export const onRequest = defineMiddleware(async (context, next) => {
  const locale = localeOf(context.url.pathname);
  context.locals.locale = locale;
  const response = await next();
  if (!response.headers.get("content-type")?.includes("text/html")) return response;
  const html = dedupeLead(await response.text());
  const out = locale === "fr" ? typesetHtml(html) : localizeLinks(html, locale, await routeMap());
  return new Response(out, {
    status: response.status,
    statusText: response.statusText,
    headers: response.headers,
  });
});

/**
 * Dans une page NL ou EN, un lien vers une page française qui a sa traduction
 * mène à la traduction : le Markdown traduit garde les chemins français
 * (« [nos tarifs](/sejours/tarifs) »), le site les traduit ici, en un seul
 * endroit. Les liens du sélecteur de langue (`hreflang`) ne sont pas touchés.
 * Les formulaires Tally passent à leur copie dans la langue (src/lib/forms.ts).
 */
function localizeLinks(html: string, locale: Exclude<Locale, "fr">, routes: RouteMap): string {
  return html
    .replace(/<a\b[^>]*>/g, (tag) => {
      if (/\shreflang=/.test(tag)) return tag;
      return tag.replace(/(\shref=")(\/[^"]*)"/, (m, attr: string, href: string) => {
        if (href.startsWith("//") || localeOf(href) !== "fr") return m;
        return `${attr}${localize(routes, href, locale)}"`;
      });
    })
    .replace(/https:\/\/tally\.so\/(?:embed|r)\/[A-Za-z0-9]+/g, (url) => localizeTallyUrl(url, locale));
}
