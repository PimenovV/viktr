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
    const blogLink = page.locator('.site-nav a[data-nav-section="blog"]');
    if ((await blogLink.count()) > 0) {
      await blogLink.click();
      await page.waitForURL(/\/en\/blog\//);
      assert(page.url().includes("/en/blog/"), `${vp.name} Blog nav goes to /en/blog/`);
    } else {
      assert(true, `${vp.name} Blog nav hidden until the first post`);
    }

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

async function testLangSwitchFromEverySection(browser) {
  const viewports = [
    { name: "1920x1080", width: 1920, height: 1080 },
    { name: "390x844", width: 390, height: 844 },
  ];
  const langs = ["en", "cs", "ru"];
  const nextLang = { en: "cs", cs: "ru", ru: "en" };

  for (const vp of viewports) {
    for (const lang of langs) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${BASE}/${lang}/`, { waitUntil: "networkidle" });

      for (const id of SECTIONS) {
        await openNavIfNeeded(page);
        await page.locator(`.site-nav a[data-nav-section="${id}"]`).click();
        await waitForScrollSettle(page);
        await page.evaluate((sectionId) => {
          const heading = document.getElementById(sectionId);
          const box = heading?.closest("section") || heading;
          if (!box) {
            return;
          }
          const mid = window.scrollY + box.getBoundingClientRect().top + Math.min(box.getBoundingClientRect().height * 0.45, 220);
          window.scrollTo(0, Math.max(0, mid));
        }, id);
        await waitForScrollSettle(page);

        const target = nextLang[lang];
        await openNavIfNeeded(page);
        await page.locator(`.lang-switch a[data-lang="${target}"]`).click();
        await page.waitForURL(new RegExp(`/${target}/`));
        await waitForScrollSettle(page);
        const landed = await page.evaluate((sectionId) => {
          const heading = document.getElementById(sectionId);
          const box = heading?.closest("section") || heading;
          const header = document.querySelector(".header-inner") || document.querySelector(".site-header");
          if (!box || !header) {
            return { missing: true };
          }
          const probe = header.getBoundingClientRect().bottom + 8;
          const rect = box.getBoundingClientRect();
          return {
            missing: false,
            hash: window.location.hash,
            headingTop: heading.getBoundingClientRect().top,
            headerBottom: header.getBoundingClientRect().bottom,
            inView: rect.top <= probe + 48 && rect.bottom > probe,
          };
        }, id);
        const label = `${lang}→${target} ${vp.name} #${id}`;
        if (landed.missing) {
          assert(false, `${label} section missing after switch`);
        } else {
          assert(landed.hash === `#${id}`, `${label} keeps hash (got ${landed.hash})`);
          assert(landed.inView, `${label} stays in that section`);
        }

        await openNavIfNeeded(page);
        await page.locator(`.lang-switch a[data-lang="${lang}"]`).click();
        await page.waitForURL(new RegExp(`/${lang}/`));
        await waitForScrollSettle(page);
      }

      await context.close();
    }
  }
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
  const aligned = await page.evaluate(() => {
    const current = document.querySelector("[data-progress-dot][aria-current='step']");
    const art = document.querySelector("[data-art-stage].is-active");
    return {
      current: current ? current.getAttribute("data-progress-dot") : null,
      art: art ? art.getAttribute("data-art-stage") : null,
      label: document.querySelector("[data-progress-meta]")?.textContent?.replace(/\s+/g, " ").trim() || "",
      title: document.querySelector("[data-progress-title]")?.textContent?.replace(/\s+/g, " ").trim() || "",
    };
  });
  assert(aligned.current === "4", `step 5 button is aria-current (got ${aligned.current})`);
  assert(aligned.art === "4", `step 5 art is active (got ${aligned.art})`);
  assert(aligned.label.includes("5") && aligned.label.includes("8"), `step 5 status is Step 5 of 8 (got ${aligned.label})`);
  assert(aligned.title.toLowerCase().includes("peer review"), `step 5 nav title shown (got ${aligned.title})`);

  await page.locator('.lang-switch a[data-lang="cs"]').click();
  await page.waitForURL(/\/cs\//);
  await page.waitForSelector("#process");
  await waitForScrollSettle(page);
  const cs = new URL(page.url());
  const after = await measure(page, "process");
  assert(cs.hash === "#process" || cs.hash === "#process-step-5", `lang switch stays in process (got ${cs.hash})`);
  assert(after.headingTop >= after.headerBottom - 80, `CS process section is still in view`);

  await context.close();
}

const PROCESS_ART_VIEWPORTS = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "1536x864", width: 1536, height: 864 },
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "1024x768", width: 1024, height: 768 },
];

const PROCESS_FIT_VIEWPORTS = [
  ...PROCESS_ART_VIEWPORTS,
  { name: "1024x600", width: 1024, height: 600 },
];

async function testProcessStickyFit(browser) {
  for (const lang of ["en", "cs", "ru"]) {
    for (const vp of PROCESS_FIT_VIEWPORTS) {
      const expectSticky = vp.width > 900 && vp.height > 620;
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${BASE}/${lang}/`, { waitUntil: "networkidle" });
      await openNavIfNeeded(page);
      await page.locator('.site-nav a[data-nav-section="process"]').click();
      await waitForScrollSettle(page);

      const fit = await page.evaluate(() => {
        const panel = document.querySelector(".process-story-sticky");
        const heading = document.querySelector(".process-heading h2");
        const intro = document.querySelector(".process-heading h2 + p");
        const lastDot = document.querySelector("[data-progress-dot='7']");
        const art = document.querySelector("[data-process-art]");
        const slot = document.querySelector(".process-story-art-slot");
        const stepArt = document.querySelector(".process-step-art");
        if (!panel || !heading) {
          return { missing: true };
        }
        const panelRect = panel.getBoundingClientRect();
        const dotRect = lastDot ? lastDot.getBoundingClientRect() : null;
        const artRect = art ? art.getBoundingClientRect() : null;
        const slotCs = slot ? getComputedStyle(slot) : null;
        const artCs = art ? getComputedStyle(art) : null;
        const stepArtRect = stepArt ? stepArt.getBoundingClientRect() : null;
        const stepArtCs = stepArt ? getComputedStyle(stepArt) : null;
        const uniqueArts = new Set(
          [...document.querySelectorAll(".process-story-art .doc-art, .process-step-art .doc-art")].map(
            (node) => node.innerHTML,
          ),
        ).size;
        return {
          missing: false,
          position: getComputedStyle(panel).position,
          top: panelRect.top,
          bottom: panelRect.bottom,
          viewW: window.innerWidth,
          viewH: window.innerHeight,
          hasIntro: Boolean(intro),
          dotBottom: dotRect ? dotRect.bottom : null,
          dotTop: dotRect ? dotRect.top : null,
          artDisplay: artCs ? artCs.display : "none",
          slotDisplay: slotCs ? slotCs.display : "none",
          artWidth: artRect ? artRect.width : 0,
          artHeight: artRect ? artRect.height : 0,
          artTop: artRect ? artRect.top : 0,
          artBottom: artRect ? artRect.bottom : 0,
          artLeft: artRect ? artRect.left : 0,
          artRight: artRect ? artRect.right : 0,
          stepArtDisplay: stepArtCs ? stepArtCs.display : "none",
          stepArtWidth: stepArtRect ? stepArtRect.width : 0,
          stepArtHeight: stepArtRect ? stepArtRect.height : 0,
          uniqueArts,
        };
      });

      if (fit.missing) {
        assert(false, `${lang} ${vp.name} process sticky panel missing`);
        await context.close();
        continue;
      }

      if (expectSticky) {
        assert(
          fit.position === "sticky",
          `${lang} ${vp.name} process panel is sticky (got ${fit.position})`,
        );
        assert(
          fit.bottom <= fit.viewH + 2,
          `${lang} ${vp.name} sticky panel bottom in viewport (${fit.bottom.toFixed(1)} vs ${fit.viewH})`,
        );
        if (fit.dotBottom != null) {
          assert(
            fit.dotBottom <= fit.viewH + 2 && fit.dotTop >= -1,
            `${lang} ${vp.name} last process step button in viewport (top ${fit.dotTop.toFixed(1)}, bottom ${fit.dotBottom.toFixed(1)})`,
          );
        }
        assert(!fit.hasIntro, `${lang} ${vp.name} process heading has no intro subtitle`);
      } else {
        assert(
          fit.position === "static" || fit.position === "relative",
          `${lang} ${vp.name} process panel is not sticky (got ${fit.position})`,
        );
      }

      const expectPanelArt = PROCESS_ART_VIEWPORTS.some((artVp) => artVp.name === vp.name);
      if (expectPanelArt) {
        const inViewport =
          fit.artWidth > 1 &&
          fit.artHeight > 1 &&
          fit.artBottom > 1 &&
          fit.artTop < fit.viewH - 1 &&
          fit.artRight > 1 &&
          fit.artLeft < fit.viewW - 1;
        assert(
          fit.artDisplay !== "none" && fit.slotDisplay !== "none",
          `${lang} ${vp.name} process document art is displayed (art ${fit.artDisplay}, slot ${fit.slotDisplay})`,
        );
        assert(
          fit.artWidth >= 120 && fit.artHeight >= 144,
          `${lang} ${vp.name} process document art has size (${fit.artWidth.toFixed(1)}×${fit.artHeight.toFixed(1)})`,
        );
        assert(
          inViewport,
          `${lang} ${vp.name} process document art is in viewport (t ${fit.artTop.toFixed(1)} b ${fit.artBottom.toFixed(1)} ${fit.artWidth.toFixed(1)}×${fit.artHeight.toFixed(1)})`,
        );
        assert(fit.uniqueArts >= 8, `${lang} ${vp.name} each process step has distinct document art (${fit.uniqueArts})`);
      } else if (vp.width > 900) {
        assert(
          fit.artDisplay !== "none" && fit.slotDisplay !== "none" && fit.artWidth > 80 && fit.artHeight > 80,
          `${lang} ${vp.name} short desktop still shows document art (${fit.artDisplay} ${fit.artWidth.toFixed(1)}×${fit.artHeight.toFixed(1)})`,
        );
      }

      await context.close();
    }
  }

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mobilePage = await mobile.newPage();
  await mobilePage.emulateMedia({ reducedMotion: "reduce" });
  await mobilePage.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  await openNavIfNeeded(mobilePage);
  await mobilePage.locator('.site-nav a[data-nav-section="process"]').click();
  await waitForScrollSettle(mobilePage);
  const mobileArt = await mobilePage.evaluate(() => {
    const slot = document.querySelector(".process-story-art-slot");
    const stepArt = document.querySelector(".process-step-art");
    const slotCs = slot ? getComputedStyle(slot) : null;
    const stepRect = stepArt ? stepArt.getBoundingClientRect() : null;
    const stepCs = stepArt ? getComputedStyle(stepArt) : null;
    return {
      slotDisplay: slotCs ? slotCs.display : "none",
      stepDisplay: stepCs ? stepCs.display : "none",
      width: stepRect ? stepRect.width : 0,
      height: stepRect ? stepRect.height : 0,
      top: stepRect ? stepRect.top : 0,
      bottom: stepRect ? stepRect.bottom : 0,
      viewH: window.innerHeight,
    };
  });
  assert(
    mobileArt.slotDisplay === "none",
    `390x844 hides the sticky process art slot (got ${mobileArt.slotDisplay})`,
  );
  assert(
    mobileArt.stepDisplay !== "none" &&
      mobileArt.width > 48 &&
      mobileArt.height > 48 &&
      mobileArt.bottom > 1 &&
      mobileArt.top < mobileArt.viewH - 1,
    `390x844 shows inline per-step document art (${mobileArt.stepDisplay} ${mobileArt.width.toFixed(1)}×${mobileArt.height.toFixed(1)})`,
  );
  await mobile.close();
}

const WORK_LAYOUT_VIEWPORTS = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "1536x864", width: 1536, height: 864 },
  { name: "1280x720", width: 1280, height: 720 },
  { name: "1366x768", width: 1366, height: 768 },
  { name: "390x844", width: 390, height: 844 },
];

const WORK_TITLES = {
  en: "Work examples",
  cs: "Ukázky práce",
  ru: "Примеры работ",
};

async function testWorkTabs(browser) {
  const desktop = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await desktop.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  await page.waitForSelector("[data-work-root] [data-work-tab]");

  const tabs = page.locator("[data-work-tab]");
  assert((await tabs.count()) === 5, `work has 5 tabs (got ${await tabs.count()})`);
  assert((await page.locator('[data-work-id="patents"]').count()) === 0, "patents example is removed");
  assert((await tabs.nth(0).getAttribute("aria-selected")) === "true", "first work tab selected by default");
  assert(await page.locator("#work-forestry-revision").isVisible(), "first work panel visible by default");
  assert((await page.locator("#work-title").innerText()) === "Work examples", "EN work heading is Work examples");
  assert((await page.locator('.site-nav a[data-nav-section="work"]').innerText()) === "Work examples", "EN nav label is Work examples");
  assert((await page.locator("#spec-automotive .spec-examples .spec-label").textContent()).trim() === "Work examples", "spec card uses Work examples label");

  const banned = await page.evaluate(() => {
    const root = document.querySelector("[data-work-root]");
    const text = root ? root.innerText : "";
    return ["By brief", "Podle zadání", "По брифу"].filter((label) => text.includes(label));
  });
  assert(banned.length === 0, `work does not show placeholder pairs (${banned.join(", ")})`);

  await page.goto(`${BASE}/en/#work-forestry-revision`, { waitUntil: "networkidle" });
  await page.waitForSelector("#work-forestry-revision");
  await waitForScrollSettle(page);
  const deep = await measure(page, "work-forestry-revision");
  assert(deep.hash === "#work-forestry-revision", `deep link keeps #work-plant-instructions (got ${deep.hash})`);
  assert(await page.locator("#work-forestry-revision").isVisible(), "deep link shows first work panel");
  assert((await page.locator('[data-work-id="forestry-revision"][data-work-tab]').getAttribute("aria-selected")) === "true", "deep link selects first work tab");
  assert(deep.headingTop >= deep.headerBottom - 3, `work panel not under header (offset ${deep.offset.toFixed(1)}px)`);

  await tabs.nth(1).click();
  await waitForScrollSettle(page);
  const second = await measure(page, "work-terex-machinery-edit");
  assert(second.hash === "#work-terex-machinery-edit", `second tab sets hash (got ${second.hash})`);
  assert(await page.locator("#work-terex-machinery-edit").isVisible(), "second work panel visible");
  assert(await page.locator("#work-terex-machinery-edit .work-panel-meta .pill").count() === 3, "detail meta is a row of three chips");
  assert(await page.locator("#work-terex-machinery-edit .work-panel-docs .pill").count() >= 1, "document types are a separate tag row");
  assert(await page.locator("#work-terex-machinery-edit .work-panel-specs a.pill").count() >= 1, "specialisation is a link chip");
  assert((await page.locator("#work-terex-machinery-edit .work-panel-meta a").count()) === 0, "meta row has no mixed-in links");
  assert((await page.locator("#work-terex-machinery-edit .work-client .work-panel-label").textContent()).trim() === "Client", "client footer has a Client label");

  await page.locator('[data-work-id="forestry-revision"][data-work-tab]').focus();
  await page.keyboard.press("ArrowDown");
  assert((await page.locator('[data-work-id="terex-machinery-edit"][data-work-tab]').getAttribute("aria-selected")) === "true", "ArrowDown selects the next work tab");

  await page.locator('.lang-switch a[data-lang="cs"]').click();
  await page.waitForURL(/\/cs\//);
  await waitForScrollSettle(page);
  const cs = new URL(page.url());
  assert(cs.hash === "#work-terex-machinery-edit", `lang switch keeps work hash (got ${cs.hash})`);
  assert(await page.locator("#work-terex-machinery-edit").isVisible(), "CS shows the same work item");
  assert((await page.locator("#work-title").innerText()) === "Ukázky práce", "CS work heading is Ukázky práce");
  await desktop.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobile.newPage();
  await mPage.emulateMedia({ reducedMotion: "reduce" });
  await mPage.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  await mPage.waitForSelector("[data-work-root] [data-work-tab]");
  const selected = await mPage.locator("[data-work-tab]").nth(0).getAttribute("aria-selected");
  assert(selected === "true", `mobile first work tab is selected (got ${selected})`);
  await mPage.locator("[data-work-tab]").nth(1).click();
  await waitForScrollSettle(mPage);
  assert(await mPage.locator("#work-terex-machinery-edit").isVisible(), "mobile chip list shows second work panel below");
  const afterClick = await mPage.locator("[data-work-tab]").nth(1).getAttribute("aria-selected");
  assert(afterClick === "true", "mobile second work tab selected");
  await mobile.close();
}

async function testWorkLayout(browser) {
  for (const lang of ["en", "cs", "ru"]) {
    for (const vp of WORK_LAYOUT_VIEWPORTS) {
      const expectDesktop = vp.width >= 900;
      const context = await browser.newContext({
        viewport: { width: vp.width, height: vp.height },
      });
      const page = await context.newPage();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${BASE}/${lang}/#work`, { waitUntil: "networkidle" });
      await page.waitForSelector("[data-work-root] [data-work-tab]");
      await waitForScrollSettle(page);

      const layout = await page.evaluate((expectedTitle) => {
        const heading = document.querySelector(".work-heading h2");
        const intro = document.querySelector(".work-heading h2 + p");
        const tabs = [...document.querySelectorAll("[data-work-tab]")];
        const tablist = document.querySelector(".work-tabs");
        const browserEl = document.querySelector(".work-browser");
        const stage = document.querySelector(".work-stage");
        const panel = document.querySelector(".work-panel:not([hidden])");
        const body = panel ? panel.querySelector(".work-panel-body") : null;
        if (!heading || !intro || !tablist || !browserEl || !stage || !panel) {
          return { missing: true };
        }
        const headingRect = heading.getBoundingClientRect();
        const introRect = intro.getBoundingClientRect();
        const tabRects = tabs.map((tab) => tab.getBoundingClientRect());
        const tablistRect = tablist.getBoundingClientRect();
        const browserRect = browserEl.getBoundingClientRect();
        const panelRect = panel.getBoundingClientRect();
        const heights = tabRects.map((rect) => rect.height);
        const maxH = Math.max(...heights);
        const minH = Math.min(...heights);
        const banned = ["By brief", "Podle zadání", "По брифу"].filter((label) =>
          tabs.some((tab) => tab.textContent.includes(label)),
        );
        return {
          missing: false,
          title: heading.textContent.trim(),
          expectedTitle,
          introBelow: introRect.top >= headingRect.bottom - 2,
          introAlign: Math.abs(headingRect.left - introRect.left),
          tabCount: tabs.length,
          hasPatents: Boolean(document.querySelector('[data-work-id="patents"]')),
          banned,
          threeLine: tabs.every(
            (tab) =>
              tab.querySelector(".work-tab-industry") &&
              tab.querySelector(".work-tab-pair") &&
              tab.querySelector(".work-tab-service"),
          ),
          equalHeights: maxH - minH <= 2,
          listRatio: tablistRect.width / browserRect.width,
          tabsSticky: getComputedStyle(tablist).position,
          topAlign: Math.abs(tablistRect.top - panelRect.top),
          panelMin: panelRect.height + 1 >= tablistRect.height,
          bodyCols: body ? getComputedStyle(body).gridTemplateColumns.split(" ").length : 0,
          tabDirection: getComputedStyle(tablist).flexDirection || getComputedStyle(tablist).display,
          overflowX: getComputedStyle(tablist).overflowX,
          metaLinks: panel.querySelectorAll(".work-panel-meta a").length,
          clientLabel: Boolean(panel.querySelector(".work-client .work-panel-label")),
        };
      }, WORK_TITLES[lang]);

      if (layout.missing) {
        assert(false, `${lang} ${vp.name} work layout missing`);
        await context.close();
        continue;
      }

      assert(layout.title === layout.expectedTitle, `${lang} ${vp.name} heading is ${layout.expectedTitle} (got ${layout.title})`);
      assert(layout.introBelow, `${lang} ${vp.name} work intro sits under the heading`);
      assert(layout.introAlign <= 8, `${lang} ${vp.name} work intro is left-aligned (dx ${layout.introAlign.toFixed(1)})`);
      assert(layout.tabCount === 4, `${lang} ${vp.name} has 4 work tabs`);
      assert(!layout.hasPatents, `${lang} ${vp.name} patents example is gone`);
      assert(layout.banned.length === 0, `${lang} ${vp.name} has no placeholder pairs`);
      assert(layout.threeLine, `${lang} ${vp.name} tabs are industry/pair/service`);
      assert(layout.equalHeights, `${lang} ${vp.name} work tabs have equal heights`);
      assert(layout.metaLinks === 0, `${lang} ${vp.name} meta row has no bare links`);
      assert(layout.clientLabel, `${lang} ${vp.name} client row has a label`);

      if (expectDesktop) {
        assert(layout.tabsSticky === "sticky", `${lang} ${vp.name} work list is sticky`);
        assert(
          layout.listRatio >= 0.28 && layout.listRatio <= 0.38,
          `${lang} ${vp.name} list column ~30-34% (got ${(layout.listRatio * 100).toFixed(1)}%)`,
        );
        assert(layout.topAlign <= 4, `${lang} ${vp.name} list and panel align at the top (dx ${layout.topAlign.toFixed(1)})`);
        assert(layout.panelMin, `${lang} ${vp.name} panel is at least as tall as the list`);
        if (vp.width >= 1280) {
          assert(layout.bodyCols >= 2, `${lang} ${vp.name} panel body is two columns (got ${layout.bodyCols})`);
        }
      } else {
        assert(
          layout.overflowX === "auto" || layout.overflowX === "scroll",
          `${lang} ${vp.name} work list scrolls horizontally (overflow ${layout.overflowX})`,
        );
      }

      await context.close();
    }
  }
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
  assert((await page.locator(".spec-card").count()) === 6, "six specialisation cards");
  assert((await page.locator("#spec-safety-chemical .spec-examples a").count()) >= 1, "safety-chemical spec links to a work example");
  assert((await page.locator("#spec-it-software .spec-examples a").count()) >= 1, "IT spec has a work-examples link");
  assert((await page.locator("#spec-automotive .spec-examples a").count()) >= 1, "automotive spec lists matching work");

  await page.locator('#spec-automotive .spec-examples a[href="#work-plant-instructions"]').click();
  await waitForScrollSettle(page);
  const work = await measure(page, "work-plant-instructions");
  assert(work.hash === "#work-plant-instructions", `spec example opens #work-plant-instructions (got ${work.hash})`);
  assert(await page.locator("#work-plant-instructions").isVisible(), "work item selected from spec link");
  assert(await page.locator('#work-plant-instructions a[href="#spec-automotive"]').isVisible(), "work panel links back to the spec");

  await page.locator('#work-plant-instructions a[href="#spec-automotive"]').click();
  await waitForScrollSettle(page);
  const back = await measure(page, "spec-automotive");
  assert(back.hash === "#spec-automotive", `work spec tag returns to #spec-automotive (got ${back.hash})`);
  await context.close();
}

const FORM_VIEWPORTS = [
  { name: "1920x1080", width: 1920, height: 1080 },
  { name: "390x844", width: 390, height: 844 },
];

async function formUi(page) {
  return page.evaluate(() => {
    const form = document.getElementById("contact-form");
    const idle = form.querySelector("[data-submit-idle]");
    const busy = form.querySelector("[data-submit-busy]");
    const overlay = form.querySelector("[data-form-overlay]");
    const success = form.querySelector("[data-overlay-success]");
    const error = form.querySelector("[data-overlay-error]");
    const again = form.querySelector("[data-form-again]");
    const message = form.querySelector("[data-summary-message]");
    const alts = [...form.querySelectorAll(".form-overlay .form-alt")].filter(
      (el) => el.offsetParent !== null || (el.getClientRects().length > 0 && getComputedStyle(el).display !== "none" && getComputedStyle(el).visibility !== "hidden"),
    );
    function vis(el) {
      if (!el) {
        return false;
      }
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") {
        return false;
      }
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0;
    }
    function overlap(a, b) {
      if (!a || !b || !vis(a) || !vis(b)) {
        return false;
      }
      const ar = a.getBoundingClientRect();
      const br = b.getBoundingClientRect();
      return ar.left < br.right - 1 && ar.right > br.left + 1 && ar.top < br.bottom - 1 && ar.bottom > br.top + 1;
    }
    return {
      state: form.getAttribute("data-state"),
      idleVisible: vis(idle),
      busyVisible: vis(busy),
      overlayVisible: vis(overlay),
      successVisible: vis(success),
      errorVisible: vis(error),
      againOverMessage: overlap(again, message),
      visibleOverlayAlts: alts.filter((el) => vis(el)).length,
    };
  });
}

async function testContactForm(browser) {
  const cases = [
    {
      lang: "en",
      sent: "Message sent",
      reply: "I’ll reply to overlay@example.com as soon as possible.",
      again: "Send another message",
      error: "Message not sent",
      retry: "Try again",
      required: "Please fill in this field.",
    },
    {
      lang: "cs",
      sent: "Zpráva odeslána",
      reply: "Odpovím na overlay@example.com, jakmile to bude možné.",
      again: "Poslat další zprávu",
      error: "Zprávu se nepodařilo odeslat",
      retry: "Zkusit znovu",
      required: "Vyplňte toto pole.",
    },
    {
      lang: "ru",
      sent: "Сообщение отправлено",
      reply: "Отвечу на overlay@example.com как можно скорее.",
      again: "Отправить ещё одно сообщение",
      error: "Сообщение не отправлено",
      retry: "Попробовать снова",
      required: "Заполните это поле.",
    },
  ];

  for (const item of cases) {
    for (const vp of FORM_VIEWPORTS) {
      const label = `${item.lang} ${vp.name}`;
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      await page.emulateMedia({ reducedMotion: "reduce" });

      let releaseSuccess;
      const holdSuccess = new Promise((resolve) => {
        releaseSuccess = resolve;
      });

      await page.route("https://api.web3forms.com/submit", async (route) => {
        await holdSuccess;
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: true }),
        });
      });

      await page.goto(`${BASE}/${item.lang}/#contact`, { waitUntil: "networkidle" });
      await page.waitForSelector("#contact-form");

      let ui = await formUi(page);
      assert(ui.state === "idle", `${label} starts idle (got ${ui.state})`);
      assert(ui.idleVisible, `${label} idle shows the send label`);
      assert(!ui.busyVisible, `${label} spinner is hidden on load`);
      assert(!ui.overlayVisible, `${label} overlay is hidden on load`);
      assert(!ui.successVisible && !ui.errorVisible, `${label} no overlay panels on load`);

      await page.locator("[data-form-submit]").click();
      const requiredMessage = await page.locator('#contact-form input[name="name"]').evaluate((el) => el.validationMessage);
      assert(requiredMessage === item.required, `${label} required validation is localized (got ${requiredMessage})`);

      await page.locator('#contact-form input[name="name"]').fill("Site test");
      ui = await formUi(page);
      assert(!ui.busyVisible, `${label} spinner stays hidden while typing`);
      assert(ui.state === "idle", `${label} stays idle while typing`);

      await page.locator('#contact-form input[name="email"]').fill("overlay@example.com");
      await page.locator('#contact-form input[name="pair"]').fill("EN→CS");
      await page.locator('#contact-form textarea[name="message"]').fill("Hello\n\nLine two");

      const submitClick = page.locator("[data-form-submit]").click();
      await page.waitForFunction(() => document.getElementById("contact-form")?.getAttribute("data-state") === "sending");
      ui = await formUi(page);
      assert(ui.state === "sending", `${label} state is sending`);
      assert(await page.locator("[data-form-submit]").isDisabled(), `${label} submit is disabled while sending`);
      assert(ui.busyVisible, `${label} shows spinner and Sending`);
      assert(!ui.idleVisible, `${label} send label is replaced, not appended`);
      assert(!ui.overlayVisible, `${label} overlay stays hidden while sending`);
      releaseSuccess();
      await submitClick;
      await page.waitForFunction(() => document.getElementById("contact-form")?.getAttribute("data-state") === "success");

      ui = await formUi(page);
      assert(ui.state === "success", `${label} state is success`);
      assert(ui.overlayVisible && ui.successVisible, `${label} success overlay is visible`);
      assert(!ui.errorVisible, `${label} error block is not rendered on success`);
      assert(!ui.againOverMessage, `${label} send-another does not overlap the message box`);
      assert(ui.visibleOverlayAlts === 1, `${label} success overlay has one email line (got ${ui.visibleOverlayAlts})`);
      assert((await page.locator("[data-form-overlay]").getAttribute("role")) === "status", `${label} success overlay is role=status`);
      assert((await page.locator("[data-overlay-success-title]").textContent()).trim() === item.sent, `${label} overlay heading`);
      assert((await page.locator("[data-overlay-reply]").textContent()).trim() === item.reply, `${label} overlay reply line`);
      assert((await page.locator("[data-summary-name]").textContent()) === "Site test", `${label} summary name`);
      assert((await page.locator("[data-summary-pair]").textContent()) === "EN→CS", `${label} summary pair`);
      assert((await page.locator("[data-summary-message]").textContent()) === "Hello\n\nLine two", `${label} summary keeps line breaks`);
      assert((await page.locator('#contact-form input[name="name"]').inputValue()) === "Site test", `${label} keeps typed values under overlay`);
      assert((await page.locator("[data-form-again]").textContent()).trim() === item.again, `${label} send-another label`);

      await page.locator("[data-form-again]").click();
      ui = await formUi(page);
      assert(ui.state === "idle", `${label} send another returns to idle`);
      assert(!ui.overlayVisible, `${label} overlay hides after send another`);
      assert((await page.locator('#contact-form input[name="name"]').inputValue()) === "", `${label} send another resets the form`);

      await page.locator('#contact-form input[name="name"]').fill("Site test");
      await page.locator('#contact-form input[name="email"]').fill("overlay@example.com");
      await page.locator('#contact-form input[name="pair"]').fill("");
      await page.locator('#contact-form textarea[name="message"]').fill("No pair");
      await page.locator("[data-form-submit]").click();
      await page.waitForFunction(() => document.getElementById("contact-form")?.getAttribute("data-state") === "success");
      assert(
        (await page.locator("[data-summary-pair-row]").getAttribute("hidden")) !== null,
        `${label} omits empty language pair`,
      );
      await page.locator("[data-form-again]").click();

      await page.unroute("https://api.web3forms.com/submit");
      await page.route("https://api.web3forms.com/submit", async (route) => {
        await route.fulfill({
          status: 200,
          contentType: "application/json",
          body: JSON.stringify({ success: false, message: "blocked" }),
        });
      });

      await page.locator('#contact-form input[name="name"]').fill("Keep me");
      await page.locator('#contact-form input[name="email"]').fill("keep@example.com");
      await page.locator('#contact-form textarea[name="message"]').fill("Still here");
      await page.locator("[data-form-submit]").click();
      await page.waitForFunction(() => document.getElementById("contact-form")?.getAttribute("data-state") === "error");
      ui = await formUi(page);
      assert(ui.state === "error", `${label} HTTP 200 with success:false is error`);
      assert(ui.errorVisible, `${label} error overlay is visible`);
      assert(!ui.successVisible, `${label} success is not rendered on error`);
      assert((await page.locator("[data-overlay-error-title]").textContent()).trim() === item.error, `${label} error heading`);
      assert((await page.locator("[data-form-retry]").textContent()).trim() === item.retry, `${label} retry label`);
      assert((await page.locator('#contact-form input[name="name"]').inputValue()) === "Keep me", `${label} error keeps typed content`);
      assert((await page.locator("[data-form-overlay]").getAttribute("role")) === "alert", `${label} error overlay is role=alert`);

      await page.locator("[data-form-retry]").click();
      ui = await formUi(page);
      assert(ui.state === "idle", `${label} retry returns to idle`);
      assert(!ui.overlayVisible, `${label} retry hides the error overlay`);
      assert((await page.locator('#contact-form input[name="name"]').inputValue()) === "Keep me", `${label} retry still keeps content`);

      await context.close();
    }
  }
}

async function testToolsChips(browser) {
  for (const lang of ["en", "cs", "ru"]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto(`${BASE}/${lang}/`, { waitUntil: "networkidle" });
    const picker = page.locator("[data-tool-picker]");
    await picker.scrollIntoViewIfNeeded();
    const heading = ((await page.locator("#tools-title").textContent()) || "").replace(/\s+/g, " ").trim();
    assert((await page.locator("#tools-title [data-term-trigger]").count()) === 0, `${lang} Tools heading has no CAT popover`);
    if (lang === "en") {
      assert(heading.startsWith("CAT tools"), `${lang} Tools heading keeps CAT tools as plain text (got ${heading})`);
    } else if (lang === "cs") {
      assert(heading.startsWith("CAT nástroje"), `${lang} Tools heading keeps CAT nástroje as plain text (got ${heading})`);
    } else {
      assert(heading.startsWith("CAT-системы"), `${lang} Tools heading keeps CAT-системы as plain text (got ${heading})`);
    }
    assert((await page.locator("[data-tool-badge]").count()) === 3, `${lang} has three tool badges`);
    assert((await page.locator(".tool-list .badge").count()) === 0, `${lang} tools have no preferred badge`);
    assert((await picker.textContent()).includes("Trados Studio"), `${lang} keeps Trados Studio`);

    const before = await page.evaluate(() => {
      const copy = document.querySelector("[data-tool-copy]");
      const def = document.querySelector("[data-tool-default]");
      return {
        height: copy ? copy.getBoundingClientRect().height : 0,
        defaultOn: def ? def.classList.contains("is-on") : false,
        defaultText: (def?.innerText || "").replace(/\s+/g, " ").trim(),
      };
    });
    assert(before.defaultOn, `${lang} tools card shows the default paragraph`);
    assert(before.height > 40, `${lang} tools details column has height`);

    const trados = page.locator('[data-tool-badge="trados"]');
    await trados.hover();
    await page.waitForTimeout(80);
    const hovered = await page.evaluate(() => {
      const def = document.querySelector("[data-tool-default]");
      const item = document.querySelector('[data-tool-item="trados"]');
      return {
        defaultOn: def ? def.classList.contains("is-on") : false,
        on: item ? item.classList.contains("is-on") : false,
        pressed: document.querySelector('[data-tool-badge="trados"]')?.getAttribute("aria-pressed"),
      };
    });
    assert(hovered.defaultOn && !hovered.on, `${lang} hovering a tool badge does not switch the details`);
    assert(hovered.pressed === "false", `${lang} hover does not pin the tool badge`);

    await trados.click();
    await page.waitForTimeout(80);
    const pinned = await page.evaluate(() => {
      const copy = document.querySelector("[data-tool-copy]");
      const def = document.querySelector("[data-tool-default]");
      const item = document.querySelector('[data-tool-item="trados"]');
      return {
        height: copy ? copy.getBoundingClientRect().height : 0,
        defaultOn: def ? def.classList.contains("is-on") : false,
        on: item ? item.classList.contains("is-on") : false,
        text: (item?.innerText || "").replace(/\s+/g, " ").trim(),
        pressed: document.querySelector('[data-tool-badge="trados"]')?.getAttribute("aria-pressed"),
        label: (item?.querySelector(".tool-copy-name")?.textContent || "").trim(),
      };
    });
    assert(pinned.on && !pinned.defaultOn, `${lang} click shows Trados details`);
    assert(pinned.pressed === "true", `${lang} pinned Trados has aria-pressed`);
    assert(pinned.label === "Trados Studio", `${lang} details label is Trados Studio`);
    if (lang === "en") {
      assert(/SDLPPX/.test(pinned.text) && /SDLTM/.test(pinned.text), `${lang} Trados details mention packages and TM`);
    }
    assert(Math.abs(pinned.height - before.height) <= 2, `${lang} tools details height stays put (${before.height} → ${pinned.height})`);

    await trados.click();
    await page.waitForTimeout(60);
    const cleared = await page.evaluate(() => {
      const def = document.querySelector("[data-tool-default]");
      return {
        defaultOn: def ? def.classList.contains("is-on") : false,
        pressed: document.querySelector('[data-tool-badge="trados"]')?.getAttribute("aria-pressed"),
      };
    });
    assert(cleared.defaultOn && cleared.pressed === "false", `${lang} second click restores the default paragraph`);

    await page.locator('[data-tool-badge="phrase"]').focus();
    await page.keyboard.press("Enter");
    const enter = await page.evaluate(() => document.querySelector('[data-tool-item="phrase"]')?.classList.contains("is-on"));
    assert(enter, `${lang} Enter selects Phrase`);
    await page.keyboard.press(" ");
    const space = await page.evaluate(() => {
      const def = document.querySelector("[data-tool-default]");
      return {
        defaultOn: def ? def.classList.contains("is-on") : false,
        pressed: document.querySelector('[data-tool-badge="phrase"]')?.getAttribute("aria-pressed"),
      };
    });
    assert(space.defaultOn && space.pressed === "false", `${lang} Space on the active badge restores the default paragraph`);
    await page.keyboard.press("ArrowRight");
    const afterArrow = await page.evaluate(() => ({
      focused: document.activeElement?.getAttribute("data-tool-badge"),
      memoqOn: document.querySelector('[data-tool-item="memoq"]')?.classList.contains("is-on"),
      pressed: document.querySelector('[data-tool-badge="memoq"]')?.getAttribute("aria-pressed"),
    }));
    assert(afterArrow.focused === "memoq", `${lang} arrow keys move between tool badges (got ${afterArrow.focused})`);
    assert(afterArrow.memoqOn && afterArrow.pressed === "true", `${lang} arrow keys select the focused tool badge`);
    await context.close();
  }

  const mobile = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const mobilePage = await mobile.newPage();
  await mobilePage.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  await mobilePage.locator("[data-tool-picker]").scrollIntoViewIfNeeded();
  await mobilePage.locator('[data-tool-badge="memoq"]').tap();
  const tapped = await mobilePage.evaluate(() => {
    const item = document.querySelector('[data-tool-item="memoq"]');
    const picker = document.querySelector("[data-tool-picker]");
    const badges = document.querySelector(".tool-list");
    const copy = document.querySelector("[data-tool-copy]");
    return {
      on: item ? item.classList.contains("is-on") : false,
      stacked: picker && badges && copy ? copy.getBoundingClientRect().top >= badges.getBoundingClientRect().bottom - 2 : false,
    };
  });
  assert(tapped.on, "390 tap selects memoQ details");
  assert(tapped.stacked, "390 tool details sit under the badges");
  await mobile.close();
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
  assert((await page.locator('#contact-form a[href="mailto:pimenov@protonmail.com"]').count()) >= 1, "form keeps a plain email link");
  assert((await page.locator("#contact-form .form-status, #contact-form .hint").count()) === 0, "form has no leftover status lines");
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

async function testProcessCopy(browser) {
  const expected = {
    en: {
      heading: "From your files to a finished, consistent translation.",
      stepOf: "Step 1 of 8",
      step2: "Terminology and reference",
      step3chip: "Bilingual file",
      step5: "Peer review or comprehensive LQA",
      step6: "Final format & layout",
      step8: "Feedback & corrections",
    },
    cs: {
      heading: "Od vašich souborů k",
      stepOf: "Krok 1 z",
      step2: "Terminologie a",
      step3chip: "Bilingální soubor",
      step5: "Revize druhým lingvistou",
      step6: "Finální formát",
      step8: "Zpětná vazba a",
    },
    ru: {
      heading: "готового,",
      stepOf: "Шаг 1 из",
      step2: "Терминология и",
      step3chip: "Двуязычный файл",
      step5: "Редактура вторым лингвистом",
      step6: "Итоговый формат",
      step8: "Обратная связь и",
    },
  };

  for (const lang of ["en", "cs", "ru"]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.goto(`${BASE}/${lang}/`, { waitUntil: "networkidle" });
    const copy = expected[lang];
    const visible = (locator) => locator.evaluate((el) => (el.innerText || "").replace(/\s+/g, " ").trim());
    const heading = await visible(page.locator("#process-title"));
    const stepOf = await visible(page.locator("[data-progress-meta]"));
    const stepTitle = await visible(page.locator("[data-progress-title]"));
    assert(heading.includes(copy.heading), `${lang} process heading updated (got ${heading})`);
    assert((await page.locator(".process-heading h2 + p").count()) === 0, `${lang} process heading has no intro subtitle`);
    assert(stepOf.includes(copy.stepOf), `${lang} process status is Step 1 of 8 (got ${stepOf})`);
    assert(stepTitle.length > 2, `${lang} process status shows the active step title (got ${stepTitle})`);
    assert((await page.locator("[data-progress-num]").count()) === 0, `${lang} process nav has no oversized step number`);
    assert((await visible(page.locator("#process-step-2 h3"))).includes(copy.step2), `${lang} step 2 title`);
    assert(
      (await visible(page.locator("#process-step-3 .process-chip"))).includes(copy.step3chip),
      `${lang} step 3 bilingual chip`,
    );
    assert((await visible(page.locator("#process-step-5 h3"))).includes(copy.step5), `${lang} step 5 title`);
    assert((await page.locator("#process-step-5 .process-tag").count()) === 1, `${lang} step 5 stays optional`);
    assert((await visible(page.locator("#process-step-6 h3"))).includes(copy.step6), `${lang} step 6 title`);
    assert((await page.locator("#process-step-6 .process-tag").count()) === 0, `${lang} step 6 is not optional`);
    assert((await visible(page.locator("#process-step-8 h3"))).includes(copy.step8), `${lang} step 8 title`);
    assert((await page.locator("#process-step-1 h3 [data-term-trigger]").count()) === 0, `${lang} step 1 title has no term popover`);
    assert((await page.locator("#process-step-1 .process-chip [data-term-trigger]").count()) === 1, `${lang} step 1 chip has one popover`);
    assert((await page.locator("#process-step-8 .process-chip [data-term-trigger]").count()) === 1, `${lang} step 8 chip is a single popover`);
    assert((await page.locator(".format-list [data-term-trigger]").count()) === 0, `${lang} format badges are not term popovers`);
    assert((await page.locator("[data-format-badge]").count()) === 8, `${lang} has 8 format selector badges`);
    await context.close();
  }
}

function popoverInViewport(box) {
  return Boolean(
    box &&
      box.width > 8 &&
      box.height > 8 &&
      box.top >= -2 &&
      box.left >= -2 &&
      box.bottom <= box.viewH + 2 &&
      box.right <= box.viewW + 2,
  );
}

async function measureOpenPopover(page, trigger) {
  return page.evaluate((el) => {
    const pop = document.querySelector(".term-popover.is-open");
    if (!pop) {
      return null;
    }
    const cs = getComputedStyle(pop);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) {
      return null;
    }
    const rect = pop.getBoundingClientRect();
    const tr = el ? el.getBoundingClientRect() : null;
    const dx = tr
      ? rect.right < tr.left
        ? tr.left - rect.right
        : rect.left > tr.right
          ? rect.left - tr.right
          : 0
      : 0;
    const dy = tr
      ? rect.bottom < tr.top
        ? tr.top - rect.bottom
        : rect.top > tr.bottom
          ? rect.top - tr.bottom
          : 0
      : 0;
    return {
      width: rect.width,
      height: rect.height,
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
      viewW: window.innerWidth,
      viewH: window.innerHeight,
      text: (pop.textContent || "").replace(/\s+/g, " ").trim(),
      weight: getComputedStyle(pop).fontWeight,
      gap: Math.max(dx, dy),
    };
  }, trigger || null);
}

async function testTermPopovers(browser) {
  const viewports = [
    { name: "1920x1080", width: 1920, height: 1080 },
    { name: "390x844", width: 390, height: 844 },
  ];

  for (const lang of ["en", "cs", "ru"]) {
    for (const vp of viewports) {
      const label = `${lang} ${vp.name}`;
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${BASE}/${lang}/`, { waitUntil: "networkidle" });
      await openNavIfNeeded(page);
      await page.locator('.site-nav a[data-nav-section="process"]').click();
      await waitForScrollSettle(page);

      const trigger = page.locator("[data-term-trigger]").first();
      assert((await page.locator("[data-term-trigger]").count()) >= 8, `${label} has term triggers`);
      await trigger.scrollIntoViewIfNeeded();

      const triggerHandle = await trigger.elementHandle();
      await trigger.hover();
      await page.waitForTimeout(160);
      let box = await measureOpenPopover(page, triggerHandle);
      assert(popoverInViewport(box), `${label} hover popover in viewport (${box ? `${box.width.toFixed(0)}×${box.height.toFixed(0)}` : "none"})`);
      assert(box.text.length > 20, `${label} hover popover has a definition`);
      assert(box.gap <= 16, `${label} hover popover is within 16px of its trigger (gap ${box.gap.toFixed(1)})`);

      if (vp.width >= 1280) {
        await trigger.click();
        await page.waitForTimeout(80);
        box = await measureOpenPopover(page, triggerHandle);
        assert(popoverInViewport(box), `${label} click while hovered keeps the popover open`);
        await trigger.click();
        await page.waitForTimeout(80);
        box = await measureOpenPopover(page);
        assert(!box, `${label} second click closes the popover`);
        await trigger.hover();
        await page.waitForTimeout(160);
      }

      await page.keyboard.press("Escape");
      await page.waitForTimeout(60);
      box = await measureOpenPopover(page);
      assert(!box, `${label} Escape closes the popover`);

      await trigger.evaluate((el) => el.blur());
      await trigger.focus();
      await page.waitForTimeout(80);
      box = await measureOpenPopover(page, triggerHandle);
      assert(popoverInViewport(box), `${label} focus popover in viewport`);
      assert(box.gap <= 16, `${label} focus popover is within 16px of its trigger (gap ${box.gap.toFixed(1)})`);

      await page.keyboard.press("Escape");
      await trigger.click();
      await page.waitForTimeout(80);
      box = await measureOpenPopover(page, triggerHandle);
      assert(popoverInViewport(box), `${label} tap/click popover in viewport`);

      await page.locator("#process-title").click({ position: { x: 4, y: 4 } });
      await page.waitForTimeout(80);
      box = await measureOpenPopover(page);
      assert(!box, `${label} outside click closes the popover`);

      const chip = page.locator("#process-step-1 .process-chip [data-term-trigger]");
      await chip.evaluate((el) => el.scrollIntoView({ block: "center" }));
      const chipHandle = await chip.elementHandle();
      await chip.evaluate((el) => el.click());
      await page.waitForTimeout(120);
      box = await measureOpenPopover(page, chipHandle);
      assert(popoverInViewport(box), `${label} Quote chip popover in viewport`);
      assert(box && box.gap <= 16, `${label} Quote chip popover is within 16px of the chip`);
      if (box && lang === "en") {
        assert(box.text.toLowerCase().includes("price and a delivery date"), `${label} Quote chip explains the deliverable`);
        assert(box.text.startsWith("Quote:"), `${label} Quote chip names the deliverable (got ${box.text})`);
      }
      if (box) {
        assert(box.weight !== "bold" && Number.parseInt(box.weight, 10) <= 500, `${label} popover text is normal weight (got ${box.weight})`);
      }

      if (lang === "en") {
        const trados = page.locator('.card-lg [data-term="cat"]').filter({ hasText: "Trados Studio" }).first();
        await trados.evaluate((el) => el.scrollIntoView({ block: "center" }));
        const tradosHandle = await trados.elementHandle();
        await trados.hover();
        await page.waitForTimeout(180);
        box = await measureOpenPopover(page, tradosHandle);
        assert(popoverInViewport(box), `${label} Trados Studio popover in viewport`);
        assert(box && box.gap <= 16, `${label} Trados Studio popover is next to its trigger (gap ${box ? box.gap.toFixed(1) : "none"})`);
        assert(
          box && /^Trados Studio:/i.test(box.text) && /CAT tool I use by default/i.test(box.text),
          `${label} Trados Studio popover names the pointed-at term (got ${box && box.text})`,
        );

        const lqa = page.locator('h3 [data-term="lqa"]').first();
        await lqa.evaluate((el) => el.scrollIntoView({ block: "center" }));
        const lqaHandle = await lqa.elementHandle();
        await lqa.hover();
        await page.waitForTimeout(180);
        box = await measureOpenPopover(page, lqaHandle);
        assert(popoverInViewport(box), `${label} LQA heading popover is visible`);
        assert(box && box.gap <= 16, `${label} LQA heading popover is next to its trigger (gap ${box ? box.gap.toFixed(1) : "none"})`);
        assert(box && /LQA/i.test(box.text), `${label} LQA popover names LQA (got ${box && box.text})`);
      }

      await context.close();
    }
  }
}

async function testAllTermTriggers(browser) {
  const viewports = [
    { name: "1920x1080", width: 1920, height: 1080 },
    { name: "390x844", width: 390, height: 844 },
  ];

  for (const lang of ["en", "cs", "ru"]) {
    for (const vp of viewports) {
      const label = `${lang} ${vp.name}`;
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto(`${BASE}/${lang}/`, { waitUntil: "networkidle" });

      const count = await page.locator("[data-term-trigger]").count();
      assert(count >= 8, `${label} has term triggers (got ${count})`);
      let checked = 0;

      for (let index = 0; index < count; index += 1) {
        const trigger = page.locator("[data-term-trigger]").nth(index);
        const visible = await trigger.evaluate((el) => {
          const rect = el.getBoundingClientRect();
          if (rect.width < 1 || rect.height < 1) {
            return false;
          }
          const cs = getComputedStyle(el);
          if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) {
            return false;
          }
          return !el.closest("[hidden]");
        });
        if (!visible) {
          continue;
        }

        await trigger.evaluate((el) => el.scrollIntoView({ block: "center", inline: "nearest" }));
        await page.waitForTimeout(40);
        const handle = await trigger.elementHandle();
        const name = (await trigger.innerText()).replace(/\s+/g, " ").trim() || `#${index}`;

        await trigger.hover();
        await page.waitForTimeout(180);
        let box = await measureOpenPopover(page, handle);
        assert(popoverInViewport(box), `${label} hover “${name}” popover in viewport`);
        assert(box && box.gap <= 16, `${label} hover “${name}” within 16px of trigger (gap ${box ? box.gap.toFixed(1) : "none"})`);
        assert(box && box.text.length > 12, `${label} hover “${name}” has explanation`);

        await page.keyboard.press("Escape");
        await page.waitForTimeout(40);

        await trigger.focus();
        await page.waitForTimeout(80);
        box = await measureOpenPopover(page, handle);
        assert(popoverInViewport(box), `${label} focus “${name}” popover in viewport`);
        assert(box && box.gap <= 16, `${label} focus “${name}” within 16px of trigger (gap ${box ? box.gap.toFixed(1) : "none"})`);

        await page.keyboard.press("Escape");
        await page.waitForTimeout(40);
        checked += 1;
      }

      assert(checked >= 8, `${label} opened ${checked} visible term triggers`);
      await context.close();
    }
  }
}

async function testFormatPicker(browser) {
  for (const lang of ["en", "cs", "ru"]) {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${BASE}/${lang}/`, { waitUntil: "networkidle" });
    const picker = page.locator("[data-format-picker]");
    await picker.scrollIntoViewIfNeeded();
    assert((await page.locator("[data-format-badge]").count()) === 8, `${lang} format picker has 8 badges`);
    const before = await page.evaluate(() => {
      const copy = document.querySelector("[data-format-copy]");
      const def = document.querySelector("[data-format-default]");
      return {
        height: copy ? copy.getBoundingClientRect().height : 0,
        defaultOn: def ? def.classList.contains("is-on") : false,
        defaultText: (def?.innerText || "").replace(/\s+/g, " ").trim(),
      };
    });
    assert(before.defaultOn, `${lang} format card shows the default line`);
    assert(before.height > 20, `${lang} format description area has height`);

    const docx = page.locator('[data-format-badge="docx"]');
    await docx.hover();
    await page.waitForTimeout(80);
    const hovered = await page.evaluate(() => {
      const copy = document.querySelector("[data-format-copy]");
      const item = document.querySelector('[data-format-item="docx"]');
      return {
        height: copy ? copy.getBoundingClientRect().height : 0,
        on: item ? item.classList.contains("is-on") : false,
        text: (item?.innerText || "").replace(/\s+/g, " ").trim(),
        pressed: document.querySelector('[data-format-badge="docx"]')?.getAttribute("aria-pressed"),
      };
    });
    assert(hovered.on, `${lang} hovering DOCX shows its description`);
    assert(Math.abs(hovered.height - before.height) <= 2, `${lang} format card height stays put on hover (${before.height} → ${hovered.height})`);
    if (lang === "en") {
      assert(hovered.text.toLowerCase().includes("word"), `${lang} DOCX description mentions Word`);
    }
    assert(hovered.pressed === "false", `${lang} hover does not pin the badge`);

    await docx.click();
    await page.waitForTimeout(60);
    await page.mouse.move(0, 0);
    await page.waitForTimeout(80);
    const pinned = await page.evaluate(() => {
      const item = document.querySelector('[data-format-item="docx"]');
      const def = document.querySelector("[data-format-default]");
      return {
        on: item ? item.classList.contains("is-on") : false,
        defaultOn: def ? def.classList.contains("is-on") : false,
        pressed: document.querySelector('[data-format-badge="docx"]')?.getAttribute("aria-pressed"),
      };
    });
    assert(pinned.on && !pinned.defaultOn, `${lang} click pins the DOCX description`);
    assert(pinned.pressed === "true", `${lang} pinned DOCX has aria-pressed`);

    await page.locator('[data-format-badge="pdf"]').focus();
    await page.keyboard.press("ArrowRight");
    const focused = await page.evaluate(() => document.activeElement?.getAttribute("data-format-badge"));
    assert(focused === "xml", `${lang} arrow keys move between format badges (got ${focused})`);
    await context.close();
  }
}

async function processActiveState(page) {
  return page.evaluate(() => {
    const steps = [...document.querySelectorAll("[data-story-step]")];
    const card = steps.findIndex((step) => step.classList.contains("is-current"));
    const button = document.querySelector("[data-progress-dot][aria-current='step']");
    const art = document.querySelector("[data-art-stage].is-active");
    const meta = (document.querySelector("[data-progress-meta]")?.textContent || "").replace(/\s+/g, " ").trim();
    return {
      card,
      button: button ? Number(button.getAttribute("data-progress-dot")) : -1,
      art: art ? Number(art.getAttribute("data-art-stage")) : -1,
      meta,
    };
  });
}

async function waitForProcessSettle(page) {
  await waitForScrollSettle(page);
  await page.waitForTimeout(180);
  await waitForScrollSettle(page);
}

async function processStepGeom(page, index) {
  return page.evaluate((i) => {
    const steps = [...document.querySelectorAll("[data-story-step]")];
    const step = steps[i];
    const r = step ? step.getBoundingClientRect() : { top: 0, bottom: 0 };
    const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-offset")) || 72;
    const current = steps.findIndex((el) => el.classList.contains("is-current"));
    const button = document.querySelector("[data-progress-dot][aria-current='step']");
    const art = document.querySelector("[data-art-stage].is-active");
    return {
      top: r.top,
      bottom: r.bottom,
      header,
      viewH: window.innerHeight,
      mark: header + 0.3 * (window.innerHeight - header),
      current,
      button: button ? Number(button.getAttribute("data-progress-dot")) : -1,
      art: art ? Number(art.getAttribute("data-art-stage")) : -1,
    };
  }, index);
}

async function testProcessWheelScroll(browser) {
  const viewports = [
    { name: "1920x1080", width: 1920, height: 1080 },
    { name: "1366x768", width: 1366, height: 768 },
    { name: "1024x768", width: 1024, height: 768 },
  ];

  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
    await openNavIfNeeded(page);
    await page.locator('.site-nav a[data-nav-section="process"]').click();
    await waitForProcessSettle(page);

    const start = await processActiveState(page);
    assert(start.card === 0 && start.button === 0 && start.art === 0, `${vp.name} wheel start is step 1`);
    assert(start.meta === "Step 1 of 8", `${vp.name} wheel start counter is Step 1 of 8 (got ${start.meta})`);

    const seen = [0];
    let last = 0;
    for (let target = 0; target < 8; target += 1) {
      for (let n = 0; n < 120 && last < target; n += 1) {
        await page.mouse.move(Math.round(vp.width * 0.72), Math.round(vp.height * 0.55));
        await page.mouse.wheel(0, 40);
        await page.waitForTimeout(20);
        const state = await processActiveState(page);
        assert(
          state.card === state.button && state.card === state.art,
          `${vp.name} wheel keeps card, button and art in sync (card ${state.card + 1}, button ${state.button + 1}, art ${state.art + 1})`,
        );
        if (state.card !== last) {
          assert(state.card > last, `${vp.name} wheel must not go backwards (${last + 1} → ${state.card + 1})`);
          last = state.card;
          seen.push(last);
        }
      }
      await waitForProcessSettle(page);
      const landed = await processStepGeom(page, target);
      last = landed.current;
      if (!seen.includes(last) && last >= 0) {
        seen.push(last);
      }
      assert(
        landed.current === target && landed.button === target && landed.art === target,
        `${vp.name} wheel lands on step ${target + 1} (card ${landed.current + 1}, button ${landed.button + 1}, art ${landed.art + 1})`,
      );
      assert(
        landed.top >= landed.header - 2,
        `${vp.name} step ${target + 1} is fully below the header (top ${landed.top.toFixed(1)} vs header ${landed.header.toFixed(1)})`,
      );
      assert(
        landed.bottom <= landed.viewH + 8,
        `${vp.name} step ${target + 1} is fully in view (bottom ${landed.bottom.toFixed(1)} vs ${landed.viewH})`,
      );
      if (target > 0) {
        const minTop = landed.header + 0.15 * (landed.viewH - landed.header);
        assert(
          landed.top >= minTop - 2,
          `${vp.name} step ${target + 1} activates at the upper third, not under the header (top ${landed.top.toFixed(1)}, min ${minTop.toFixed(1)})`,
        );
      }
    }
    const seenLabel = [...new Set(seen)].map((index) => index + 1).join(",");
    for (let index = 0; index < 8; index += 1) {
      assert(seen.includes(index), `${vp.name} wheel visited step ${index + 1} in order (seen ${seenLabel})`);
    }
    const end = await processActiveState(page);
    assert(end.meta === "Step 8 of 8", `${vp.name} wheel end counter is Step 8 of 8 (got ${end.meta})`);

    await openNavIfNeeded(page);
    await page.locator('.site-nav a[data-nav-section="work"]').click();
    await waitForProcessSettle(page);
    const left = await page.evaluate(() => {
      const work = document.getElementById("work");
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-offset")) || 72;
      return {
        hash: location.hash,
        workTop: work ? work.getBoundingClientRect().top : 9999,
        header,
        snap: document.documentElement.classList.contains("process-snap"),
      };
    });
    assert(left.hash === "#work", `${vp.name} Work nav is not trapped by process snap (hash ${left.hash})`);
    assert(
      Math.abs(left.workTop - left.header) <= 24,
      `${vp.name} Work heading lands under the header, not on a process step (top ${left.workTop.toFixed(1)})`,
    );
    assert(!left.snap, `${vp.name} process snap is off after leaving the section`);
    await context.close();
  }
}

async function testProcessScrollStory(browser) {
  const viewports = [
    { name: "1920x1080", width: 1920, height: 1080 },
    { name: "1366x768", width: 1366, height: 768 },
    { name: "1280x720", width: 1280, height: 720 },
    { name: "1024x768", width: 1024, height: 768 },
  ];

  for (const vp of viewports) {
    const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
    await openNavIfNeeded(page);
    await page.locator('.site-nav a[data-nav-section="process"]').click();
    await waitForScrollSettle(page);

    const titles = [
      "Request & quote",
      "Terminology and reference",
      "Translation",
      "Quality check",
      "Peer review / LQA",
      "Final format & layout",
      "Delivery",
      "Feedback & corrections",
    ];

    const start = await page.evaluate(() => {
      const step = document.querySelector("[data-story-step]");
      const panel = document.querySelector(".process-story-sticky");
      const currentBtn = document.querySelector("[data-progress-dot][aria-current='step']");
      const meta = document.querySelector("[data-progress-meta]")?.textContent?.replace(/\s+/g, " ").trim();
      const title = document.querySelector("[data-progress-title]")?.textContent?.replace(/\s+/g, " ").trim();
      const btn = document.querySelector("[data-progress-dot]");
      const btnCs = btn ? getComputedStyle(btn) : null;
      return {
        current: step?.classList.contains("is-current"),
        sticky: panel ? getComputedStyle(panel).position : "",
        meta,
        title,
        currentIndex: currentBtn ? currentBtn.getAttribute("data-progress-dot") : null,
        hasBigNum: Boolean(document.querySelector("[data-progress-num]")),
        btnHeight: btn ? btn.getBoundingClientRect().height : 0,
        btnFont: btnCs ? btnCs.fontFamily : "",
      };
    });
    assert(start.current, `${vp.name} step 1 is active at the start of #process`);
    assert(!start.hasBigNum, `${vp.name} oversized step number is gone`);
    assert(start.meta === "Step 1 of 8", `${vp.name} status is Step 1 of 8 (got ${start.meta})`);
    assert(start.title === titles[0], `${vp.name} status title is ${titles[0]} (got ${start.title})`);
    assert(start.currentIndex === "0", `${vp.name} first step button has aria-current`);
    assert(start.btnHeight >= 36, `${vp.name} step buttons are at least 36px tall (got ${start.btnHeight.toFixed(1)})`);
    assert(!/mono/i.test(start.btnFont), `${vp.name} step buttons use a proportional font (got ${start.btnFont})`);

    const dots = page.locator("[data-process-root] [data-progress-dot]");
    for (let index = 0; index < 8; index += 1) {
      await dots.nth(index).click();
      await waitForScrollSettle(page);
      const state = await page.evaluate((i) => {
        const steps = [...document.querySelectorAll("[data-story-step]")];
        const panel = document.querySelector(".process-story-sticky");
        const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-offset")) || 72;
        const panelRect = panel.getBoundingClientRect();
        const current = steps.findIndex((step) => step.classList.contains("is-current"));
        const currentBtn = document.querySelector("[data-progress-dot][aria-current='step']");
        const meta = document.querySelector("[data-progress-meta]")?.textContent?.replace(/\s+/g, " ").trim() || "";
        const title = document.querySelector("[data-progress-title]")?.textContent?.replace(/\s+/g, " ").trim() || "";
        return {
          current,
          sticky: panel ? getComputedStyle(panel).position : "",
          pinned: panelRect.top >= header - 4,
          meta,
          title,
          currentIndex: currentBtn ? currentBtn.getAttribute("data-progress-dot") : null,
        };
      }, index);
      const n = String(index + 1);
      assert(state.current === index, `${vp.name} click ${n} activates step ${n} (got ${state.current + 1})`);
      assert(state.sticky === "sticky", `${vp.name} panel CSS is sticky at step ${n}`);
      assert(state.pinned, `${vp.name} sticky panel stays pinned at step ${n}`);
      const panelFit = await page.evaluate(() => {
        const panel = document.querySelector(".process-story-sticky");
        if (!panel) {
          return { missing: true };
        }
        const r = panel.getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, viewH: window.innerHeight };
      });
      assert(
        panelFit.bottom <= panelFit.viewH + 2 && panelFit.top >= -2,
        `${vp.name} sticky panel fully visible after click ${n} (t ${panelFit.top.toFixed(1)} b ${panelFit.bottom.toFixed(1)})`,
      );
      assert(state.meta === `Step ${n} of 8`, `${vp.name} status is Step ${n} of 8 (got ${state.meta})`);
      assert(state.title === titles[index], `${vp.name} status title is ${titles[index]} (got ${state.title})`);
      assert(state.currentIndex === String(index), `${vp.name} step ${n} button has aria-current`);
      const geom = await processStepGeom(page, index);
      assert(
        geom.top >= geom.header - 2,
        `${vp.name} click ${n} lands fully below the header (top ${geom.top.toFixed(1)})`,
      );
      assert(
        geom.bottom <= geom.viewH + 8,
        `${vp.name} click ${n} step is fully in view (bottom ${geom.bottom.toFixed(1)} vs ${geom.viewH})`,
      );
      assert(
        geom.top <= geom.mark + 28,
        `${vp.name} click ${n} is at or past the activation line (top ${geom.top.toFixed(1)}, mark ${geom.mark.toFixed(1)})`,
      );
    }

    await page.evaluate(() => {
      const last = document.querySelectorAll("[data-story-step]")[7];
      const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-offset")) || 72;
      const mark = header + 0.3 * (window.innerHeight - header);
      window.scrollTo(0, window.scrollY + last.getBoundingClientRect().top - mark);
    });
    await waitForScrollSettle(page);
    const lastState = await page.evaluate(() => {
      const last = document.querySelectorAll("[data-story-step]")[7];
      const r = last.getBoundingClientRect();
      const current = document.querySelector("[data-progress-dot][aria-current='step']");
      const art = document.querySelector("[data-art-stage].is-active");
      return {
        current: current ? current.getAttribute("data-progress-dot") : null,
        art: art ? art.getAttribute("data-art-stage") : null,
        lastTop: r.top,
        lastBottom: r.bottom,
        viewH: window.innerHeight,
      };
    });
    assert(
      lastState.lastBottom <= lastState.viewH + 8,
      `${vp.name} step 8 is in view (bottom ${lastState.lastBottom.toFixed(1)} vs ${lastState.viewH})`,
    );
    assert(lastState.current === "7", `${vp.name} counter matches visible step 8 (got ${Number(lastState.current) + 1})`);
    assert(lastState.art === "7", `${vp.name} art matches visible step 8 (got ${Number(lastState.art) + 1})`);

    await context.close();
  }
}

async function testHeroCtas(browser) {
  const short = [
    { name: "1280x720", width: 1280, height: 720 },
    { name: "1366x768", width: 1366, height: 768 },
  ];
  for (const lang of ["en", "cs", "ru"]) {
    for (const vp of short) {
      const context = await browser.newContext({ viewport: { width: vp.width, height: vp.height } });
      const page = await context.newPage();
      await page.goto(`${BASE}/${lang}/`, { waitUntil: "networkidle" });
      const fit = await page.evaluate(() => {
        const actions = document.querySelector(".hero-actions");
        if (!actions) {
          return { missing: true };
        }
        const r = actions.getBoundingClientRect();
        return { missing: false, top: r.top, bottom: r.bottom, viewH: window.innerHeight };
      });
      if (fit.missing) {
        assert(false, `${lang} ${vp.name} hero CTAs missing`);
      } else {
        assert(
          fit.bottom <= fit.viewH - 2 && fit.top >= 0,
          `${lang} ${vp.name} hero CTAs above the fold (bottom ${fit.bottom.toFixed(1)} vs ${fit.viewH})`,
        );
      }
      await context.close();
    }
  }

  const wide = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
  const page = await wide.newPage();
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  const size = await page.evaluate(() => parseFloat(getComputedStyle(document.querySelector(".hero-copy h1")).fontSize));
  assert(size >= 52, `1920x1080 hero heading is not shrunk (${size.toFixed(1)}px)`);
  await wide.close();
}

async function testTermPopoversTouch(browser) {
  const context = await browser.newContext({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const page = await context.newPage();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  const trigger = page.locator('h3 [data-term="lqa"]').first();
  await trigger.scrollIntoViewIfNeeded();
  await trigger.tap();
  await page.waitForTimeout(140);
  let box = await measureOpenPopover(page);
  assert(popoverInViewport(box), "touch tap opens a term popover and it stays open");
  await page.keyboard.press("Escape");
  await page.waitForTimeout(80);
  box = await measureOpenPopover(page);
  assert(!box, "touch Escape closes the popover");
  await trigger.tap();
  await page.waitForTimeout(100);
  box = await measureOpenPopover(page);
  assert(popoverInViewport(box), "second tap after Escape opens the popover again");
  await page.locator("#hero-title").tap();
  await page.waitForTimeout(100);
  box = await measureOpenPopover(page);
  assert(!box, "tap outside closes the popover");
  await context.close();
}

const ONLY = process.env.TEST_ONLY || "";
const browser = await launch();
try {
  if (ONLY === "process-wheel") {
    await testProcessWheelScroll(browser);
  } else if (ONLY === "process-story") {
    await testProcessScrollStory(browser);
  } else {
  await testNavOffsets(browser);
  await testLangSwitch(browser);
  await testLangSwitchFromEverySection(browser);
  await testProcessSteps(browser);
  await testProcessStickyFit(browser);
  await testProcessCopy(browser);
  await testProcessScrollStory(browser);
  await testProcessWheelScroll(browser);
  await testHeroCtas(browser);
  await testFormatPicker(browser);
  await testTermPopovers(browser);
  await testTermPopoversTouch(browser);
  await testAllTermTriggers(browser);
  await testWorkTabs(browser);
  await testWorkLayout(browser);
  await testSpecLinks(browser);
  await testContactForm(browser);
  await testToolsChips(browser);
  await testFooterContact(browser);
  await testRootRedirect(browser);
  }
} finally {
  await browser.close();
}

if (failed) {
  console.error(`\n${failed} check(s) failed`);
  process.exit(1);
}
console.log("\nAll nav/lang checks passed");
