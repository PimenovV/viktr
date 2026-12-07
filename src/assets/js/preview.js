(function () {
  const LOCK_MS = 650;
  const ACC_MS = 80;
  const DELTA_MIN = 30;
  const SLACK = 28;
  const EDGE_SLACK = 4;
  const BOTTOM_SLACK = 4;

  function workRows() {
    return [...document.querySelectorAll("details.work-row")];
  }

  function syncWorkAria(row) {
    const summary = row.querySelector("summary");
    if (summary) {
      summary.setAttribute("aria-expanded", row.open ? "true" : "false");
    }
  }

  function closeOtherWork(except) {
    workRows().forEach((row) => {
      if (row !== except && row.open) {
        row.open = false;
      }
      syncWorkAria(row);
    });
  }

  function closeSamplePanels(except) {
    document.querySelectorAll("[data-sample-panel]").forEach((panel) => {
      if (panel !== except && panel instanceof HTMLDetailsElement && panel.open) {
        panel.open = false;
      }
    });
  }

  function openWork(id) {
    if (!id) {
      return;
    }
    ensureWorkVisible(id);
    const el = document.getElementById(id);
    if (el && el.tagName === "DETAILS" && el.classList.contains("work-row")) {
      closeSamplePanels(null);
      closeOtherWork(el);
      el.open = true;
      syncWorkAria(el);
    }
  }

  function openSample(id) {
    if (!id) {
      return;
    }
    const el = document.getElementById(id);
    if (!(el instanceof HTMLDetailsElement) || !el.hasAttribute("data-sample-panel")) {
      return;
    }
    closeOtherWork(null);
    closeSamplePanels(el);
    el.open = true;
  }

  function fromHash() {
    const id = (window.location.hash || "").replace(/^#/, "");
    openWork(id);
    openSample(id);
  }

  document.addEventListener("toggle", (event) => {
    const row = event.target;
    if (!(row instanceof HTMLDetailsElement) || !row.classList.contains("work-row")) {
      return;
    }
    if (row.open) {
      closeOtherWork(row);
    }
    syncWorkAria(row);
  }, true);

  document.addEventListener("click", (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) {
      return;
    }
    const href = link.getAttribute("href") || "";
    const id = href.replace(/^#/, "");
    if (!id) {
      return;
    }
    if (id.startsWith("work-")) {
      openWork(id);
      return;
    }
    openSample(id);
  });

  workRows().forEach(syncWorkAria);

  let refreshWorkPanel = () => {};

  function ensureWorkVisible(id) {
    if (!id) {
      return;
    }
    const panel = document.querySelector("[data-work-panel]");
    const row = document.getElementById(id);
    if (!panel || !row || !row.classList.contains("work-row")) {
      return;
    }
    panel.removeAttribute("data-work-collapsed");
    panel.querySelectorAll("[data-work-filter]").forEach((select) => {
      if (select instanceof HTMLSelectElement) {
        select.value = "";
      }
    });
    refreshWorkPanel();
    row.hidden = false;
  }

  function bindWorkPanel() {
    const panel = document.querySelector("[data-work-panel]");
    const root = document.querySelector("[data-work-filters]");
    const table = document.querySelector("[data-work-table]");
    if (!panel || !root || !table) {
      return;
    }
    const fieldSelect = root.querySelector('[data-work-filter="field"]');
    const pairSelect = root.querySelector('[data-work-filter="pair"]');
    const empty = table.querySelector("[data-work-empty]");
    const moreBtn = panel.querySelector("[data-work-more]");
    const limit = Number.parseInt(panel.getAttribute("data-work-limit") || "6", 10) || 6;

    const labelFor = (template, count) =>
      String(template || "").replace(/%n/g, String(count));

    const apply = () => {
      const field = fieldSelect ? fieldSelect.value : "";
      const pair = pairSelect ? pairSelect.value : "";
      const collapsed = panel.hasAttribute("data-work-collapsed");
      const matched = [];
      workRows().forEach((row) => {
        const matchField = !field || row.getAttribute("data-work-field") === field;
        const rowPair = row.getAttribute("data-work-pair") || "";
        const matchPair =
          !pair ||
          rowPair === pair ||
          (pair === "EN → RU" && (rowPair === "EN → RU" || rowPair.startsWith("EN → RU")));
        const match = matchField && matchPair;
        if (!match && row.open) {
          row.open = false;
          syncWorkAria(row);
        }
        if (match) {
          matched.push(row);
        } else {
          row.hidden = true;
        }
      });
      matched.forEach((row, index) => {
        const hideByLimit = collapsed && index >= limit;
        row.hidden = hideByLimit;
        if (hideByLimit && row.open) {
          row.open = false;
          syncWorkAria(row);
        }
      });
      if (empty) {
        empty.hidden = matched.length > 0;
      }
      if (moreBtn) {
        const overflow = matched.length > limit;
        moreBtn.hidden = !overflow;
        if (overflow) {
          moreBtn.textContent = collapsed
            ? labelFor(moreBtn.getAttribute("data-label-more"), matched.length)
            : moreBtn.getAttribute("data-label-less") || "";
        }
      }
    };

    refreshWorkPanel = apply;

    moreBtn?.addEventListener("click", () => {
      if (panel.hasAttribute("data-work-collapsed")) {
        panel.removeAttribute("data-work-collapsed");
      } else {
        panel.setAttribute("data-work-collapsed", "");
      }
      apply();
    });

    fieldSelect?.addEventListener("change", () => {
      panel.setAttribute("data-work-collapsed", "");
      apply();
    });
    pairSelect?.addEventListener("change", () => {
      panel.setAttribute("data-work-collapsed", "");
      apply();
    });
    apply();
  }

  bindWorkPanel();
  fromHash();
  window.addEventListener("hashchange", fromHash);

  const units = () => [...document.querySelectorAll("[data-snap-section]")];

  function headerOffset() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--header-offset");
    const px = Number.parseFloat(raw);
    return Number.isFinite(px) ? px : 56;
  }

  function reducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function snapEnabled() {
    return (
      window.matchMedia("(pointer: fine)").matches &&
      window.matchMedia("(min-width: 1024px)").matches &&
      !reducedMotion()
    );
  }

  function syncClass() {
    document.documentElement.classList.toggle("preview-section-snap", snapEnabled());
  }

  function sectionTop(el) {
    return window.scrollY + el.getBoundingClientRect().top - headerOffset();
  }

  function maxScrollY() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function atMaxScroll() {
    return window.scrollY >= maxScrollY() - BOTTOM_SLACK;
  }

  function currentIndex() {
    const list = units();
    if (!list.length) {
      return 0;
    }
    // Short last section (Contact + footer) never reaches the header probe at
    // max scroll, so force the last unit active there.
    if (atMaxScroll()) {
      return list.length - 1;
    }
    const probe = headerOffset() + 8;
    let index = 0;
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].getBoundingClientRect().top <= probe + SLACK) {
        index = i;
      }
    }
    return index;
  }

  function scrollToY(y) {
    window.scrollTo({
      top: Math.max(0, Math.min(y, maxScrollY())),
      behavior: reducedMotion() ? "auto" : "smooth",
    });
  }

  function scrollToUnit(el) {
    scrollToY(sectionTop(el));
  }

  function step(direction) {
    const list = units();
    if (!list.length) {
      return;
    }
    const index = currentIndex();
    const el = list[index];
    const rect = el.getBoundingClientRect();
    const viewH = window.innerHeight;
    const offset = headerOffset();

    if (direction > 0) {
      if (index >= list.length - 1 || atMaxScroll()) {
        scrollToY(maxScrollY());
        return;
      }
      const taller = rect.height > viewH - offset + EDGE_SLACK;
      const bottomHidden = rect.bottom > viewH + EDGE_SLACK;
      if (taller && bottomHidden) {
        const remaining = rect.bottom - viewH;
        scrollToY(window.scrollY + Math.min(viewH - offset, remaining));
        return;
      }
      scrollToUnit(list[index + 1]);
      return;
    }

    // From Contact (last section) or the page bottom, always land on the
    // previous section top in one step — never a mid-section offset.
    if (atMaxScroll() || index >= list.length - 1) {
      if (list.length >= 2) {
        scrollToUnit(list[list.length - 2]);
      } else {
        scrollToY(0);
      }
      return;
    }

    const taller = rect.height > viewH - offset + EDGE_SLACK;
    const notAtStart = rect.top < offset - EDGE_SLACK;
    if (taller && notAtStart) {
      const remaining = offset - rect.top;
      scrollToY(window.scrollY - Math.min(viewH - offset, remaining));
      return;
    }
    if (index > 0) {
      scrollToUnit(list[index - 1]);
    } else {
      scrollToY(0);
    }
  }

  let locked = false;
  let acc = 0;
  let accTimer = 0;

  function onWheel(event) {
    if (!snapEnabled()) {
      return;
    }
    if (event.ctrlKey) {
      return;
    }
    if (event.target.closest("input, textarea, select, [contenteditable='true']")) {
      return;
    }
    event.preventDefault();
    if (locked) {
      acc = 0;
      return;
    }
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : 1);
    acc += delta;
    window.clearTimeout(accTimer);
    accTimer = window.setTimeout(() => {
      const dir = acc;
      acc = 0;
      if (Math.abs(dir) < DELTA_MIN) {
        return;
      }
      locked = true;
      step(dir > 0 ? 1 : -1);
      window.setTimeout(() => {
        locked = false;
        acc = 0;
      }, LOCK_MS);
    }, ACC_MS);
  }

  window.addEventListener("wheel", onWheel, { passive: false });
  syncClass();
  window.addEventListener("resize", syncClass);
  if (typeof window.matchMedia === "function") {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (motion.addEventListener) {
      motion.addEventListener("change", syncClass);
    }
  }
})();
