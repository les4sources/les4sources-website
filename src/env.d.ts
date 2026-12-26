/// <reference types="astro/client" />

declare namespace App {
  interface Locals {
    /** Langue de la page en cours de rendu, d'après son chemin (src/middleware.ts). */
    locale: import("./lib/i18n").Locale;
  }
}
