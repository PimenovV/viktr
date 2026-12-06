const OG_LOCALES = { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" };
const LANGS = ["en", "cs", "ru"];

function langFromInputPath(inputPath) {
  const match = String(inputPath || "").match(/\/blog\/(en|cs|ru)\//);
  return match ? match[1] : "en";
}

function postsFor(data, lang) {
  return data.collections[`blog_${lang}`] || [];
}

export default {
  layout: "blog-post.njk",
  eleventyComputed: {
    lang: (data) => langFromInputPath(data.page.inputPath),
    t: (data) => data.copy[langFromInputPath(data.page.inputPath)],
    ogLocale: (data) => OG_LOCALES[langFromInputPath(data.page.inputPath)],
    ogLocales: () => OG_LOCALES,
    isBlog: () => true,
    ogType: () => "article",
    ogImage: (data) =>
      data.cover ||
      (data.site.ogImage && data.site.ogImage[langFromInputPath(data.page.inputPath)]) ||
      "/assets/img/og-image-en.jpg",
    metaTitle: (data) => (data.title ? `${data.title} — ${data.site.name}` : data.site.name),
    metaDescription: (data) => data.description || "",
    permalink: (data) => {
      if (data.draft === true) return false;
      const lang = langFromInputPath(data.page.inputPath);
      return `/${lang}/blog/${data.page.fileSlug}/`;
    },
    langSwitch: (data) => {
      const current = langFromInputPath(data.page.inputPath);
      const key = data.translationKey;
      const result = {};
      for (const id of LANGS) {
        if (id === current) {
          result[id] = data.page.url;
          continue;
        }
        const match = key && postsFor(data, id).find((post) => post.data.translationKey === key);
        result[id] = match ? match.url : `/${id}/blog/`;
      }
      return result;
    },
    hreflangSwitch: (data) => {
      const current = langFromInputPath(data.page.inputPath);
      const key = data.translationKey;
      const result = {};
      for (const id of LANGS) {
        if (id === current) {
          result[id] = data.page.url;
          continue;
        }
        if (!key) continue;
        const match = postsFor(data, id).find((post) => post.data.translationKey === key);
        if (match) result[id] = match.url;
      }
      return result;
    },
    nextPost: (data) => {
      const lang = langFromInputPath(data.page.inputPath);
      const list = postsFor(data, lang);
      const index = list.findIndex((post) => post.url === data.page.url);
      if (index <= 0) return null;
      return list[index - 1];
    },
    prevPost: (data) => {
      const lang = langFromInputPath(data.page.inputPath);
      const list = postsFor(data, lang);
      const index = list.findIndex((post) => post.url === data.page.url);
      if (index < 0 || index >= list.length - 1) return null;
      return list[index + 1];
    },
  },
};
