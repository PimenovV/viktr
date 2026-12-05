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

export default function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({
    "src/assets": "assets",
    "src/.nojekyll": ".nojekyll",
  });
  eleventyConfig.addWatchTarget("src/assets/cv");

  eleventyConfig.addFilter("absoluteUrl", (path, base) => {
    const root = normalizeSiteUrl(base);
    const suffix = path.startsWith("/") ? path : `/${path}`;
    return `${root}${suffix}`;
  });

  eleventyConfig.setServerOptions({
    port: 43123,
    showAllHosts: true,
  });

  return {
    pathPrefix: normalizePathPrefix(process.env.PATH_PREFIX),
    dir: {
      input: "src",
      includes: "_includes",
      data: "_data",
      output: "_site",
    },
    htmlTemplateEngine: "njk",
    markdownTemplateEngine: "njk",
    templateFormats: ["njk", "html"],
  };
}
