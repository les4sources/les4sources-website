/**
 * Outils des traductions (src/translations/<langue>/<collection>/…).
 *
 *   bun run i18n           liste les traductions périmées (le français a changé)
 *                          et les pages françaises sans traduction
 *   bun run i18n stamp     inscrit l'empreinte du français dans chaque traduction
 *                          marquée `source: "pending"` (après une traduction neuve)
 *   bun run i18n stamp <fichier…>  réinscrit l'empreinte de ces traductions
 *                          (après avoir mis une traduction périmée à jour)
 *
 * L'empreinte est celle de src/lib/source-hash.ts, la même que le build.
 */
import { Glob } from "bun";
import { parse } from "yaml";
import { sourceHash } from "../src/lib/source-hash";

const LOCALES = ["nl", "en"] as const;
const COLLECTIONS = ["pages", "evenements", "catalogue", "collectif", "projets", "hebergements"] as const;

interface Parsed {
  data: Record<string, unknown>;
  body: string;
  raw: string;
}

function parseFile(raw: string): Parsed {
  const m = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) return { data: {}, body: raw, raw };
  return { data: (parse(m[1]!) ?? {}) as Record<string, unknown>, body: m[2]!, raw };
}

async function frenchOf(locale: string, file: string): Promise<{ path: string; parsed: Parsed } | undefined> {
  const path = file.replace(`src/translations/${locale}/`, "src/content/");
  const f = Bun.file(path);
  if (!(await f.exists())) return undefined;
  return { path, parsed: parseFile(await f.text()) };
}

function hashOf(p: Parsed): string {
  return sourceHash({
    body: p.body,
    data: {
      title: String(p.data.title ?? ""),
      description: String(p.data.description ?? ""),
      seoTitle: p.data.seoTitle === undefined ? undefined : String(p.data.seoTitle),
    },
  });
}

async function translationFiles(): Promise<{ locale: string; file: string }[]> {
  const out: { locale: string; file: string }[] = [];
  for (const locale of LOCALES) {
    for await (const file of new Glob(`src/translations/${locale}/**/*.{md,mdx}`).scan(".")) out.push({ locale, file });
  }
  return out.sort((a, b) => a.file.localeCompare(b.file));
}

const [command, ...files] = process.argv.slice(2);

if (command === "stamp") {
  let n = 0;
  const targets = files.length > 0 ? files.map((file) => ({ locale: file.split("/")[2]!, file })) : await translationFiles();
  for (const { locale, file } of targets) {
    const raw = await Bun.file(file).text();
    if (files.length === 0 && !/^source:\s*"?pending"?\s*$/m.test(raw)) continue;
    const fr = await frenchOf(locale, file);
    if (!fr) {
      console.error(`✗ ${file} : pas de page française au même chemin`);
      continue;
    }
    const next = raw.replace(/^source:.*$/m, `source: "${hashOf(fr.parsed)}"`);
    if (next !== raw) {
      await Bun.write(file, next);
      n++;
    }
  }
  console.log(`${n} traduction(s) estampillée(s).`);
} else {
  const stale: string[] = [];
  const orphans: string[] = [];
  const translated = new Set<string>();
  for (const { locale, file } of await translationFiles()) {
    const fr = await frenchOf(locale, file);
    if (!fr) {
      orphans.push(file);
      continue;
    }
    translated.add(`${locale}:${fr.path}`);
    const source = String(parseFile(await Bun.file(file).text()).data.source ?? "");
    if (source !== hashOf(fr.parsed)) stale.push(`${file}  (français : ${fr.path})`);
  }
  const missing: string[] = [];
  for (const c of COLLECTIONS) {
    for await (const path of new Glob(`src/content/${c}/**/*.{md,mdx}`).scan(".")) {
      for (const locale of LOCALES) if (!translated.has(`${locale}:${path}`)) missing.push(`${locale}  ${path}`);
    }
  }
  console.log(`Traductions périmées : ${stale.length}`);
  for (const s of stale) console.log(`  périmée ${s}`);
  console.log(`Traductions sans page française : ${orphans.length}`);
  for (const s of orphans) console.log(`  orpheline ${s}`);
  console.log(`Pages françaises sans traduction : ${missing.length} (événements passés compris)`);
}
