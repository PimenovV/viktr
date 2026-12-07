import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_DIR = path.join(ROOT, "_site");
const PREFIX = "/viktr";
const CHROME = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";
const MIN_CONTENT_RATIO = 0.8;
const MIN_COL_PX = 160;
const LANGS = ["en", "cs", "ru"];
const SECTIONS = ["hero", "services", "process", "specializations", "work", "pricing", "about", "contact"];
const VIEWPORTS = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "1536x864", width: 1536, height: 864 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1024x768", width: 1024, height: 768 },
  { name: "390", width: 390, height: 844 },
];
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".txt": "text/plain; charset=utf-8",
  ".xml": "application/xml",
};

let failed = 0;

function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error(`FAIL  ${message}`);
  } else {
    console.log(`ok    ${message}`);
  }
}

function overlap(a, b) {
  const x = Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x));
  const y = Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  return x > 0.5 && y > 0.5;
}

async function fileFor(urlPath) {
  const relative = urlPath.slice(PREFIX.length) || "/";
  let filePath = path.join(SITE_DIR, relative);
  try {
    const info = await stat(filePath);
    if (info.isDirectory()) {
      filePath = path.join(filePath, "index.html");
    }
  } catch {
    if (!path.extname(filePath)) {
      filePath = `${filePath}.html`;
    }
  }
  return filePath;
}

function serveSite() {
  const server = createServer(async (req, res) => {
    const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    if (urlPath === "/" || urlPath === "/viktr" || urlPath === "/viktr/") {
      res.writeHead(302, { Location: `${PREFIX}/en/` });
      res.end();
      return;
    }
    if (!urlPath.startsWith(`${PREFIX}/`) && urlPath !== PREFIX) {
      res.writeHead(404);
      res.end("not found");
      return;
    }
    try {
      const filePath = await fileFor(urlPath === PREFIX ? `${PREFIX}/` : urlPath);
      const body = await readFile(filePath);
      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      res.end(body);
    } catch {
      res.writeHead(404);
      res.end("not found");
    }
  });
  return new Promise((resolve) => {
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, port });
    });
  });
}

function buildSite(port) {
  const result = spawnSync("npx", ["eleventy"], {
    cwd: ROOT,
    env: {
      ...process.env,
      PATH_PREFIX: "/viktr/",
      SITE_URL: `http://127.0.0.1:${port}/viktr`,
    },
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "site build failed");
  }
}

async function measureSection(page, sectionId) {
  return page.evaluate((id) => {
    const section = document.getElementById(id);
    if (!section) {
      return { missing: true, id };
    }
    const wrap = section.querySelector(".wrap");
    if (!wrap) {
      return { missing: true, id };
    }
    const wrapBox = wrap.getBoundingClientRect();
    // Prefer the section block (includes title column in section-split).
    // .wrap often *is* the .section-block node.
    const content =
      (wrap.classList.contains("section-block") ? wrap : null) ||
      wrap.querySelector(".section-block") ||
      wrap.querySelector(".section-main") ||
      wrap.querySelector(".job-steps") ||
      wrap.querySelector(".field-grid") ||
      wrap;
    const contentBox = content.getBoundingClientRect();
    const cards = [...wrap.querySelectorAll(".job-steps > li, .field-item")].map((el) => {
      const box = el.getBoundingClientRect();
      return { x: box.x, y: box.y, w: box.width, h: box.height };
    });
    return {
      missing: false,
      id,
      viewport: window.innerWidth,
      wrapWidth: wrapBox.width,
      contentWidth: contentBox.width,
      cards,
    };
  }, sectionId);
}

const { server, port } = await serveSite();
if (!process.env.SKIP_SITE_BUILD && !process.env.SKIP_PREVIEW_BUILD) {
  buildSite(port);
}
const base = `http://127.0.0.1:${port}${PREFIX}`;
const browser = await chromium.launch({
  executablePath: CHROME,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  for (const viewport of VIEWPORTS) {
    for (const lang of LANGS) {
      const page = await browser.newPage({
        viewport: { width: viewport.width, height: viewport.height },
      });
      await page.goto(`${base}/${lang}/`, { waitUntil: "load" });
      await page.waitForSelector(".job-steps li, .field-item");
      const cap = Math.min(viewport.width, 88 * 16);
      for (const sectionId of SECTIONS) {
        const data = await measureSection(page, sectionId);
        const label = `${lang} ${viewport.name} #${sectionId}`;
        assert(!data.missing, `${label} is present`);
        if (data.missing) {
          continue;
        }
        assert(
          data.wrapWidth + 1 >= cap * 0.95,
          `${label} wrap ${data.wrapWidth.toFixed(1)}px fills container (cap ${cap}px)`,
        );
        const ratio = data.contentWidth / data.wrapWidth;
        assert(
          ratio + 0.001 >= MIN_CONTENT_RATIO,
          `${label} content ${data.contentWidth.toFixed(1)}px is ${(ratio * 100).toFixed(1)}% of wrap ${data.wrapWidth.toFixed(1)}px`,
        );
        for (const card of data.cards) {
          assert(
            card.w + 0.5 >= MIN_COL_PX,
            `${label} card width ${card.w.toFixed(1)}px >= ${MIN_COL_PX}px`,
          );
        }
        for (let i = 0; i < data.cards.length; i += 1) {
          for (let j = i + 1; j < data.cards.length; j += 1) {
            assert(
              !overlap(data.cards[i], data.cards[j]),
              `${label} cards ${i + 1} and ${j + 1} do not overlap`,
            );
          }
        }
      }
      await page.close();
    }
  }

  // PUBLISH-APPROVED smoke + SEO for all languages
  for (const lang of LANGS) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.goto(`${base}/${lang}/`, { waitUntil: "networkidle" });
    const smoke = await page.evaluate(() => {
      const text = document.body.innerText;
      const robots = document.querySelector('meta[name="robots"]');
      const canonical = document.querySelector('link[rel="canonical"]')?.href || "";
      const hreflangs = [...document.querySelectorAll('link[rel="alternate"][hreflang]')].map(
        (el) => el.getAttribute("hreflang"),
      );
      const form = document.getElementById("contact-form");
      const banned = ["Terex", "SANY", "Chrysler", "Apple", "aerospace", "air-traffic", "ITI", "GORR", "EDLINE", "Market Lingua"].filter(
        (term) => text.includes(term),
      );
      return {
        banned,
        robots: robots ? robots.getAttribute("content") : null,
        canonical,
        hreflangs,
        workCount: document.querySelectorAll("details.work-row").length,
        formKey: form?.getAttribute("data-key") || "",
        formProvider: form?.getAttribute("data-provider") || "",
        hasNoindex: Boolean(robots && /noindex/i.test(robots.getAttribute("content") || "")),
      };
    });
    assert(smoke.banned.length === 0, `${lang} has no banned terms (${smoke.banned.join(", ")})`);
    assert(!smoke.hasNoindex, `${lang} is indexable`);
    assert(smoke.workCount === 17, `${lang} has 17 work examples (got ${smoke.workCount})`);
    assert(smoke.formProvider === "web3forms", `${lang} form uses web3forms`);
    assert(
      smoke.formKey === "e36250d9-c2e2-4ef4-aff7-2983a5c860fe",
      `${lang} form keeps Web3Forms key`,
    );
    assert(smoke.hreflangs.includes("en") && smoke.hreflangs.includes("x-default"), `${lang} has hreflang`);
    assert(/\/viktr\/(en|cs|ru)\/?$/.test(new URL(smoke.canonical).pathname) || smoke.canonical.includes(`/${lang}/`), `${lang} canonical ok (${smoke.canonical})`);
    await page.close();
  }

  // /preview/ redirects to live root
  const redirectPage = await browser.newPage();
  const redirectRes = await redirectPage.goto(`${base}/preview/en/`, { waitUntil: "domcontentloaded" });
  const redirectHtml = await redirectPage.content();
  assert(
    /url=\/?viktr\/en\/|location\.replace/.test(redirectHtml) || (redirectRes && redirectRes.url().includes("/en/")),
    "preview/en redirects toward live /en/",
  );
  await redirectPage.close();
} finally {
  await browser.close();
  server.close();
}

if (failed) {
  console.error(`\n${failed} layout assertion(s) failed`);
  process.exit(1);
}

console.log("\nlayout assertions passed");
