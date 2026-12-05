export default {
  lang: "ru",
  layout: "page.njk",
  permalink: "/ru/",
  eleventyComputed: {
    t: (data) => data.copy.ru,
    ogLocale: "ru_RU",
    ogLocales: { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" },
  },
};
