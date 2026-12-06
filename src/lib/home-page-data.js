import { deepMerge, isPreviewBuild } from "./preview-flag.js";

const OG_LOCALES = { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" };

export function homePageData(lang) {
  const preview = isPreviewBuild();
  return {
    lang,
    layout: preview ? "preview-page.njk" : "page.njk",
    permalink: `/${lang}/`,
    isHome: true,
    langSwitch: { en: "/en/", cs: "/cs/", ru: "/ru/" },
    hreflangSwitch: { en: "/en/", cs: "/cs/", ru: "/ru/" },
    eleventyComputed: {
      t: (data) => {
        const base = data.copy[lang];
        if (!preview) {
          return base;
        }
        return deepMerge(base, data.restyle[lang] || {});
      },
      ogLocale: OG_LOCALES[lang],
      ogLocales: OG_LOCALES,
    },
  };
}
