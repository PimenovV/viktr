export default {
  lang: "ru",
  layout: "page.njk",
  permalink: "/ru/",
  isHome: true,
  langSwitch: { en: "/en/", cs: "/cs/", ru: "/ru/" },
  hreflangSwitch: { en: "/en/", cs: "/cs/", ru: "/ru/" },
  eleventyComputed: {
    t: (data) => data.copy.ru,
    ogLocale: "ru_RU",
    ogLocales: { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" },
  },
};
