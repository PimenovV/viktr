import { deepMerge } from "./preview-flag.js";

const OG_LOCALES = { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" };

export function homePageData(lang) {
  return {
    lang,
    layout: "preview-page.njk",
    permalink: `/${lang}/`,
    isHome: true,
    langSwitch: { en: "/en/", cs: "/cs/", ru: "/ru/" },
    hreflangSwitch: { en: "/en/", cs: "/cs/", ru: "/ru/" },
    eleventyComputed: {
      t: (data) => deepMerge(data.copy[lang], data.restyle[lang] || {}),
      ogLocale: OG_LOCALES[lang],
      ogLocales: OG_LOCALES,
    },
  };
}
