import { chromium } from "playwright-core";

const BASE = (process.env.BASE_URL || "http://127.0.0.1:43123/viktr").replace(/\/+$/, "");
const CHROME = process.env.CHROME_PATH || "/usr/local/bin/google-chrome";
const SECTIONS = ["services", "process", "work", "specializations", "about", "tools", "contact"];
const VIEWPORTS = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "1536x864", width: 1536, height: 864 },
  { name: "390x844", width: 390, height: 844 },
];

let failed = 0;

function assert(cond, message) {
  if (!cond) {
    failed += 1;
    console.error(`FAIL  ${message}`);
  } else {
    console.log(`ok    ${message}`);
  }
}

async function launch() {
  return chromium.launch({
    executablePath: CHROME,
    args: ["--no-sandbox", "--disable-gpu"],
  });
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
          timer = setTimeout(finish, 140);
        }
        window.addEventListener("scroll", onScroll, { passive: true });
        timer = setTimeout(finish, 400);
      }),
  );
}

async function openNavIfNeeded(page) {
  const toggle = page.locator("[data-nav-toggle]");
  if (await toggle.isVisible()) {
    const expanded = await toggle.getAttribute("aria-expanded");
    if (expanded !== "true") {
      await toggle.click();
      await page.waitForSelector("[data-nav-panel].is-open");
    }
  }
}

async function measure(page, id) {
  return page.evaluate((sectionId) => {
    const header = document.querySelector(".header-inner") || document.querySelector(".site-header");
    const target = document.getElementById(sectionId);
    if (!header || !target) {
      return { missing: true, sectionId };
    }
    const headerBottom = header.getBoundingClientRect().bottom;
    const headingTop = target.getBoundingClientRect().top;
    const canScrollMore =
      window.scrollY + window.innerHeight < document.documentElement.scrollHeight - 6;
    const active = document.querySelector(`.site-nav a[data-nav-section="${sectionId}"]`);
    return {
      missing: false,
      headerBottom,
      headingTop,
      offset: headingTop - headerBottom,
      canScrollMore,
      hash: window.location.hash,
      active: active ? active.getAttribute("aria-current") : null,
    };
  }, id);
}

async function testNavOffsets(browser) {
  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      colorScheme: "light",
    });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
    await page.waitForSelector(".hero-portrait img");
    await page.waitForFunction(() => document.documentElement.style.getPropertyValue("--header-offset"));

    for (const id of SECTIONS) {
      await openNavIfNeeded(page);
      await page.locator(`.site-nav a[data-nav-section="${id}"]`).click();
      await waitForScrollSettle(page);
      const m = await measure(page, id);
      if (m.missing) {
        assert(false, `${vp.name} #${id} target missing`);
        continue;
      }
      assert(m.hash === `#${id}`, `${vp.name} hash is #${id} (got ${m.hash})`);
      assert(m.headingTop >= m.headerBottom - 3, `${vp.name} #${id} heading not under header (offset ${m.offset.toFixed(1)}px)`);
      if (m.canScrollMore) {
        assert(m.offset <= 28, `${vp.name} #${id} heading just below header (offset ${m.offset.toFixed(1)}px)`);
      }
      assert(m.active === "true", `${vp.name} #${id} nav aria-current=true (got ${m.active})`);
    }

    await openNavIfNeeded(page);
    await page.locator('.site-nav a[data-nav-section="blog"]').click();
    await page.waitForURL(/\/en\/blog\//);
    assert(page.url().includes("/en/blog/"), `${vp.name} Blog nav goes to /en/blog/`);

    await context.close();
  }
}

async function testLangSwitch(browser) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE}/en/?utm=nav`, { waitUntil: "networkidle" });
  await page.waitForSelector("#process");
  await page.locator('.site-nav a[data-nav-section="process"]').click();
  await waitForScrollSettle(page);
  const before = await measure(page, "process");

  await page.locator('.lang-switch a[data-lang="cs"]').click();
  await page.waitForURL(/\/cs\//);
  await page.waitForSelector("#process");
  await waitForScrollSettle(page);
  const after = await measure(page, "process");
  const url = new URL(page.url());
  assert(url.pathname.endsWith("/cs/") || url.pathname.endsWith("/cs"), `lang switch path is /cs/ (got ${url.pathname})`);
  assert(url.hash === "#process", `lang switch keeps #process (got ${url.hash})`);
  assert(url.search === "?utm=nav", `lang switch keeps query (got ${url.search})`);
  assert(after.headingTop >= after.headerBottom - 3, `CS #process heading not under header (offset ${after.offset.toFixed(1)}px)`);
  if (before.canScrollMore && after.canScrollMore) {
    assert(Math.abs(after.offset - before.offset) <= 16, `lang switch preserves offset (en ${before.offset.toFixed(1)} vs cs ${after.offset.toFixed(1)})`);
  }

  await page.locator('.lang-switch a[data-lang="ru"]').click();
  await page.waitForURL(/\/ru\//);
  const ru = new URL(page.url());
  assert(ru.hash === "#process" && ru.search === "?utm=nav", `RU keeps hash+query (${ru.search}${ru.hash})`);

  await context.close();
}

async function testProcessSteps(browser) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-process-root] [data-progress-dot]");

  const dots = page.locator("[data-process-root] [data-progress-dot]");
  assert((await dots.count()) === 8, `process has 8 clickable dots (got ${await dots.count()})`);

  await dots.nth(4).click();
  await waitForScrollSettle(page);
  const step = await measure(page, "process-step-5");
  assert(step.hash === "#process-step-5", `dot 05 sets #process-step-5 (got ${step.hash})`);
  assert(!step.missing, "process-step-5 target exists");
  assert(step.headingTop >= step.headerBottom - 3, `step 5 not under header (offset ${step.offset.toFixed(1)}px)`);
  if (step.canScrollMore) {
    assert(step.offset <= 28, `step 5 just below header (offset ${step.offset.toFixed(1)}px)`);
  }

  await page.locator('.lang-switch a[data-lang="cs"]').click();
  await page.waitForURL(/\/cs\//);
  await page.waitForSelector("#process-step-5");
  await waitForScrollSettle(page);
  const cs = new URL(page.url());
  const after = await measure(page, "process-step-5");
  assert(cs.hash === "#process-step-5", `lang switch keeps #process-step-5 (got ${cs.hash})`);
  assert(after.headingTop >= after.headerBottom - 3, `CS step 5 not under header (offset ${after.offset.toFixed(1)}px)`);

  await context.close();
}

async function testWorkTabs(browser) {
  const desktop = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await desktop.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-work-root] [data-work-tab]");

  const tabs = page.locator("[data-work-tab]");
  assert((await tabs.count()) === 4, `work has 4 tabs (got ${await tabs.count()})`);
  assert((await tabs.nth(0).getAttribute("aria-selected")) === "true", "first work tab selected by default");
  assert(await page.locator("#work-tyre-sops").isVisible(), "first work panel visible by default");

  await page.goto(`${BASE}/en/#work-patents`, { waitUntil: "networkidle" });
  await page.waitForSelector("#work-patents");
  await waitForScrollSettle(page);
  const deep = await measure(page, "work-patents");
  assert(deep.hash === "#work-patents", `deep link keeps #work-patents (got ${deep.hash})`);
  assert(await page.locator("#work-patents").isVisible(), "deep link shows patents panel");
  assert((await page.locator('[data-work-id="patents"][data-work-tab]').getAttribute("aria-selected")) === "true", "deep link selects patents tab");
  assert(deep.headingTop >= deep.headerBottom - 3, `work panel not under header (offset ${deep.offset.toFixed(1)}px)`);

  await tabs.nth(1).click();
  await waitForScrollSettle(page);
  const second = await measure(page, "work-mech-power-docs");
  assert(second.hash === "#work-mech-power-docs", `second tab sets hash (got ${second.hash})`);
  assert(await page.locator("#work-mech-power-docs").isVisible(), "second work panel visible");

  await page.locator('[data-work-id="tyre-sops"][data-work-tab]').focus();
  await page.keyboard.press("ArrowDown");
  assert((await page.locator('[data-work-id="mech-power-docs"][data-work-tab]').getAttribute("aria-selected")) === "true", "ArrowDown selects the next work tab");

  await page.locator('.lang-switch a[data-lang="cs"]').click();
  await page.waitForURL(/\/cs\//);
  await waitForScrollSettle(page);
  const cs = new URL(page.url());
  assert(cs.hash === "#work-mech-power-docs", `lang switch keeps work hash (got ${cs.hash})`);
  assert(await page.locator("#work-mech-power-docs").isVisible(), "CS shows the same work item");
  await desktop.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobile.newPage();
  await mPage.emulateMedia({ reducedMotion: "reduce" });
  await mPage.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  await mPage.waitForSelector("[data-work-root] [data-work-tab]");
  const expanded = await mPage.locator("[data-work-tab]").nth(0).getAttribute("aria-expanded");
  assert(expanded === "true", `mobile first work button is expanded (got ${expanded})`);
  await mPage.locator("[data-work-tab]").nth(2).click();
  await waitForScrollSettle(mPage);
  assert(await mPage.locator("#work-patents").isVisible(), "mobile accordion shows patents details inline");
  const afterClick = await mPage.locator("[data-work-tab]").nth(2).getAttribute("aria-expanded");
  assert(afterClick === "true", "mobile patents button expanded");
  await mobile.close();
}

async function testSpecLinks(browser) {
  const context = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE}/en/#spec-automotive`, { waitUntil: "networkidle" });
  await page.waitForSelector("#spec-automotive");
  await waitForScrollSettle(page);
  const spec = await measure(page, "spec-automotive");
  assert(spec.hash === "#spec-automotive", `deep link keeps #spec-automotive (got ${spec.hash})`);
  assert(spec.headingTop >= spec.headerBottom - 3, `spec card not under header (offset ${spec.offset.toFixed(1)}px)`);
  assert((await page.locator(".spec-card").count()) === 5, "five specialisation cards");
  assert((await page.locator("#spec-chemical .spec-examples a").count()) === 0, "chemical spec hides examples when none match");
  assert((await page.locator("#spec-automotive .spec-examples a").count()) >= 1, "automotive spec lists matching work");

  await page.locator('#spec-automotive .spec-examples a[href="#work-tyre-sops"]').click();
  await waitForScrollSettle(page);
  const work = await measure(page, "work-tyre-sops");
  assert(work.hash === "#work-tyre-sops", `spec example opens #work-tyre-sops (got ${work.hash})`);
  assert(await page.locator("#work-tyre-sops").isVisible(), "work item selected from spec link");
  assert(await page.locator('#work-tyre-sops a[href="#spec-automotive"]').isVisible(), "work panel links back to the spec");

  await page.locator('#work-tyre-sops a[href="#spec-automotive"]').click();
  await waitForScrollSettle(page);
  const back = await measure(page, "spec-automotive");
  assert(back.hash === "#spec-automotive", `work spec tag returns to #spec-automotive (got ${back.hash})`);
  await context.close();
}

async function testFooterContact(browser) {
  const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await context.newPage();
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  const siteLink = page.locator('.footer-links a[href$="/"]').first();
  const mailLink = page.locator('.footer-links a[href^="mailto:pimenov@protonmail.com"]');
  const linkedin = page.locator('.footer-links a[href="https://www.linkedin.com/in/viktrpi/"]');
  assert((await siteLink.textContent() || "").includes("pimenovv.github.io/viktr"), "footer shows site host from site.url");
  assert((await mailLink.count()) === 1, "footer has mailto email");
  assert((await linkedin.getAttribute("target")) === "_blank", "footer LinkedIn opens in a new tab");
  assert((await linkedin.getAttribute("rel")) === "noopener", "footer LinkedIn has rel=noopener");
  const contactForm = page.locator("#contact-form");
  assert((await page.locator('#contact-form a[href="mailto:pimenov@protonmail.com"]').count()) === 1, "form keeps a plain email link");
  assert((await contactForm.getAttribute("data-provider")) === "web3forms", "form uses Web3Forms");
  assert(!(await contactForm.getAttribute("action") || "").startsWith("mailto:"), "form has no mailto action");
  assert((await contactForm.getAttribute("data-from-name")) === "pimenov website", "form from_name is pimenov website");
  assert((await page.locator('#contact-form input[name="botcheck"]').count()) === 1, "form includes a honeypot field");
  await context.close();
}

async function testRootRedirect(browser) {
  const cases = [
    { languages: ["cs-CZ", "cs"], expect: "/cs/" },
    { languages: ["sk-SK", "sk"], expect: "/cs/" },
    { languages: ["ru-RU", "ru"], expect: "/ru/" },
    { languages: ["uk-UA", "uk"], expect: "/ru/" },
    { languages: ["be-BY"], expect: "/ru/" },
    { languages: ["kk-KZ"], expect: "/ru/" },
    { languages: ["de-DE", "en-GB"], expect: "/en/" },
  ];

  for (const test of cases) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await context.addInitScript((langs) => {
      Object.defineProperty(navigator, "languages", { get: () => langs });
      Object.defineProperty(navigator, "language", { get: () => langs[0] });
    }, test.languages);
    const page = await context.newPage();
    await page.goto(`${BASE}/`, { waitUntil: "networkidle" });
    await page.waitForURL(new RegExp(`${test.expect.replace("/", "\\/")}`));
    assert(page.url().includes(test.expect), `root ${test.languages[0]} → ${test.expect} (got ${page.url()})`);
    await context.close();
  }

  const saved = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await saved.addInitScript(() => {
    localStorage.setItem("viktr:lang", "ru");
    Object.defineProperty(navigator, "languages", { get: () => ["cs-CZ", "cs"] });
  });
  const savedPage = await saved.newPage();
  await savedPage.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await savedPage.waitForURL(/\/ru\//);
  assert(savedPage.url().includes("/ru/"), `root prefers saved lang ru over cs browser (got ${savedPage.url()})`);
  await saved.close();

  const direct = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await direct.addInitScript(() => {
    Object.defineProperty(navigator, "languages", { get: () => ["cs-CZ", "cs"] });
  });
  const directPage = await direct.newPage();
  await directPage.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  assert(new URL(directPage.url()).pathname.includes("/en/"), `direct /en/ is not redirected (got ${directPage.url()})`);
  await direct.close();

  const bot = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    userAgent: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  });
  const botPage = await bot.newPage();
  await botPage.goto(`${BASE}/`, { waitUntil: "networkidle" });
  await botPage.waitForTimeout(400);
  const botPath = new URL(botPage.url()).pathname;
  assert(/\/viktr\/?$/.test(botPath), `Googlebot stays on root (got ${botPage.url()})`);
  await bot.close();
}

const browser = await launch();
try {
  await testNavOffsets(browser);
  await testLangSwitch(browser);
  await testProcessSteps(browser);
  await testWorkTabs(browser);
  await testSpecLinks(browser);
  await testFooterContact(browser);
  await testRootRedirect(browser);
} finally {
  await browser.close();
}

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nAll nav/lang checks passed");
