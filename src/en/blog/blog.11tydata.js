export default {
  lang: "en",
  layout: "blog-index.njk",
  isHome: false,
  isBlog: true,
  langSwitch: { en: "/en/blog/", cs: "/cs/blog/", ru: "/ru/blog/" },
  hreflangSwitch: { en: "/en/blog/", cs: "/cs/blog/", ru: "/ru/blog/" },
  eleventyComputed: {
    t: (data) => data.copy.en,
    ogLocale: "en_GB",
    ogLocales: { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" },
    metaTitle: (data) => data.copy.en.blog.meta_title,
    metaDescription: (data) => data.copy.en.blog.meta_description,
  },
};
