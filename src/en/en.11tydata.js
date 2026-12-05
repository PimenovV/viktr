export default {
  lang: "en",
  layout: "page.njk",
  permalink: "/en/",
  eleventyComputed: {
    t: (data) => data.copy.en,
    ogLocale: "en_GB",
    ogLocales: { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" },
  },
};
