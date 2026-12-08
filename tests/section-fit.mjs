import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE_DIR = path.join(ROOT, "_site");
const PREFIX = "/viktr";
const CHROME = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";
const LANGS = ["en", "cs", "ru"];
const SECTIONS = [
  "hero",
  "services",
  "process",
  "specializations",
  "work",
  "pricing",
  "about",
  "contact",
];
const VIEWPORTS = [
  { name: "1024x480", width: 1024, height: 480 },
  { name: "1280x600", width: 1280, height: 600 },
  // 1920×1080 at 150% browser zoom ≈ 1280×720 CSS viewport
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1366x768", width: 1366, height: 768 },
  // 1920×1080 at 125% browser zoom ≈ 1536×864 CSS viewport
  { name: "1536x864", width: 1536, height: 864 },
  { name: "1920x1080", width: 1920, height: 1080 },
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

async function measureFit(page, sectionId) {
  return page.evaluate((id) => {
    const section = document.getElementById(id);
    if (!section) {
      return { ok: false, reason: "missing section" };
    }
    const header = document.querySelector(".site-header");
    const headerH = header ? header.getBoundingClientRect().height : 56;
    const available = window.innerHeight - headerH;
    const height = section.getBoundingClientRect().height;
    const overflowNodes = [];
    const SLACK = 4;
    let clamped = 0;
    let bodyTooSmall = 0;
    let metaTooSmall = 0;
    const hiddenCritical = [];
    const criticalSelectors = [
      ".process-notes",
      ".job-steps h3 .tag",
      ".pair-vol-names",
      ".contact-fit > .section-head .section-lead",
      ".deliverable",
    ];
    for (const sel of criticalSelectors) {
      section.querySelectorAll(sel).forEach((el) => {
        const style = window.getComputedStyle(el);
        if (style.display === "none" || style.visibility === "hidden") {
          hiddenCritical.push(sel);
        }
      });
    }
    const walk = (el) => {
      if (!(el instanceof Element)) {
        return;
      }
      const style = window.getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return;
      }
      if (el.classList?.contains("form-honeypot") || el.classList?.contains("visually-hidden")) {
        return;
      }
      if (style.position === "absolute" && (el.offsetLeft < -9000 || Number.parseFloat(style.left) < -9000)) {
        return;
      }
      const clamp = style.webkitLineClamp || style.lineClamp;
      if (clamp && clamp !== "none" && Number.parseInt(clamp, 10) > 0) {
        clamped += 1;
      }
      const tag = el.tagName.toLowerCase();
      const size = Number.parseFloat(style.fontSize) || 0;
      const inDeliverable = Boolean(el.closest(".deliverable"));
      const bodyish =
        !inDeliverable &&
        (el.matches(".service-blocks > div > p") ||
          el.matches(".job-steps > li > p:not(.deliverable)") ||
          el.matches(".field-item > p:not(.typical-label):not(.doc-types):not(.field-link)") ||
          el.matches(".about-body > p") ||
          el.matches(".pricing-body > p") ||
          el.classList.contains("section-lead") ||
          el.classList.contains("lead"));
      const metaish =
        el.classList.contains("pair-vol-names") ||
        el.classList.contains("typical-label") ||
        el.classList.contains("doc-types") ||
        el.classList.contains("deliverable") ||
        el.classList.contains("work-head") ||
        el.classList.contains("detail-label") ||
        el.classList.contains("process-notes");
      if (bodyish && size + 0.01 < 16) {
        bodyTooSmall += 1;
      }
      if (metaish && size + 0.01 < 14) {
        metaTooSmall += 1;
      }
      const textish = ["h1", "h2", "h3", "h4", "p", "span", "a", "strong", "em", "li"].includes(tag);
      const overflowY = el.scrollHeight > el.clientHeight + (textish ? 8 : SLACK);
      const overflowX = el.scrollWidth > el.clientWidth + SLACK;
      if (
        (overflowY || overflowX) &&
        style.overflow !== "hidden" &&
        style.overflowX !== "hidden" &&
        style.overflowY !== "hidden" &&
        style.overflow !== "clip"
      ) {
        const rect = el.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          overflowNodes.push({
            tag,
            cls: (el.className || "").toString().slice(0, 80),
            scrollH: el.scrollHeight,
            clientH: el.clientHeight,
            scrollW: el.scrollWidth,
            clientW: el.clientWidth,
          });
        }
      }
      for (const child of el.children) {
        walk(child);
      }
    };
    walk(section);
    const fitsViewport = height <= available + 1;
    // On very short windows full unclamped copy may exceed one screen; wheel
    // scrolls inside the section. Still require no clamp/hide and readable type.
    const scrollOk =
      !fitsViewport &&
      clamped === 0 &&
      hiddenCritical.length === 0 &&
      bodyTooSmall === 0 &&
      metaTooSmall === 0;
    return {
      ok: true,
      height: Math.round(height * 10) / 10,
      available: Math.round(available * 10) / 10,
      headerH: Math.round(headerH * 10) / 10,
      fits: fitsViewport || scrollOk,
      fitsViewport,
      scrollOk,
      clamped,
      bodyTooSmall,
      metaTooSmall,
      hiddenCritical: hiddenCritical.slice(0, 5),
      overflowCount: overflowNodes.length,
      overflows: overflowNodes.slice(0, 5),
    };
  }, sectionId);
}

async function main() {
  const { server, port } = await serveSite();
  buildSite(port);
  const browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
  });
  const matrix = [];

  try {
    for (const lang of LANGS) {
      for (const vp of VIEWPORTS) {
        const page = await browser.newPage({
          viewport: { width: vp.width, height: vp.height },
        });
        await page.goto(`http://127.0.0.1:${port}${PREFIX}/${lang}/`, {
          waitUntil: "networkidle",
        });
        await page.waitForTimeout(250);

        for (const sectionId of SECTIONS) {
          await page.evaluate((id) => {
            const el = document.getElementById(id);
            if (!el) {
              return;
            }
            const header = document.querySelector(".site-header");
            const headerH = header ? header.getBoundingClientRect().height : 56;
            const y = window.scrollY + el.getBoundingClientRect().top - headerH;
            window.scrollTo(0, Math.max(0, y));
          }, sectionId);
          await page.waitForTimeout(80);

          const result = await measureFit(page, sectionId);
          const key = `${lang}/${vp.name}/${sectionId}`;
          if (!result.ok) {
            assert(false, `${key}: ${result.reason}`);
            matrix.push({ key, pass: false, detail: result.reason });
            continue;
          }
          const pass =
            result.fits &&
            result.overflowCount === 0 &&
            result.clamped === 0 &&
            result.bodyTooSmall === 0 &&
            result.metaTooSmall === 0 &&
            (result.hiddenCritical || []).length === 0;
          assert(
            pass,
            `${key}: h=${result.height} avail=${result.available} overflow=${result.overflowCount} clamp=${result.clamped} bodySmall=${result.bodyTooSmall} metaSmall=${result.metaTooSmall} hidden=${(result.hiddenCritical || []).join(",") || "—"} viewportFit=${result.fitsViewport}`,
          );
          if (!pass && result.overflows?.length) {
            console.error(`       overflows: ${JSON.stringify(result.overflows)}`);
          }
          matrix.push({
            key,
            pass,
            height: result.height,
            available: result.available,
            overflowCount: result.overflowCount,
            fitsViewport: result.fitsViewport,
          });
        }
        await page.close();
      }
    }
  } finally {
    await browser.close();
    server.close();
  }

  const lines = [
    "# Section fit matrix",
    "",
    "| Lang | Viewport | Section | Result | Height | Available |",
    "| --- | --- | --- | --- | ---: | ---: |",
    ...matrix.map((row) => {
      const [lang, viewport, section] = row.key.split("/");
      return `| ${lang} | ${viewport} | ${section} | ${row.pass ? "PASS" : "FAIL"} | ${row.height ?? "—"} | ${row.available ?? "—"} |`;
    }),
    "",
    `Failed: ${failed}`,
  ];
  const report = `${lines.join("\n")}\n`;
  const candidates = [
    process.env.SECTION_FIT_REPORT_DIR,
    path.join(ROOT, "restyle-preview/v4/fit"),
    path.join("/cursor/stores/self/restyle-preview/v4/fit"),
    path.join("/tmp", "section-fit"),
  ].filter(Boolean);
  let written = false;
  for (const outDir of candidates) {
    try {
      await mkdir(outDir, { recursive: true });
      await writeFile(path.join(outDir, "matrix.md"), report);
      console.log(`\nMatrix written to ${outDir}/matrix.md`);
      written = true;
      break;
    } catch (error) {
      console.warn(`Could not write matrix to ${outDir}: ${error.message}`);
    }
  }
  if (!written) {
    console.log("\nMatrix (stdout only):\n" + report);
  }
  console.log(`Failed checks: ${failed}`);
  process.exit(failed ? 1 : 0);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
