/**
 * Formulaires Tally du site, un par langue (Michael, 2026-11-30 : des copies
 * traduites, mêmes notifications que l'original). Tant qu'une copie n'existe
 * pas, la langue reprend le formulaire français.
 */
import type { Locale } from "./i18n";

export const TALLY_FORMS = {
  /** Inscription à la newsletter (bande de pied de page, /newsletter). */
  newsletter: { fr: "mK6Nx7", nl: "VpJ7el", en: "4ar06o" },
  /** Demande de devis « Organiser un stage ». */
  stage: { fr: "OQGKgk", nl: "xVYbq9", en: "GelEGQ" },
  /** Coworking et retraite de travail. */
  retraite: { fr: "RWP11K", nl: "jeP4RY", en: "q5VQr8" },
  /** Demande de devis des mises au vert. */
  misesAuVert: { fr: "5XxogN", nl: "bZdRp0", en: "vXY6lX" },
} as const satisfies Record<string, Record<Locale, string>>;

/** Remplace, dans une URL Tally, l'id du formulaire français par celui de la langue. */
export function localizeTallyUrl(url: string, locale: Locale): string {
  if (locale === "fr") return url;
  return url.replace(/(tally\.so\/(?:embed|r)\/)([A-Za-z0-9]+)/g, (m, prefix: string, id: string) => {
    const form = Object.values(TALLY_FORMS).find((f) => f.fr === id);
    return form ? `${prefix}${form[locale]}` : m;
  });
}
