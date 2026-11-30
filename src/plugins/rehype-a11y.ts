/**
 * Accessibilité du Markdown migré (ISC-18) :
 *  - ordre des titres : le premier titre du corps devient un `h2` (le `h1` vit
 *    dans le gabarit) et aucun saut de niveau n'est laissé (h2 → h4 devient h2 → h3),
 *    parce que Notion servait ses « chapeaux » en `####` ;
 *  - tout `<iframe>` sans `title` en reçoit un (les widgets météo/billetterie
 *    hérités du site actuel n'en ont pas).
 *
 * Le titre ajouté suit la langue du fichier : une traduction vit sous
 * `src/translations/<nl|en>/` ; tout autre fichier est français.
 */
import type { Root } from "hast";

interface Node {
  type: string;
  tagName?: string;
  properties?: Record<string, unknown>;
  children?: Node[];
}

function walk(node: Node, fn: (n: Node) => void): void {
  fn(node);
  for (const child of node.children ?? []) walk(child, fn);
}

/** Titre donné à une iframe qui n'en a pas, dans la langue du fichier. */
const EMBED_TITLE = { fr: "Contenu intégré", nl: "Ingesloten inhoud", en: "Embedded content" } as const;

/** Le fichier traité (VFile) : seul son chemin sert ici. */
export interface SourceFile {
  path?: string;
}

/** Langue d'un fichier Markdown, d'après son chemin. */
export function fileLocale(file: SourceFile | undefined): keyof typeof EMBED_TITLE {
  const m = (file?.path ?? "").replace(/\\/g, "/").match(/\/src\/translations\/(nl|en)\//);
  return (m?.[1] as "nl" | "en" | undefined) ?? "fr";
}

export default function rehypeA11y() {
  return (tree: Root, file?: SourceFile) => {
    const embedTitle = EMBED_TITLE[fileLocale(file)];
    const headings: Node[] = [];
    walk(tree as unknown as Node, (node) => {
      if (node.type !== "element" || !node.tagName) return;
      if (/^h[1-6]$/.test(node.tagName)) headings.push(node);
      if (node.tagName === "iframe") {
        const props = (node.properties ??= {});
        if (!props.title) props.title = embedTitle;
      }
    });

    // Tout le document remonte d'un même cran quand son plus haut titre est
    // plus bas que h2 : des `###` frères restent frères (tous h2), au lieu
    // d'un premier titre promu seul et plus gros que ses voisins.
    const top = Math.min(...headings.map((h) => Number(h.tagName![1])));
    const shift = Number.isFinite(top) && top > 2 ? top - 2 : 0;

    let previous = 1;
    for (const heading of headings) {
      const original = Number(heading.tagName![1]) - shift;
      let level = Math.max(2, original);
      if (level > previous + 1) level = previous + 1;
      heading.tagName = `h${level}`;
      previous = level;
    }
  };
}
