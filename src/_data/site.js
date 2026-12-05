/**
 * Site-wide settings and placeholders.
 *
 * Published as a GitHub project site: PimenovV/viktr
 * → https://pimenovv.github.io/viktr/  (path prefix /viktr/)
 *
 * GitHub Actions may override `url` from the Pages environment.
 * Fill in the remaining TODO fields before going live.
 */
const DEFAULT_URL = "https://pimenovv.github.io/viktr";

const THEMES = ["indigo", "dark", "editorial", "blueprint", "gradient"];
const requestedTheme = (process.env.THEME || "indigo").trim();
const theme = THEMES.includes(requestedTheme) ? requestedTheme : "indigo";

export default {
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
  url: (process.env.SITE_URL || DEFAULT_URL).replace(/\/+$/, ""),
  /**
   * TODO: Replace with your real inbox.
   */
  email: "contact@example.com",
  /**
   * TODO: Full LinkedIn profile URL, or leave empty.
   */
  linkedin: "",
  /**
   * TODO: Full ProZ profile URL, or leave empty.
   */
  proz: "",
  /**
   * TODO: After adding a portrait file, set this to "assets/img/portrait.jpg"
   * (or .webp/.png). Leave empty to keep the placeholder.
   */
  portrait: "",
  /**
   * TODO: Optional Formspree endpoint, e.g. "https://formspree.io/f/xxxxxxxx".
   * When empty, the contact form opens a mailto: draft instead.
   */
  formspree: "",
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
