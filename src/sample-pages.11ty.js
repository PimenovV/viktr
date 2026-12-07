import { deepMerge } from "./lib/preview-flag.js";

const OG_LOCALES = { en: "en_GB", cs: "cs_CZ", ru: "ru_RU" };

export const data = {
  pagination: {
    data: "workSamples.pages",
    size: 1,
    alias: "sample",
  },
  permalink: (data) => data.sample.permalink,
  layout: false,
  eleventyComputed: {
    lang: (data) => data.sample.lang,
    langSwitch: (data) => data.sample.langSwitch,
    hreflangSwitch: (data) => data.sample.langSwitch,
    ogLocale: (data) => OG_LOCALES[data.sample.lang],
    t: (data) => deepMerge(data.copy[data.sample.lang], data.restyle[data.sample.lang] || {}),
    metaTitle: (data) => `${data.sample.title[data.sample.lang]} · ${data.site.name}`,
    metaDescription: (data) => data.sample.blurb[data.sample.lang],
  },
};

export function render(data) {
  const { sample, t, site, page } = data;
  const lang = sample.lang;
  const prefixRaw = String(data.pathPrefix || "/viktr/");
  const prefix = prefixRaw === "/" ? "" : prefixRaw.replace(/\/+$/, "");
  const withBase = (href) => {
    if (!href || /^https?:\/\//i.test(href) || href.startsWith("mailto:") || href.startsWith("#") || href.startsWith("data:")) {
      return href;
    }
    if (!prefix) {
      return href.startsWith("/") ? href : `/${href}`;
    }
    if (href === prefix || href.startsWith(`${prefix}/`)) {
      return href;
    }
    return href.startsWith("/") ? `${prefix}${href}` : `${prefix}/${href}`;
  };
  const homeUrl = withBase(`/${lang}/`);
  // site.url already includes the project path, so canonical uses page paths
  // without adding PATH_PREFIX again.
  const canonical = (pathname) => {
    const origin = String(site.url || "").replace(/\/+$/, "");
    let pathPart = String(pathname || "/");
    if (/^https?:\/\//i.test(pathPart)) {
      return pathPart;
    }
    if (prefix && (pathPart === prefix || pathPart.startsWith(`${prefix}/`))) {
      pathPart = pathPart.slice(prefix.length) || "/";
    }
    return `${origin}${pathPart.startsWith("/") ? pathPart : `/${pathPart}`}`;
  };

  const rows = sample.pairs
    .map(
      (row) => `<div class="sample-bilingual-row" role="row">
              <p role="cell" lang="cs">${escapeHtml(row.cs)}</p>
              <p role="cell" lang="uk">${escapeHtml(row.uk)}</p>
            </div>`,
    )
    .join("\n");

  const langLinks = site.languages
    .map((language) => {
      const href = withBase(sample.langSwitch[language.id]);
      const current = language.id === lang ? ' aria-current="page"' : "";
      return `<a href="${href}" lang="${language.locale}" hreflang="${language.locale}"${current}>${language.label}</a>`;
    })
    .join("\n          ");

  const hreflang = site.languages
    .map((language) => {
      const href = sample.langSwitch[language.id];
      if (!href) {
        return "";
      }
      return `<link rel="alternate" hreflang="${language.locale}" href="${canonical(href)}">`;
    })
    .filter(Boolean)
    .join("\n    ");

  const excerptBit = sample.excerpt
    ? ` · ${escapeHtml(t.portfolio.sample_excerpt_note)}`
    : "";

  return `<!DOCTYPE html>
<html lang="${lang}" data-base="${prefix ? `${prefix}/` : "/"}">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="theme-color" content="#F7F5F0">
    <title>${escapeHtml(data.metaTitle)}</title>
    <meta name="description" content="${escapeHtml(data.metaDescription)}">
    <meta name="author" content="${escapeHtml(site.name)}">
    <link rel="canonical" href="${canonical(page.url)}">
    ${hreflang}
    <link rel="alternate" hreflang="x-default" href="${canonical(sample.langSwitch.en)}">
    <meta property="og:type" content="article">
    <meta property="og:locale" content="${OG_LOCALES[lang]}">
    <meta property="og:title" content="${escapeHtml(data.metaTitle)}">
    <meta property="og:description" content="${escapeHtml(data.metaDescription)}">
    <meta property="og:url" content="${canonical(page.url)}">
    <meta property="og:site_name" content="${escapeHtml(site.name)}">
    <link rel="icon" href="${withBase("/assets/img/favicon.svg")}" type="image/svg+xml">
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:ital,wght@0,400;0,500;0,600;1,400&family=Source+Serif+4:opsz,wght@8..60,600;8..60,700&display=swap">
    <link rel="stylesheet" href="${withBase("/assets/css/preview.css")}">
  </head>
  <body id="top" class="sample-page">
    <a class="skip-link" href="#content">${escapeHtml(t.skip)}</a>
    <header class="site-header">
      <div class="header-inner wrap">
        <a class="wordmark" href="${homeUrl}">${escapeHtml(site.name)}</a>
        <nav class="lang-switch" aria-label="${escapeHtml(t.nav.language)}">
          ${langLinks}
        </nav>
      </div>
    </header>
    <main id="content" class="band">
      <div class="wrap sample-wrap">
        <p class="sample-back"><a href="${homeUrl}#work-chemical-plant-hse">← ${escapeHtml(t.portfolio.sample_back)}</a></p>
        <header class="section-head">
          <p class="quiet">${escapeHtml(sample.client)} · ${escapeHtml(sample.year)} · CS → UK${excerptBit}</p>
          <h1 class="section-heading">${escapeHtml(sample.title[lang])}</h1>
          <p class="section-lead">${escapeHtml(sample.blurb[lang])}</p>
        </header>
        <div class="sample-bilingual" role="table" aria-label="${escapeHtml(t.portfolio.sample_table_label)}">
          <div class="sample-bilingual-head" role="row">
            <span role="columnheader">${escapeHtml(t.portfolio.sample_source_label)}</span>
            <span role="columnheader">${escapeHtml(t.portfolio.sample_target_label)}</span>
          </div>
          ${rows}
        </div>
      </div>
    </main>
  </body>
</html>`;
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
