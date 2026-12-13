#!/usr/bin/env bun
/**
 * Garde-fou SEO/GEO — tourne sur le `dist/` produit par `astro build`.
 * Français à la racine, néerlandais sous /nl/, anglais sous /en/.
 *
 * Sort en code 1 dès qu'une ERREUR est trouvée. Les AVERTISSEMENTS s'affichent
 * sans bloquer — on vise quand même zéro.
 *
 * Recettes :
 *  - <title> présent, unique, ≤ 60 caractères
 *  - meta description présente, unique, 50–160 caractères
 *  - <link rel="canonical"> présent
 *  - exactement un <h1> par page
 *  - chaque <img> porte un attribut alt
 *  - chaque bloc JSON-LD est du JSON valide
 *  - aucune trace de l'ancien hébergement (images.spr.so, super.so, notion.site)
 *  - aucun faux contenu (lorem, placeholder)
 *  - liens internes : voir la note sur la fenêtre de migration plus bas
 *  - langues : `<html lang>` conforme au chemin, hreflang réciproques vers des
 *    pages qui existent, ancres (#…) d'une page NL/EN présentes sur la page
 *  - traductions périmées (le français a changé depuis) : avertissement, jamais
 *    bloquant — E publie le français sans attendre les traductions
 *
 * Usage : `astro build && bun run scripts/seo-check.ts`
 */
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";

const DIST = "dist";
const URLS_FILE = "migration/urls.txt";
const TITLE_MAX = 60;
const DESC_MIN = 50;
const DESC_MAX = 160;

/**
 * Hôtes interdits dans dist/ : l'ancien hébergement (hotlink oublié) et le
 * stockage d'images de Claudy — ses images sont rapatriées au build
 * (src/lib/remote-image.ts), jamais servies depuis Claudy.
 */
const FORBIDDEN_HOSTS = ["images.spr.so", "super.so", "notion.site", "app.les4sources.be/rails", "app.les4sources.be/uploads"];
/**
 * Marqueurs de contenu bidon : le site ne doit contenir que du vrai texte.
 * « email protected » est l'obfuscation Cloudflare de l'ancien site, aspirée à
 * la migration à la place d'une vraie adresse : un lien mort.
 */
const FORBIDDEN_WORDS = ["lorem ipsum", "placeholder", "email protected"];

type Issue = { page: string; msg: string };
const errors: Issue[] = [];
const warnings: Issue[] = [];
const err = (page: string, msg: string) => errors.push({ page, msg });
const warn = (page: string, msg: string) => warnings.push({ page, msg });

async function walk(dir: string): Promise<string[]> {
  const out: string[] = [];
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const full = join(dir, e.name);
    if (e.isDirectory()) out.push(...(await walk(full)));
    else out.push(full);
  }
  return out;
}

function decode(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&#x27;/gi, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .trim();
}

/** dist/sejours/tarifs/index.html → /sejours/tarifs ; dist/index.html → / */
function pagePath(file: string): string {
  const p = file
    .slice(DIST.length)
    .replace(/\\/g, "/")
    .replace(/\/index\.html$/, "")
    .replace(/\.html$/, "");
  return p === "" ? "/" : p;
}
function assetPath(file: string): string {
  return file.slice(DIST.length).replace(/\\/g, "/");
}

const all = await walk(DIST).catch(() => {
  console.error(`❌ Dossier "${DIST}" introuvable. Lance d'abord \`astro build\`.`);
  process.exit(1);
});

const htmlFiles = all.filter((f) => f.endsWith(".html"));
const pages = new Set(htmlFiles.map(pagePath));
const assets = new Set(all.filter((f) => !f.endsWith(".html")).map(assetPath));

/**
 * Les 209 URLs du site actuel sont un contrat. Tant que la migration du contenu
 * n'est pas terminée, la navigation pointe légitimement vers des pages qui
 * n'existent PAS ENCORE dans dist/ : ce n'est pas une faute de frappe, c'est un
 * chantier en cours — donc un avertissement. Un lien vers un chemin ABSENT de
 * urls.txt, lui, est une vraie erreur (typo ou URL inventée). Quand dist/
 * atteint la parité avec urls.txt, le contrôle redevient strict de lui-même.
 */
const contractedUrls = new Set(
  (await readFile(URLS_FILE, "utf8").catch(() => ""))
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l.startsWith("/")),
);
const migrationComplete = contractedUrls.size > 0 && [...contractedUrls].every((u) => pages.has(u));

/** Liens vers une URL du contrat pas encore migrée : agrégés par cible, pas par page. */
const pendingLinks = new Map<string, number>();

const titles = new Map<string, string[]>();
/** page → { hreflang → URL } annoncés par la page. */
const hreflangs = new Map<string, Map<string, string>>();
const LANG_OF = (path: string) => (path === "/nl" || path.startsWith("/nl/") ? "nl-BE" : path === "/en" || path.startsWith("/en/") ? "en" : "fr");
const descs = new Map<string, string[]>();

function linkOk(href: string): boolean {
  let h = href.split("#")[0]!.split("?")[0]!;
  if (!h.startsWith("/") || h.startsWith("//")) return true; // externe, ancre, protocole
  h = h.replace(/\/+$/, "") || "/";
  return pages.has(h) || assets.has(h);
}

for (const file of htmlFiles) {
  const page = pagePath(file);
  const html = await readFile(file, "utf8");

  const titleRaw = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1];
  const descRaw = html.match(/<meta\s+name=["']description["']\s+content=(["'])([\s\S]*?)\1/i)?.[2];
  const canonical = /<link\s+rel=["']canonical["']/i.test(html);
  const noindex = /<meta\s+name=["']robots["'][^>]*noindex/i.test(html);

  // titre
  if (!titleRaw) err(page, "title manquant");
  else {
    const t = decode(titleRaw);
    if (!noindex && t.length > TITLE_MAX) err(page, `title trop long (${t.length} car. > ${TITLE_MAX})`);
    if (!noindex) (titles.get(t) ?? titles.set(t, []).get(t)!).push(page);
  }

  // description
  if (descRaw == null) err(page, "meta description manquante");
  else {
    const d = decode(descRaw);
    if (!noindex && (d.length < DESC_MIN || d.length > DESC_MAX))
      err(page, `description hors plage (${d.length} car., vise ${DESC_MIN}-${DESC_MAX})`);
    if (!noindex) (descs.get(d) ?? descs.set(d, []).get(d)!).push(page);
  }

  // canonical
  if (!canonical) err(page, "link canonical manquant");

  // un seul H1
  const h1s = html.match(/<h1\b/gi)?.length ?? 0;
  if (h1s === 0) err(page, "aucun <h1>");
  else if (h1s > 1) err(page, `${h1s} <h1> sur la page (un seul attendu)`);

  // images sans alt
  for (const img of html.match(/<img\b[^>]*>/gi) ?? []) {
    if (!/\salt\s*=/.test(img)) {
      err(page, `<img> sans attribut alt (${(img.match(/src=["']([^"']+)/)?.[1] ?? "?").split("/").pop()})`);
      break;
    }
  }

  // JSON-LD valide
  for (const b of html.match(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi) ?? []) {
    const json = b.replace(/<script[^>]*>/i, "").replace(/<\/script>/i, "");
    try {
      JSON.parse(json);
    } catch {
      err(page, "JSON-LD invalide");
      break;
    }
  }

  // vestiges de l'ancien hébergement
  for (const host of FORBIDDEN_HOSTS) {
    if (html.includes(host)) err(page, `hotlink interdit : ${host}`);
  }

  // faux contenu
  const lower = html.toLowerCase();
  for (const word of FORBIDDEN_WORDS) {
    if (lower.includes(word)) err(page, `contenu factice détecté : « ${word} »`);
  }

  // langue de la page, versions annoncées, ancres
  const lang = html.match(/<html[^>]*\slang="([^"]+)"/)?.[1];
  if (page !== "/404" && lang !== LANG_OF(page)) err(page, `<html lang="${lang}"> au lieu de "${LANG_OF(page)}"`);
  const alts = new Map<string, string>();
  for (const m of html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)) alts.set(m[1]!, m[2]!);
  if (alts.size) hreflangs.set(page, alts);
  if (LANG_OF(page) !== "fr") {
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => decode(m[1]!)));
    for (const m of html.matchAll(/<a\b[^>]*\shref="#([^"]+)"/g)) {
      const id = decode(m[1]!);
      if (!ids.has(id)) err(page, `ancre introuvable sur la page → #${id}`);
    }
  }

  // liens internes
  const hrefs = [...html.matchAll(/<a\b[^>]*\shref=(["'])(.*?)\1/gi)].map((m) => decode(m[2]!));
  for (const h of [...new Set(hrefs)].filter((x) => !linkOk(x))) {
    const clean = h.split("#")[0]!.split("?")[0]!.replace(/\/+$/, "") || "/";
    const contracted = contractedUrls.has(clean);
    if (contracted && !migrationComplete) {
      // Même lien de navigation sur toutes les pages : on compte, on n'inonde pas.
      pendingLinks.set(clean, (pendingLinks.get(clean) ?? 0) + 1);
    } else {
      err(page, `lien interne cassé → ${h}`);
    }
  }
}

// liens en attente de migration, agrégés
for (const [target, count] of [...pendingLinks].sort((a, b) => b[1] - a[1])) {
  warn("(navigation)", `URL du contrat pas encore migrée, citée sur ${count} page(s) → ${target}`);
}

// hreflang : chaque version annoncée existe et annonce la page en retour
for (const [page, alts] of hreflangs) {
  for (const [lang, url] of alts) {
    const target = new URL(url).pathname.replace(/\/+$/, "") || "/";
    if (!pages.has(target)) {
      err(page, `hreflang ${lang} vers une page absente → ${target}`);
      continue;
    }
    if (lang === "x-default") continue;
    const back = hreflangs.get(target);
    if (![...(back?.values() ?? [])].some((u) => (new URL(u).pathname.replace(/\/+$/, "") || "/") === page))
      err(page, `hreflang ${lang} → ${target} ne renvoie pas vers cette page`);
  }
}

// traductions périmées : le français a changé depuis la traduction
{
  const out = Bun.spawnSync(["bun", "run", "scripts/i18n.ts"]).stdout.toString();
  const stale = out.match(/^Traductions périmées : (\d+)/m)?.[1];
  for (const line of out.split("\n").filter((l) => l.startsWith("  périmée ")))
    warn(line.trim().split(/\s+/)[1]!, "traduction périmée : le français a changé, à retraduire puis `bun run i18n stamp <fichier>`");
  if (stale === undefined) warn("(i18n)", "état des traductions illisible (scripts/i18n.ts)");
}

// doublons
for (const [t, ps] of titles) if (ps.length > 1) err(ps.sort().join(", "), `title dupliqué : « ${t} »`);
for (const [d, ps] of descs)
  if (ps.length > 1) err(ps.sort().join(", "), `description dupliquée : « ${d.slice(0, 60)}… »`);

// témoignages : chaque page listée dans src/data/temoignages.yaml doit exister
// et afficher la signature (une faute dans `pages` ne s'affiche nulle part, en silence).
{
  const { parse } = await import("yaml");
  const list = parse(await readFile("src/data/temoignages.yaml", "utf8")) as {
    id: string;
    author?: string;
    pages?: string[];
  }[];
  const pageFile = new Map(htmlFiles.map((f) => [pagePath(f), f]));
  for (const t of list) {
    for (const p of t.pages ?? []) {
      const file = pageFile.get(p.replace(/\/+$/, "") || "/");
      if (!file) {
        err(p, `témoignage « ${t.id} » posé sur une page qui n'existe pas`);
        continue;
      }
      const shown = [...(await readFile(file, "utf8")).matchAll(/<figcaption[^>]*>([^<]*)<\/figcaption>/g)]
        .map((m) => decode(m[1]));
      const name = (t.author ?? "Anonyme").replace(/['’]/g, "");
      if (!shown.some((c) => c.replace(/['’]/g, "").includes(name))) {
        err(p, `témoignage « ${t.id} » absent de la page`);
      }
    }
  }
}

// garde-fou : l'accueil ne doit jamais partir en noindex
const home = htmlFiles.find((f) => pagePath(f) === "/");
if (home && /<meta\s+name=["']robots["'][^>]*noindex/i.test(await readFile(home, "utf8"))) {
  err("/", "page d'accueil en noindex");
}

// rapport
const parity = contractedUrls.size
  ? ` · parité migration ${[...contractedUrls].filter((u) => pages.has(u)).length}/${contractedUrls.size}`
  : "";
console.log(`\n🔎 SEO check — ${htmlFiles.length} pages${parity}\n`);
if (warnings.length) {
  console.log(`⚠️  ${warnings.length} avertissement(s) :`);
  for (const w of warnings) console.log(`   ⚠️  ${w.page} — ${w.msg}`);
  console.log("");
}
if (errors.length) {
  console.log(`❌ ${errors.length} erreur(s) :`);
  for (const e of errors) console.log(`   ❌ ${e.page} — ${e.msg}`);
  console.log("\nÉchec du garde-fou SEO. Corrige les erreurs ci-dessus avant de merger.\n");
  process.exit(1);
}
console.log("✅ SEO check OK — aucune erreur bloquante.\n");
