import { defineCollection, z } from "astro:content";
import { file, glob } from "astro/loaders";

/**
 * Modèle de contenu. Une collection par section du site actuel ; l'id d'une
 * entrée est son chemin de fichier, donc les chemins imbriqués fonctionnent
 * (ex. `hebergements/la-hulotte-gite-16-personnes/chambre-mlisse.md`).
 *
 * Le champ pivot est `legacyPath` : le chemin EXACT de l'URL actuelle. C'est lui
 * qui produit la route, jamais le nom de fichier — ainsi la migration peut
 * organiser les fichiers comme elle veut sans jamais casser une URL.
 */

const POLES = [
  "hebergement",
  "convivialite",
  "nature",
  "artisanat",
  "ressourcement",
  "vie-collective",
  "production",
] as const;

/** Embed fonctionnel préservé depuis le site actuel (iframe Claudy, Tally, carte, vidéo). */
const embed = z.object({
  kind: z.string(),
  src: z.string(),
  title: z.string().optional(),
});

/** Champs communs à toutes les collections. */
const sharedFields = {
  title: z.string(),
  /** <title> alternatif quand le titre d'affichage dépasse 60 caractères. */
  seoTitle: z.string().optional(),
  description: z.string(),
  /** URL absolue ou /-rooted ; à défaut, l'image OG par défaut du site. */
  ogImage: z.string().optional(),
  noindex: z.boolean().default(false),
  /** Vrai quand la description a été fabriquée (premier paragraphe, repli) et non reprise du site : elle sert le SEO, jamais la copie affichée. */
  generatedDescription: z.boolean().default(false),
  draft: z.boolean().default(false),
  /** Page conservée (URL préservée) mais retirée des listings. */
  archived: z.boolean().default(false),
  /** OBLIGATOIRE — chemin exact de l'URL d'origine, ex. "/sejours/tarifs". */
  legacyPath: z.string(),
  coverAlt: z.string().optional(),
  /** Point focal de la couverture, en CSS `object-position` (« 50% 25% ») : une
      photo en portrait recadrée en bandeau garde son sujet dans le cadre. */
  coverPosition: z.string().regex(/^\d{1,3}% \d{1,3}%$/).optional(),
  /** Émoji éventuel repris du site actuel. */
  icon: z.string().optional(),
  /** Paires clé/valeur libres extraites des propriétés Notion. */
  properties: z.record(z.string(), z.string()).default({}),
  order: z.number().default(0),
  pole: z.enum(POLES).optional(),
  embeds: z.array(embed).default([]),
};

/** 1. Pages éditoriales (accueil, à propos, séjours hors hébergement, bar, coworking…). */
const pages = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/pages" }),
  schema: ({ image }) => z.object({ ...sharedFields, cover: image().optional() }),
});

/** 2. Événements — fusionnés au build avec les événements publiés dans Claudy. */
const evenements = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/evenements" }),
  schema: ({ image }) =>
    z.object({
      ...sharedFields,
      cover: image().optional(),
      start: z.coerce.date().optional(),
      end: z.coerce.date().optional(),
      location: z.string().optional(),
      registrationUrl: z.string().optional(),
      /** Libellé du bouton d'inscription tel que l'éditrice l'avait écrit (« Je prends ma place »), sans son emoji. */
      registrationLabel: z.string().optional(),
      priceText: z.string().optional(),
      category: z.string().optional(),
    }),
});

/** 3. Catalogue d'activités — fusionné au build avec les `Experience` de Claudy. */
const catalogue = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/catalogue" }),
  schema: ({ image }) =>
    z.object({
      ...sharedFields,
      cover: image().optional(),
      priceText: z.string().optional(),
      duration: z.string().optional(),
      minParticipants: z.number().optional(),
      maxParticipants: z.number().optional(),
      /** Réservation hors Claudy (ex. la Pizza Party privée chez Tranches de Vie) : remplace le bouton « Nous écrire ». */
      bookingUrl: z.string().url().optional(),
      /** Libellé du bouton de réservation ; à défaut « Réserver cette activité ». */
      bookingLabel: z.string().optional(),
    }),
});

/** 4. Le collectif (fiches des membres). */
const collectif = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/collectif" }),
  schema: ({ image }) =>
    z.object({
      ...sharedFields,
      cover: image().optional(),
      name: z.string(),
      role: z.string().optional(),
      photo: image().optional(),
    }),
});

/** 5. Les projets du lieu (Semisto, Claudy, la ferronnerie…). */
const projets = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/projets" }),
  schema: ({ image }) => z.object({ ...sharedFields, cover: image().optional() }),
});

/** 6. Hébergements — arborescence imbriquée sous /sejours/hebergements-yvoir/... */
const hebergements = defineCollection({
  loader: glob({ pattern: "**/*.{md,mdx}", base: "./src/content/hebergements" }),
  schema: ({ image }) =>
    z.object({
      ...sharedFields,
      cover: image().optional(),
      capacity: z.number().optional(),
      gallery: z.array(image()).default([]),
    }),
});

/**
 * 7. Témoignages repris des newsletters et du livre d'or (src/data/temoignages.yaml).
 * Texte et signature à l'identique de la source ; `pages` dit où chacun
 * s'affiche (des legacyPath), `home` s'il fait partie de la sélection d'accueil.
 */
const temoignages = defineCollection({
  loader: file("src/data/temoignages.yaml"),
  schema: z
    .object({
      quote: z.string().min(1),
      /** Langue dans laquelle la citation a été écrite (gardée en VO). */
      lang: z.enum(["fr", "nl", "en"]).default("fr"),
      /** Traductions de la citation (NL de Flandre, EN britannique) ; à défaut, le texte d'origine. */
      quote_nl: z.string().min(1).optional(),
      quote_en: z.string().min(1).optional(),
      /** Signature ; absente quand le livre d'or n'en porte pas (affichée « Anonyme »). */
      author: z.string().min(1).optional(),
      newsletter: z
        .object({
          /** Id Listmonk de la campagne qui l'a publié en premier. */
          campaign: z.number().int(),
          month: z.string().regex(/^\d{4}-\d{2}$/),
        })
        .optional(),
      /** Recopié du livre d'or des 4 Sources ; `year` quand la page la porte. */
      livreDor: z.object({ year: z.number().int().optional() }).optional(),
      pages: z.array(z.string().startsWith("/")).default([]),
      home: z.boolean().default(false),
    })
    .refine((t) => t.newsletter || t.livreDor, { message: "source requise : newsletter ou livreDor" }),
});

/**
 * 8. Traductions (NL, EN) — demande de Michael, 2026-11-30.
 *
 * Une traduction vit dans `src/translations/<langue>/<collection>/`, au MÊME
 * chemin relatif que sa page française : c'est ce chemin (l'id) qui les relie.
 * Elle ne porte que ce qui se traduit ; tout le reste (photo, dates, pôle,
 * capacité, ordre…) vient de la page française au build (src/lib/translations.ts).
 *
 * `source` est l'empreinte du texte français traduit : quand le français
 * change, `seo:check` signale la traduction comme périmée (sans faire échouer
 * le build — E publie le français sans attendre les traductions).
 *
 * Ce dossier est hors de `src/content/` : le MCP d'édition de E (mcp-contenu/)
 * n'y voit rien et continue de n'écrire que le français.
 */
const TRANSLATABLE_COLLECTIONS = ["pages", "evenements", "catalogue", "collectif", "projets", "hebergements"] as const;

function translationCollection(locale: "nl" | "en", name: (typeof TRANSLATABLE_COLLECTIONS)[number]) {
  return defineCollection({
    loader: glob({ pattern: "**/*.{md,mdx}", base: `./src/translations/${locale}/${name}` }),
    schema: z.object({
      title: z.string(),
      seoTitle: z.string().optional(),
      description: z.string(),
      /** Adresse traduite, toujours sous /<langue>/ (ex. "/en/stays/rates"). */
      legacyPath: z.string().regex(new RegExp(`^/${locale}(/[a-z0-9]+(-[a-z0-9]+)*)+$`)),
      /** Empreinte du français traduit (src/lib/translations.ts, `sourceHash`). */
      source: z.string(),
      coverAlt: z.string().optional(),
      properties: z.record(z.string(), z.string()).optional(),
      embeds: z.array(embed).optional(),
      priceText: z.string().optional(),
      duration: z.string().optional(),
      location: z.string().optional(),
      category: z.string().optional(),
      registrationLabel: z.string().optional(),
      bookingLabel: z.string().optional(),
      name: z.string().optional(),
      role: z.string().optional(),
    }),
  });
}

const translations = Object.fromEntries(
  (["nl", "en"] as const).flatMap((locale) =>
    TRANSLATABLE_COLLECTIONS.map((name) => [`${name}_${locale}`, translationCollection(locale, name)]),
  ),
) as Record<`${(typeof TRANSLATABLE_COLLECTIONS)[number]}_${"nl" | "en"}`, ReturnType<typeof translationCollection>>;

export const collections = {
  pages,
  evenements,
  catalogue,
  collectif,
  projets,
  hebergements,
  temoignages,
  ...translations,
};
