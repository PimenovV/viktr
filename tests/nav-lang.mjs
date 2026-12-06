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
        if (!panel || !heading || !intro) {
          return { missing: true };
        }
        const panelRect = panel.getBoundingClientRect();
        const headingRect = heading.getBoundingClientRect();
        const introRect = intro.getBoundingClientRect();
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
          introAlign: Math.abs(headingRect.left - introRect.left),
          introBelow: introRect.top >= headingRect.bottom - 2,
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
            `${lang} ${vp.name} last process dot in viewport (top ${fit.dotTop.toFixed(1)}, bottom ${fit.dotBottom.toFixed(1)})`,
          );
        }
        assert(fit.introBelow, `${lang} ${vp.name} process intro sits under the heading`);
        assert(fit.introAlign <= 8, `${lang} ${vp.name} process intro is full panel width (dx ${fit.introAlign.toFixed(1)})`);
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
  assert((await tabs.count()) === 3, `work has 3 tabs (got ${await tabs.count()})`);
  assert((await page.locator('[data-work-id="patents"]').count()) === 0, "patents example is removed");
  assert((await tabs.nth(0).getAttribute("aria-selected")) === "true", "first work tab selected by default");
  assert(await page.locator("#work-tyre-sops").isVisible(), "first work panel visible by default");
  assert((await page.locator("#work-title").innerText()) === "Work examples", "EN work heading is Work examples");
  assert((await page.locator('.site-nav a[data-nav-section="work"]').innerText()) === "Work examples", "EN nav label is Work examples");
  assert((await page.locator("#spec-automotive .spec-examples .spec-label").textContent()).trim() === "Work examples", "spec card uses Work examples label");

  const banned = await page.evaluate(() => {
    const root = document.querySelector("[data-work-root]");
    const text = root ? root.innerText : "";
    return ["By brief", "Podle zadání", "По брифу"].filter((label) => text.includes(label));
  });
  assert(banned.length === 0, `work does not show placeholder pairs (${banned.join(", ")})`);

  await page.goto(`${BASE}/en/#work-lqa-en-uk`, { waitUntil: "networkidle" });
  await page.waitForSelector("#work-lqa-en-uk");
  await waitForScrollSettle(page);
  const deep = await measure(page, "work-lqa-en-uk");
  assert(deep.hash === "#work-lqa-en-uk", `deep link keeps #work-lqa-en-uk (got ${deep.hash})`);
  assert(await page.locator("#work-lqa-en-uk").isVisible(), "deep link shows LQA panel");
  assert((await page.locator('[data-work-id="lqa-en-uk"][data-work-tab]').getAttribute("aria-selected")) === "true", "deep link selects LQA tab");
  assert(deep.headingTop >= deep.headerBottom - 3, `work panel not under header (offset ${deep.offset.toFixed(1)}px)`);

  await tabs.nth(1).click();
  await waitForScrollSettle(page);
  const second = await measure(page, "work-mech-power-docs");
  assert(second.hash === "#work-mech-power-docs", `second tab sets hash (got ${second.hash})`);
  assert(await page.locator("#work-mech-power-docs").isVisible(), "second work panel visible");
  assert(await page.locator("#work-mech-power-docs .work-panel-meta .pill").count() === 3, "detail meta is a row of three chips");
  assert(await page.locator("#work-mech-power-docs .work-panel-docs .pill").count() >= 1, "document types are a separate tag row");
  assert(await page.locator("#work-mech-power-docs .work-panel-specs a.pill").count() >= 1, "specialisation is a link chip");
  assert((await page.locator("#work-mech-power-docs .work-panel-meta a").count()) === 0, "meta row has no mixed-in links");
  assert((await page.locator("#work-mech-power-docs .work-client .work-panel-label").textContent()).trim() === "Client", "client footer has a Client label");

  await page.locator('[data-work-id="tyre-sops"][data-work-tab]').focus();
  await page.keyboard.press("ArrowDown");
  assert((await page.locator('[data-work-id="mech-power-docs"][data-work-tab]').getAttribute("aria-selected")) === "true", "ArrowDown selects the next work tab");

  await page.locator('.lang-switch a[data-lang="cs"]').click();
  await page.waitForURL(/\/cs\//);
  await waitForScrollSettle(page);
  const cs = new URL(page.url());
  assert(cs.hash === "#work-mech-power-docs", `lang switch keeps work hash (got ${cs.hash})`);
  assert(await page.locator("#work-mech-power-docs").isVisible(), "CS shows the same work item");
  assert((await page.locator("#work-title").innerText()) === "Ukázky práce", "CS work heading is Ukázky práce");
  await desktop.close();

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobile.newPage();
  await mPage.emulateMedia({ reducedMotion: "reduce" });
  await mPage.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  await mPage.waitForSelector("[data-work-root] [data-work-tab]");
  const selected = await mPage.locator("[data-work-tab]").nth(0).getAttribute("aria-selected");
  assert(selected === "true", `mobile first work tab is selected (got ${selected})`);
  await mPage.locator("[data-work-tab]").nth(2).click();
  await waitForScrollSettle(mPage);
  assert(await mPage.locator("#work-lqa-en-uk").isVisible(), "mobile chip list shows LQA panel below");
  const afterClick = await mPage.locator("[data-work-tab]").nth(2).getAttribute("aria-selected");
  assert(afterClick === "true", "mobile LQA tab selected");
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
      assert(layout.tabCount === 3, `${lang} ${vp.name} has 3 work tabs`);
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
      reply: "I'll reply to overlay@example.com as soon as possible.",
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
    const list = page.locator(".tool-list");
    assert((await page.locator(".tool-list .badge").count()) === 0, `${lang} tools have no preferred badge`);
    assert((await page.locator("#tools .badge").count()) === 0, `${lang} tools section has no badge`);
    assert((await page.locator(".tool-list li").count()) === 3, `${lang} has three tool chips`);
    assert((await list.textContent()).includes("Trados Studio"), `${lang} keeps Trados Studio`);
    const text = (await list.textContent()) || "";
    assert(!/Primary|Hlavní|Основной/i.test(text), `${lang} tool chips have no preferred label`);
    await context.close();
  }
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
      intro: "Step 5 only when you need it",
      step2: "Terminology and reference",
      step3chip: "Bilingual file",
      step5: "Peer review or comprehensive LQA",
      step6: "Final format & layout",
      step8: "Feedback & corrections",
    },
    cs: {
      heading: "Od vašich souborů k",
      intro: "Krok 5 jen tehdy, když ho potřebujete",
      step2: "Terminologie a",
      step3chip: "Bilingální soubor",
      step5: "Revize druhým lingvistou",
      step6: "Finální formát",
      step8: "Zpětná vazba a",
    },
    ru: {
      heading: "готового и",
      intro: "Шаг 5",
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
    const intro = await visible(page.locator(".process-heading h2 + p"));
    assert(heading.includes(copy.heading), `${lang} process heading updated (got ${heading})`);
    assert(intro.includes(copy.intro), `${lang} process intro mentions only step 5 (got ${intro})`);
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
    assert((await page.locator(".format-list [data-term-trigger]").count()) === 8, `${lang} has 8 format term badges`);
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

async function measureOpenPopover(page) {
  return page.evaluate(() => {
    const pop = document.querySelector(".term-popover.is-open, .term-popover:not([hidden])");
    if (!pop || pop.hidden) {
      return null;
    }
    const rect = pop.getBoundingClientRect();
    return {
      width: rect.width,
      height: rect.height,
      top: rect.top,
      bottom: rect.bottom,
      left: rect.left,
      right: rect.right,
      viewW: window.innerWidth,
      viewH: window.innerHeight,
      text: (pop.textContent || "").trim(),
    };
  });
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

      await trigger.hover();
      await page.waitForTimeout(160);
      let box = await measureOpenPopover(page);
      assert(popoverInViewport(box), `${label} hover popover in viewport (${box ? `${box.width.toFixed(0)}×${box.height.toFixed(0)}` : "none"})`);
      assert(box.text.length > 20, `${label} hover popover has a definition`);

      await page.keyboard.press("Escape");
      await page.waitForTimeout(60);
      box = await measureOpenPopover(page);
      assert(!box, `${label} Escape closes the popover`);

      await trigger.focus();
      await page.waitForTimeout(80);
      box = await measureOpenPopover(page);
      assert(popoverInViewport(box), `${label} focus popover in viewport`);

      await page.keyboard.press("Escape");
      await trigger.click();
      await page.waitForTimeout(80);
      box = await measureOpenPopover(page);
      assert(popoverInViewport(box), `${label} tap/click popover in viewport`);

      await page.locator("#process-title").click({ position: { x: 4, y: 4 } });
      await page.waitForTimeout(80);
      box = await measureOpenPopover(page);
      assert(!box, `${label} outside click closes the popover`);

      const format = page.locator('.format-list [data-term="docx"]');
      await format.evaluate((el) => {
        el.scrollIntoView({ block: "center", inline: "nearest" });
        el.click();
      });
      await page.waitForTimeout(120);
      box = await measureOpenPopover(page);
      assert(popoverInViewport(box), `${label} DOCX format badge popover in viewport`);
      if (box && lang === "en") {
        assert(
          box.text.toLowerCase().includes("word"),
          `${label} DOCX definition mentions Word`,
        );
      }

      await context.close();
    }
  }
}

const browser = await launch();
try {
  await testNavOffsets(browser);
  await testLangSwitch(browser);
  await testProcessSteps(browser);
  await testProcessStickyFit(browser);
  await testProcessCopy(browser);
  await testTermPopovers(browser);
  await testWorkTabs(browser);
  await testWorkLayout(browser);
  await testSpecLinks(browser);
  await testContactForm(browser);
  await testToolsChips(browser);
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
