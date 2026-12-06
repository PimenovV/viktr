import { isPreviewBuild } from "../../lib/preview-flag.js";

export default {
  lang: "cs",
  layout: isPreviewBuild() ? "preview-redirect.njk" : "blog-index.njk",
  isHome: false,
  isBlog: true,
  langSwitch: { en: "/en/blog/", cs: "/cs/blog/", ru: "/ru/blog/" },
  hreflangSwitch: { en: "/en/blog/", cs: "/cs/blog/", ru: "/ru/blog/" },
  eleventyComputed: {
    t: (data) => data.copy.cs,
    ogLocale: "cs_CZ",
    ogLocales: { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" },
    metaTitle: (data) => data.copy.cs.blog.meta_title,
    metaDescription: (data) => data.copy.cs.blog.meta_description,
  },
};
