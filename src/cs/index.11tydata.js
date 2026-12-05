export default {
  lang: "cs",
  layout: "page.njk",
  permalink: "/cs/",
  isHome: true,
  langSwitch: { en: "/en/", cs: "/cs/", ru: "/ru/" },
  hreflangSwitch: { en: "/en/", cs: "/cs/", ru: "/ru/" },
  eleventyComputed: {
    t: (data) => data.copy.cs,
    ogLocale: "cs_CZ",
    ogLocales: { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" },
  },
};
