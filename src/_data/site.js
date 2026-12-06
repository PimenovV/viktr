import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { isPreviewBuild } from "../lib/preview-flag.js";

const PREVIEW = isPreviewBuild();

/**
 * Site-wide settings and placeholders.
 *
 * Published as a GitHub project site: PimenovV/viktr
 * → https://pimenovv.github.io/viktr/  (path prefix /viktr/)
 *
 * GitHub Actions may override `url` from the Pages environment.
 * Fill in the remaining TODO fields before going live.
 */
const DEFAULT_URL = PREVIEW
  ? "https://pimenovv.github.io/viktr/preview"
  : "https://pimenovv.github.io/viktr";
const here = path.dirname(fileURLToPath(import.meta.url));
const cvDir = path.resolve(here, "../assets/cv");
const CV_LANGS = ["en", "cs", "ru"];

/**
 * Master switch for the Download CV button. Leave false until the
 * per-language PDFs exist at src/assets/cv/Viktor-Pimenov-CV-{en|cs|ru}.pdf.
 * Even when true, a language with a missing file still hides its button.
 */
const CV_ENABLED = false;

function cvFilename(lang) {
  return `Viktor-Pimenov-CV-${lang}.pdf`;
}

function cvAvailable(lang) {
  if (!CV_ENABLED) {
    return false;
  }

  return fs.existsSync(path.join(cvDir, cvFilename(lang)));
}

const cvFiles = Object.fromEntries(CV_LANGS.map((lang) => [lang, cvAvailable(lang)]));
const cvHref = Object.fromEntries(
  CV_LANGS.map((lang) => [lang, `assets/cv/${cvFilename(lang)}`]),
);

const THEMES = ["indigo", "dark", "editorial", "blueprint", "gradient"];
const requestedTheme = (process.env.THEME || "indigo").trim();
const theme = THEMES.includes(requestedTheme) ? requestedTheme : "indigo";
const liveUrl = (process.env.SITE_URL || DEFAULT_URL).replace(/\/+$/, "");

/**
 * Contact form backend. Web3Forms access keys are public by design
 * (they sit in the page). Delivery address is configured in the
 * Web3Forms dashboard (pimenov@protonmail.com).
 */
const form = {
  provider: "web3forms",
  key: "e36250d9-c2e2-4ef4-aff7-2983a5c860fe",
  endpoint: "",
};

function resolvedFormProvider() {
  switch (form.provider) {
    case "web3forms":
      return form.key ? "web3forms" : "mailto";
    case "formspree":
      return form.endpoint ? "formspree" : "mailto";
    case "mailto":
      return "mailto";
    default: {
      const _never = form.provider;
      void _never;
      return "mailto";
    }
  }
}

export default {
  preview: PREVIEW,
  year: new Date().getFullYear(),
  name: "Viktor Pimenov",
  city: "Pardubice",
  country: {
    en: "Czech Republic",
    cs: "Česko",
    ru: "Чехия",
  },
  countryCode: "CZ",
  /**
   * Live site URL, no trailing slash.
   * Default matches the project Pages site. Override with SITE_URL if needed
   * (custom domain, or GitHub Actions `configure-pages` output).
   */
  url: liveUrl,
  displayHost: liveUrl.replace(/^https?:\/\//, ""),
  email: "pimenov@protonmail.com",
  linkedin: "https://www.linkedin.com/in/viktrpi/",
  linkedinDisplay: "linkedin.com/in/viktrpi",
  /**
   * TODO: Full ProZ profile URL, or leave empty.
   */
  proz: "",
  /**
   * Hero portrait. Paths are relative to the site root (no leading slash).
   * ~800px wide plus a 400px variant, WebP with JPEG fallback.
   */
  portrait: {
    jpg: "assets/img/viktor-pimenov.jpg",
    webp: "assets/img/viktor-pimenov.webp",
    jpg400: "assets/img/viktor-pimenov-400.jpg",
    webp400: "assets/img/viktor-pimenov-400.webp",
    width: 800,
    height: 1067,
  },
  /**
   * Open Graph 1200×630 cards, one per language.
   */
  ogImage: {
    en: "/assets/img/og-image-en.jpg",
    cs: "/assets/img/og-image-cs.jpg",
    ru: "/assets/img/og-image-ru.jpg",
  },
  /**
   * Contact form. `form.provider` is web3forms | formspree | mailto.
   * Direct send needs a web3forms `key` or formspree `endpoint`.
   */
  form,
  formProvider: resolvedFormProvider(),
  /**
   * Rates block in the Tools section. Leave empty to hide it.
   * Set a non-empty string to show that note in every language, or `true`
   * to use `rates.body` from the EN/CS/RU copy files.
   */
  rates: "",
  /**
   * Download CV button. Default off; also hidden per language when the PDF
   * is missing at build time. Filenames: Viktor-Pimenov-CV-{en|cs|ru}.pdf
   */
  cv: CV_ENABLED,
  cvFiles,
  cvHref,
  /**
   * Visual theme. Default `indigo` is A+B combined:
   * light = indigo studio, dark = teal glass, via prefers-color-scheme.
   * Other locked looks: dark | editorial | blueprint | gradient
   * Override with THEME=editorial (etc.). No on-page theme switcher.
   */
  theme,
  themes: THEMES,
  defaultLang: "en",
  languages: [
    { id: "en", label: "EN", locale: "en", name: "English" },
    { id: "cs", label: "CS", locale: "cs", name: "Čeština" },
    { id: "ru", label: "RU", locale: "ru", name: "Русский" },
  ],
};
