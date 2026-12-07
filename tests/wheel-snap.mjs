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
const LANGS = ["en", "cs", "ru"];
const VIEWPORTS = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "1024x768", width: 1024, height: 768 },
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

async function waitForScrollSettle(page) {
  await page.evaluate(
    () =>
      new Promise((resolve) => {
        let timer;
        function finish() {
          window.removeEventListener("scroll", onScroll);
          resolve();
        }
        function onScroll() {
          clearTimeout(timer);
          timer = setTimeout(finish, 160);
        }
        window.addEventListener("scroll", onScroll, { passive: true });
        timer = setTimeout(finish, 500);
      }),
  );
}

async function sectionState(page) {
  return page.evaluate(() => {
    const offset =
      Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue("--header-offset"),
      ) || 56;
    const sections = [...document.querySelectorAll("[data-snap-section]")].map((el) => ({
      id: el.id,
      top: el.getBoundingClientRect().top,
    }));
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    return {
      scrollY: window.scrollY,
      maxY,
      atBottom: window.scrollY >= maxY - 4,
      offset,
      snapType: getComputedStyle(document.documentElement).scrollSnapType,
      hasSnapClass: document.documentElement.classList.contains("preview-section-snap"),
      sections,
    };
  });
}

function nearestSection(state) {
  let best = state.sections[0];
  let bestDist = Infinity;
  for (const section of state.sections) {
    const dist = Math.abs(section.top - state.offset);
    if (dist < bestDist) {
      best = section;
      bestDist = dist;
    }
  }
  return { ...best, dist: bestDist };
}

async function wheelUp(page) {
  // One intentional burst; handler debounces ~80ms then locks ~650ms.
  await page.mouse.wheel(0, -120);
  await page.waitForTimeout(120);
  await page.waitForTimeout(700);
  await waitForScrollSettle(page);
}

const { server, port } = await serveSite();
if (!process.env.SKIP_SITE_BUILD) {
  buildSite(port);
}
const base = `http://127.0.0.1:${port}${PREFIX}`;
const browser = await chromium.launch({
  executablePath: CHROME,
  args: ["--no-sandbox", "--disable-gpu"],
});

try {
  for (const vp of VIEWPORTS) {
    for (const lang of LANGS) {
      const page = await browser.newPage({
        viewport: { width: vp.width, height: vp.height },
        hasTouch: false,
      });
      // Force fine pointer + desktop snap conditions
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(`${base}/${lang}/`, { waitUntil: "networkidle" });
      await page.waitForSelector("[data-snap-section]");
      await page.waitForFunction(() =>
        document.documentElement.classList.contains("preview-section-snap"),
      );

      const boot = await sectionState(page);
      assert(boot.hasSnapClass, `${lang} ${vp.name} snap class is on`);
      assert(
        !boot.snapType || boot.snapType === "none",
        `${lang} ${vp.name} CSS scroll-snap is off (got ${boot.snapType})`,
      );

      const ids = boot.sections.map((s) => s.id);
      assert(ids[ids.length - 1] === "contact", `${lang} ${vp.name} last snap unit is contact`);

      await page.evaluate(() => {
        const max = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
        window.scrollTo({ top: max, behavior: "auto" });
      });
      await page.waitForTimeout(80);
      const bottom = await sectionState(page);
      assert(bottom.atBottom, `${lang} ${vp.name} scrolled to max`);

      // Wheel up through every prior section (contact → … → hero)
      const expected = [...ids].reverse().slice(1);
      for (let i = 0; i < expected.length; i += 1) {
        const beforeY = (await sectionState(page)).scrollY;
        await wheelUp(page);
        const state = await sectionState(page);
        const near = nearestSection(state);
        assert(
          near.id === expected[i],
          `${lang} ${vp.name} wheel-up step ${i + 1} lands on #${expected[i]} (got #${near.id}, topΔ=${near.dist.toFixed(1)})`,
        );
        assert(
          near.dist <= 36,
          `${lang} ${vp.name} #${expected[i]} top under header (Δ ${near.dist.toFixed(1)}px)`,
        );
        assert(
          state.scrollY < beforeY - 40,
          `${lang} ${vp.name} step ${i + 1} moves up by a section (Δ ${(beforeY - state.scrollY).toFixed(1)}px)`,
        );
      }

      await page.close();
    }
  }
} finally {
  await browser.close();
  server.close();
}

if (failed) {
  console.error(`\n${failed} wheel-snap assertion(s) failed`);
  process.exit(1);
}

console.log("\nwheel-snap checks passed");
