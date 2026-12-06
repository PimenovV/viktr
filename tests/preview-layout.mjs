import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PREVIEW_DIR = path.join(ROOT, "_preview");
const PREFIX = "/viktr/preview";
const CHROME = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";
const MIN_CONTENT_RATIO = 0.8;
const MIN_COL_PX = 180;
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
  let filePath = path.join(PREVIEW_DIR, relative);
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

function servePreview() {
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

function buildPreview(port) {
  const result = spawnSync("npx", ["eleventy", "--output=_preview"], {
    cwd: ROOT,
    env: {
      ...process.env,
      PREVIEW: "1",
      PATH_PREFIX: "/viktr/preview/",
      SITE_URL: `http://127.0.0.1:${port}/viktr/preview`,
    },
    encoding: "utf8",
  });
  if (result.status !== 0) {
    throw new Error(result.stderr || result.stdout || "preview build failed");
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
    const content =
      wrap.querySelector(".job-steps") || wrap.querySelector(".field-grid") || wrap;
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

const { server, port } = await servePreview();
if (!process.env.SKIP_PREVIEW_BUILD) {
  buildPreview(port);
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
} finally {
  await browser.close();
  server.close();
}

if (failed) {
  console.error(`\n${failed} preview layout assertion(s) failed`);
  process.exit(1);
}

console.log("\npreview layout assertions passed");
