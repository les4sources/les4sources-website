/**
 * Questions fréquentes lues dans le corps Markdown d'une page, pour le JSON-LD
 * `FAQPage`. Le texte reste écrit une seule fois, dans la page : une section
 * dont le titre contient « Questions fréquentes », puis une question par
 * sous-titre et sa réponse en dessous, jusqu'au titre suivant de même niveau
 * que la section (ou plus haut).
 */

export interface FaqItem {
  q: string;
  a: string;
}

const HEADING = /^(#{2,6})\s+(.*)$/;

/** Markdown d'une réponse → texte brut d'une ligne (liens, gras, HTML retirés). */
function plain(md: string): string {
  return md
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/^\s*>\s?/gm, "")
    .replace(/^\s*[-*]\s+/gm, "")
    .replace(/[*_`]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Titre d'une question : sans emoji de fin ni ancre Markdown. */
function cleanTitle(t: string): string {
  return plain(t).replace(/\s*\{#[^}]*\}\s*$/, "").trim();
}

export function faqFromMarkdown(body: string | undefined): FaqItem[] {
  if (!body) return [];
  const lines = body.split("\n");
  const start = lines.findIndex((l) => {
    const m = HEADING.exec(l);
    return m !== null && /questions fréquentes/i.test(m[2] ?? "");
  });
  if (start < 0) return [];
  const level = (HEADING.exec(lines[start] ?? "")?.[1] ?? "##").length;

  const items: FaqItem[] = [];
  let current: { q: string; lines: string[] } | undefined;
  const flush = () => {
    if (!current) return;
    const a = plain(current.lines.join("\n"));
    if (current.q && a) items.push({ q: current.q, a });
    current = undefined;
  };

  for (const line of lines.slice(start + 1)) {
    const m = HEADING.exec(line);
    if (m) {
      const depth = (m[1] ?? "").length;
      if (depth <= level) break;
      flush();
      current = { q: cleanTitle(m[2] ?? ""), lines: [] };
    } else if (current) {
      current.lines.push(line);
    }
  }
  flush();
  return items;
}
