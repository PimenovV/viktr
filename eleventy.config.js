import fs from "node:fs";
import path from "node:path";
import { HtmlBasePlugin } from "@11ty/eleventy";
import pluginRss from "@11ty/eleventy-plugin-rss";
import markdownIt from "markdown-it";
import markdownItMultimdTable from "markdown-it-multimd-table";
import terms from "./src/_data/terms.js";
import { isPreviewBuild } from "./src/lib/preview-flag.js";
import { renderTerm, resetTermUsage, termifyAll, termifyText } from "./src/lib/term-markup.js";

const PREVIEW = isPreviewBuild();

const DATE_LOCALES = {
  en: "en-GB",
  cs: "cs-CZ",
  ru: "ru-RU",
};

function normalizePathPrefix(value) {
  // Project site (PimenovV/viktr) is served at https://pimenovv.github.io/viktr/
  // Unset PATH_PREFIX defaults to /viktr/. An explicit "/" stays root
  // (custom domain via actions/configure-pages).
  if (value === undefined || value === null || String(value).trim() === "") {
    return "/viktr/";
  }

  if (String(value).trim() === "/") {
    return "/";
  }

  const trimmed = String(value).trim().replace(/^\/+|\/+$/g, "");
  if (!trimmed) {
    return "/viktr/";
  }

  return `/${trimmed}/`;
}

function normalizeSiteUrl(value) {
  return String(value || "")
    .trim()
    .replace(/\/+$/, "");
}

const PATH_PREFIX = normalizePathPrefix(
  process.env.PATH_PREFIX || (PREVIEW ? "/viktr/preview/" : "/viktr/"),
);

function joinUrl(base, pathname) {
  const origin = normalizeSiteUrl(base);
  const pathPart = String(pathname || "/");
  if (/^https?:\/\//i.test(pathPart)) {
    return pathPart;
  }
  const suffix = pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
  return `${origin}${suffix}`;
}

function withPathPrefix(href) {
  if (!href || /^https?:\/\//i.test(href) || href.startsWith("mailto:") || href.startsWith("#") || href.startsWith("data:")) {
    return href;
  }
  const prefix = PATH_PREFIX.endsWith("/") ? PATH_PREFIX.slice(0, -1) : PATH_PREFIX;
  if (!prefix) {
    return href.startsWith("/") ? href : `/${href}`;
  }
  if (href === prefix || href.startsWith(`${prefix}/`)) {
    return href;
  }
  if (href.startsWith("/")) {
    return `${prefix}${href}`;
  }
  return `${prefix}/${href}`;
}

function wordsIn(text) {
  return String(text || "")
    .replace(/<[^>]+>/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({
    "src/assets": "assets",
    "src/.nojekyll": ".nojekyll",
  });
  eleventyConfig.addWatchTarget("src/assets");
  eleventyConfig.on("eleventy.after", ({ dir }) => {
    const assetsDir = path.join(dir.output, "assets");
    const stack = [assetsDir];
    while (stack.length) {
      const current = stack.pop();
      if (!fs.existsSync(current)) {
        continue;
      }
      for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
        const full = path.join(current, entry.name);
        if (entry.isDirectory()) {
          stack.push(full);
        } else if (entry.name.toLowerCase().endsWith(".md")) {
          fs.unlinkSync(full);
        }
      }
    }
  });
  eleventyConfig.addWatchTarget("src/blog");

  eleventyConfig.setTemplateFormats(["njk", "html", "md"]);
  eleventyConfig.ignores.add("src/blog/**/_*.md");
  eleventyConfig.ignores.add("src/assets/**/*.md");
  if (PREVIEW) {
    eleventyConfig.ignores.add("src/blog/**/*.md");
    eleventyConfig.ignores.add("src/**/blog/feed.njk");
    eleventyConfig.addPreprocessor("preview-skip-sitemap", "njk", (data) => {
      const input = String(data.page?.inputPath || data.inputPath || "");
      if (input.endsWith("sitemap.njk")) {
        return false;
      }
    });
  }

  eleventyConfig.addPreprocessor("drafts", "md", (data) => {
    if (data.draft === true) {
      return false;
    }
  });

  const md = markdownIt({
    html: true,
    linkify: true,
    typographer: true,
  }).use(markdownItMultimdTable, {
    multiline: true,
    rowspan: true,
    headerless: false,
  });

  const defaultImage = md.renderer.rules.image || function (tokens, idx, options, env, self) {
    return self.renderToken(tokens, idx, options);
  };
  md.renderer.rules.image = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const srcIndex = token.attrIndex("src");
    if (srcIndex >= 0) {
      token.attrs[srcIndex][1] = withPathPrefix(token.attrs[srcIndex][1]);
    }
    return defaultImage(tokens, idx, options, env, self);
  };

  const defaultLink = md.renderer.rules.link_open || function (tokens, idx, options, env, self) {
    return self.renderToken(tokens, idx, options);
  };
  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const token = tokens[idx];
    const hrefIndex = token.attrIndex("href");
    if (hrefIndex >= 0) {
      const href = token.attrs[hrefIndex][1];
      if (href && (href.startsWith("/") || href.startsWith("./") || href.startsWith("../"))) {
        token.attrs[hrefIndex][1] = withPathPrefix(href);
      }
    }
    return defaultLink(tokens, idx, options, env, self);
  };

  eleventyConfig.setLibrary("md", md);

  eleventyConfig.on("eleventy.before", () => {
    resetTermUsage();
  });

  eleventyConfig.addFilter("withPrefix", (href) => withPathPrefix(href));
  eleventyConfig.addShortcode("img", (src, alt = "", extraClass = "") => {
    const url = withPathPrefix(src);
    const cls = extraClass ? ` class="${extraClass}"` : "";
    const altText = String(alt || "").replace(/"/g, "&quot;");
    return `<img src="${url}" alt="${altText}"${cls} loading="lazy" decoding="async">`;
  });

  eleventyConfig.addShortcode("term", function (id, display, lang) {
    const resolvedLang = lang || this.ctx?.lang || this.page?.lang || "en";
    const key = String(id || "").toLowerCase();
    return renderTerm(terms, key, resolvedLang, display);
  });

  eleventyConfig.addFilter("termify", function (text, section, lang, skip) {
    const resolvedLang = lang || this.ctx?.lang || this.page?.lang || "en";
    const pageUrl = this.page?.url || "";
    const skipIds = Array.isArray(skip) ? skip : [];
    return termifyText(terms, text, section, resolvedLang, pageUrl, skipIds);
  });

  eleventyConfig.addFilter("termifyAll", function (text, lang) {
    const resolvedLang = lang || this.ctx?.lang || this.page?.lang || "en";
    return termifyAll(terms, text, resolvedLang);
  });

  // Do not name this `absoluteUrl`: the RSS plugin overwrites that filter after
  // this config function returns (plugins run last) and drops the /viktr prefix.
  eleventyConfig.addFilter("canonicalUrl", (href, base) => joinUrl(base, href || "/"));

  // RSS plugin also installs HtmlBase, which would double-apply pathPrefix on
  // `| url`. Register a no-op HtmlBase first (unique plugin, first add wins).
  eleventyConfig.addPlugin(HtmlBasePlugin, { baseHref: "/" });
  eleventyConfig.addPlugin(pluginRss);

  eleventyConfig.addFilter("isoDate", (value) => {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString();
  });

  eleventyConfig.addFilter("localizedDate", (value, lang = "en") => {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    const locale = DATE_LOCALES[lang] || DATE_LOCALES.en;
    return new Intl.DateTimeFormat(locale, {
      year: "numeric",
      month: "long",
      day: "numeric",
    }).format(d);
  });

  eleventyConfig.addFilter("readingTime", (content) => {
    return Math.max(1, Math.round(wordsIn(content) / 200));
  });

  eleventyConfig.addFilter("readingTimeLabel", (minutes, t) => {
    const n = Number(minutes) || 1;
    const template = t?.blog?.reading_time || "{{n}} min read";
    return template.replace("{{n}}", String(n));
  });

  eleventyConfig.addFilter("htmlDateString", (value) => {
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toISOString().slice(0, 10);
  });

  eleventyConfig.addFilter("blogCover", (cover) => {
    if (!cover) return "";
    return withPathPrefix(cover);
  });

  eleventyConfig.addFilter("blogPosts", (collections, lang) => {
    return collections[`blog_${lang}`] || [];
  });

  eleventyConfig.addFilter("workExamplesFor", (cases, specId) => {
    if (!Array.isArray(cases) || !specId) {
      return [];
    }
    return cases.filter(
      (item) => Array.isArray(item.specializations) && item.specializations.includes(specId),
    );
  });

  eleventyConfig.addFilter("topicTags", (tags) => {
    if (!tags) return [];
    const list = Array.isArray(tags) ? tags : [tags];
    return list.filter((tag) => typeof tag === "string" && !tag.startsWith("blog_"));
  });

  const BLOG_LANGS = ["en", "cs", "ru"];
  for (const lang of BLOG_LANGS) {
    eleventyConfig.addCollection(`blog_${lang}`, (collectionApi) => {
      return collectionApi
        .getFilteredByGlob(`src/blog/${lang}/*.md`)
        .filter((item) => item.data.draft !== true)
        .sort((a, b) => b.date - a.date);
    });
  }

  eleventyConfig.addCollection("blog_all", (collectionApi) => {
    return collectionApi
      .getFilteredByGlob("src/blog/**/*.md")
      .filter((item) => item.data.draft !== true)
      .sort((a, b) => b.date - a.date);
  });

  eleventyConfig.addGlobalData("pathPrefix", PATH_PREFIX);
  eleventyConfig.addGlobalData("preview", PREVIEW);

  eleventyConfig.setServerOptions({
    port: 43123,
    showAllHosts: true,
  });

  return {
    pathPrefix: PATH_PREFIX,
    dir: {
      input: "src",
      includes: "_includes",
      data: "_data",
      output: "_site",
    },
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
    dataTemplateEngine: "njk",
  };
}
