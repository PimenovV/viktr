export default {
  lang: "cs",
  layout: "page.njk",
  permalink: "/cs/",
  eleventyComputed: {
    t: (data) => data.copy.cs,
    ogLocale: "cs_CZ",
    ogLocales: { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" },
  },
};
