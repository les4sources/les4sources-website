/**
 * Empreinte du texte français qu'une traduction rend (titre, titre SEO,
 * description, corps). Partagée par le build (src/lib/translations.ts) et par
 * `bun run i18n` (scripts/i18n.ts) : les deux doivent calculer la même.
 */
import { createHash } from "node:crypto";

export function sourceHash(entry: { body?: string; data: { title: string; description: string; seoTitle?: string } }): string {
  const text = [entry.data.title, entry.data.seoTitle ?? "", entry.data.description, (entry.body ?? "").trim()].join("\n\u0000\n");
  return createHash("sha256").update(text).digest("hex").slice(0, 12);
}
