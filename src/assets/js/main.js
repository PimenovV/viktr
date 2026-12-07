(function () {
  const LANG_KEY = "viktr:lang";
  const SCROLL_KEY = "viktr:scroll";
  const SCROLL_TTL_MS = 15000;
  const HEADER_GAP = 8;
  const SUPPORTED_LANGS = ["en", "cs", "ru"];

  if ((window.location.hash || readScrollSoon()) && "scrollRestoration" in history) {
    history.scrollRestoration = "manual";
  }

  function readScrollSoon() {
    try {
      return Boolean(sessionStorage.getItem(SCROLL_KEY));
    } catch {
      return false;
    }
  }

  const header = document.querySelector(".site-header");
  const toggle = document.querySelector("[data-nav-toggle]");
  const panel = document.querySelector("[data-nav-panel]");
  const form = document.getElementById("contact-form");
  const navLinks = [...document.querySelectorAll(".site-nav a[data-nav-section]")];
  const langLinks = [...document.querySelectorAll("[data-lang-switch]")];
  const snapUnits = [...document.querySelectorAll("[data-snap-section]")];
  const homeSections = snapUnits.length
    ? snapUnits
    : [...document.querySelectorAll("#hero, .section-heading[id]")];
  const NAV_SECTION_IDS = [
    "hero",
    "services",
    "process",
    "specializations",
    "work",
    "pricing",
    "about",
    "tools",
    "contact",
  ];

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function headerBottom() {
    if (!header) {
      return 0;
    }
    const inner = header.querySelector(".header-inner") || header;
    return Math.max(0, Math.round(inner.getBoundingClientRect().bottom));
  }

  function headerOffset() {
    return headerBottom() + HEADER_GAP;
  }

  function setHeaderOffset() {
    const px = headerOffset();
    document.documentElement.style.setProperty("--header-offset", `${px}px`);
    return px;
  }

  function sectionDocTop(el) {
    return window.scrollY + el.getBoundingClientRect().top;
  }

  function scrollBehavior(instant) {
    if (instant || prefersReducedMotion()) {
      return "auto";
    }
    return "smooth";
  }

  function setMenuOpen(open) {
    if (!toggle || !panel) {
      return;
    }
    toggle.setAttribute("aria-expanded", open ? "true" : "false");
    panel.classList.toggle("is-open", open);
  }

  function closeMenu() {
    setMenuOpen(false);
  }

  function afterLayout(fn) {
    requestAnimationFrame(() => {
      requestAnimationFrame(fn);
    });
  }

  function scrollToId(id, instant) {
    if (!id || id === "top") {
      window.scrollTo({ top: 0, behavior: scrollBehavior(instant) });
      return;
    }
    const el = document.getElementById(id);
    if (!el) {
      return;
    }
    const behavior = scrollBehavior(instant);
    const snap = (how) => {
      const offset = setHeaderOffset();
      const top = window.scrollY + el.getBoundingClientRect().top - offset;
      window.scrollTo({ top: Math.max(0, top), behavior: how });
    };
    snap(behavior);
    afterLayout(() => snap(behavior === "smooth" ? "smooth" : "auto"));
  }

  function samePageUrl(url) {
    return url.origin === window.location.origin && url.pathname === window.location.pathname;
  }

  function isUsable(el) {
    if (!el || el.hidden) {
      return false;
    }
    const cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0) {
      return false;
    }
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function sectionBox(el) {
    return (el && el.closest && el.closest("section")) || el;
  }

  function navSections() {
    return NAV_SECTION_IDS.map((id) => {
      const el = document.getElementById(id);
      const box = el ? sectionBox(el) : null;
      return box && isUsable(box) ? { id, box } : null;
    }).filter(Boolean);
  }

  function pickSection() {
    const probe = headerOffset();
    const sections = navSections();
    if (!sections.length) {
      return { id: "", box: document.getElementById("content") };
    }
    let current = sections[0];
    let bestTop = -Infinity;
    for (const item of sections) {
      const top = item.box.getBoundingClientRect().top;
      if (top <= probe + 24 && top >= bestTop) {
        bestTop = top;
        current = item;
      }
    }
    return current;
  }

  function activeSectionId() {
    const fromDom = document.documentElement.getAttribute("data-active-section");
    if (fromDom) {
      return fromDom;
    }
    const current = document.querySelector('.site-nav a[data-nav-section][aria-current="true"]');
    if (current) {
      return current.getAttribute("data-nav-section") || "";
    }
    return pickSection()?.id || window.location.hash.replace(/^#/, "");
  }

  function sectionState() {
    const id = activeSectionId();
    const heading = id ? document.getElementById(id) : null;
    const box = heading ? sectionBox(heading) : null;
    if (!box || !id) {
      return { id: window.location.hash.replace(/^#/, ""), ratio: 0 };
    }
    const offset = headerOffset();
    const top = sectionDocTop(box);
    const height = Math.max(box.getBoundingClientRect().height, 1);
    const ratio = (window.scrollY + offset - top) / height;
    return { id, ratio };
  }

  function persistScroll() {
    const state = sectionState();
    try {
      sessionStorage.setItem(
        SCROLL_KEY,
        JSON.stringify({
          id: state.id,
          ratio: state.ratio,
          at: Date.now(),
        }),
      );
    } catch {
      /* ignore quota / private mode */
    }
    return state;
  }

  function readScroll() {
    try {
      const raw = sessionStorage.getItem(SCROLL_KEY);
      if (!raw) {
        return null;
      }
      const data = JSON.parse(raw);
      if (!data || Date.now() - Number(data.at) > SCROLL_TTL_MS) {
        sessionStorage.removeItem(SCROLL_KEY);
        return null;
      }
      return data;
    } catch {
      return null;
    }
  }

  function clearScroll() {
    try {
      sessionStorage.removeItem(SCROLL_KEY);
    } catch {
      /* ignore */
    }
  }

  function restoreScroll(finalPass) {
    const stored = readScroll();
    const hashId = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    setHeaderOffset();

    if (stored && stored.id) {
      const heading = document.getElementById(stored.id);
      const box = heading ? sectionBox(heading) : null;
      if (box && isUsable(box)) {
        const offset = headerOffset();
        const top = sectionDocTop(box);
        const height = Math.max(box.getBoundingClientRect().height, 1);
        const ratio = Number.isFinite(stored.ratio) ? stored.ratio : 0;
        const y = top + ratio * height - offset;
        window.scrollTo({ top: Math.max(0, y), behavior: "auto" });
        if (finalPass) {
          clearScroll();
        }
        return;
      }
    }

    if (hashId) {
      scrollToId(hashId, true);
    }
  }

  function decorateLangLinks() {
    const id = activeSectionId();
    const hash = id && id !== "top" ? `#${id}` : "";
    langLinks.forEach((link) => {
      const base = link.getAttribute("data-lang-href") || link.getAttribute("href");
      if (!base) {
        return;
      }
      const url = new URL(base, window.location.origin);
      url.search = window.location.search;
      url.hash = hash;
      link.setAttribute("href", `${url.pathname}${url.search}${url.hash}`);
    });
    return { id, ratio: 0 };
  }

  function rememberLang(id) {
    if (!SUPPORTED_LANGS.includes(id)) {
      return;
    }
    try {
      localStorage.setItem(LANG_KEY, id);
    } catch {
      /* ignore */
    }
  }

  function navIdFromHash(id) {
    if (!id) {
      return id;
    }
    if (id.startsWith("process-step-")) {
      return "process";
    }
    if (id.startsWith("work-") || id.startsWith("sample-")) {
      return "work";
    }
    if (id.startsWith("spec-")) {
      return "specializations";
    }
    return id;
  }

  function setActiveSection(id) {
    const navId = navIdFromHash(id);
    if (navId) {
      document.documentElement.setAttribute("data-active-section", navId);
    } else {
      document.documentElement.removeAttribute("data-active-section");
    }
    navLinks.forEach((link) => {
      const section = link.getAttribute("data-nav-section");
      if (section === "blog") {
        return;
      }
      if (section === navId) {
        link.setAttribute("aria-current", "true");
      } else if (link.getAttribute("aria-current") === "true") {
        link.removeAttribute("aria-current");
      }
    });
  }

  let sectionObserver = null;

  function bindSectionObserver() {
    if (!homeSections.length || !("IntersectionObserver" in window)) {
      return;
    }
    if (sectionObserver) {
      sectionObserver.disconnect();
    }
    const offset = headerOffset();
    sectionObserver = new IntersectionObserver(
      () => {
        onScrollSpy();
      },
      {
        root: null,
        rootMargin: `-${offset}px 0px -45% 0px`,
        threshold: [0, 0.05, 0.15, 0.35],
      },
    );
    homeSections.forEach((section) => {
      sectionObserver.observe(section);
    });
  }

  function onScrollSpy() {
    if (!homeSections.length) {
      return;
    }
    const maxY = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    // Short last section (Contact + footer) never reaches a mid-viewport probe.
    if (window.scrollY >= maxY - 4) {
      const last = homeSections[homeSections.length - 1];
      if (last && last.id) {
        setActiveSection(last.id);
      }
      return;
    }
    // Match the wheel-snap probe: section top under the sticky header.
    const probe = headerOffset() + 8;
    let current = homeSections[0];
    for (const el of homeSections) {
      if (el.getBoundingClientRect().top <= probe + 24) {
        current = el;
      }
    }
    if (current && current.id) {
      setActiveSection(current.id);
    }
  }

  if (header) {
    const onScroll = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  setHeaderOffset();
  window.addEventListener("resize", () => {
    setHeaderOffset();
    bindSectionObserver();
    onScrollSpy();
    decorateLangLinks();
  });

  if (typeof ResizeObserver === "function" && header) {
    const ro = new ResizeObserver(() => {
      setHeaderOffset();
      bindSectionObserver();
    });
    ro.observe(header);
    const inner = header.querySelector(".header-inner");
    if (inner) {
      ro.observe(inner);
    }
  }

  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      setHeaderOffset();
      bindSectionObserver();
      restoreScroll(false);
    });
  }

  window.addEventListener("load", () => {
    setHeaderOffset();
    bindSectionObserver();
    restoreScroll(true);
    onScrollSpy();
  });

  if (toggle && panel) {
    toggle.addEventListener("click", () => {
      setMenuOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        closeMenu();
      }
    });
  }

  document.querySelectorAll(".site-nav a, .hero-actions a, .skip-link, .site-footer a[href='#top']").forEach((link) => {
    link.addEventListener("click", (event) => {
      const href = link.getAttribute("href");
      if (!href) {
        return;
      }
      let url;
      try {
        url = new URL(href, window.location.href);
      } catch {
        closeMenu();
        return;
      }
      if (!samePageUrl(url) || !url.hash) {
        closeMenu();
        return;
      }
      event.preventDefault();
      const id = decodeURIComponent(url.hash.slice(1));
      closeMenu();
      afterLayout(() => {
        setHeaderOffset();
        scrollToId(id, false);
        if (id) {
          history.pushState(null, "", `#${id}`);
        }
        if (id && id !== "top") {
          setActiveSection(id);
        }
        onScrollSpy();
        decorateLangLinks();
      });
    });
  });

  langLinks.forEach((link) => {
    if (!link.getAttribute("data-lang-href")) {
      link.setAttribute("data-lang-href", link.getAttribute("href") || "");
    }
    const prepare = () => {
      persistScroll();
      decorateLangLinks();
    };
    link.addEventListener("pointerdown", prepare);
    link.addEventListener("focus", prepare);
    link.addEventListener("click", () => {
      rememberLang(link.getAttribute("data-lang") || "");
      persistScroll();
      decorateLangLinks();
    });
  });

  window.addEventListener("hashchange", () => {
    const id = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    if (!id) {
      return;
    }
    afterLayout(() => {
      setHeaderOffset();
      scrollToId(id, prefersReducedMotion());
      if (id !== "top") {
        setActiveSection(id);
      }
      decorateLangLinks();
    });
  });

  decorateLangLinks();
  bindSectionObserver();
  onScrollSpy();

  let spyTicking = false;
  window.addEventListener(
    "scroll",
    () => {
      if (spyTicking) {
        return;
      }
      spyTicking = true;
      requestAnimationFrame(() => {
        onScrollSpy();
        decorateLangLinks();
        spyTicking = false;
      });
    },
    { passive: true },
  );

  afterLayout(() => {
    setHeaderOffset();
    restoreScroll(false);
    onScrollSpy();
  });

  if (!form) {
    return;
  }

  const fieldsEl = form.querySelector("[data-form-fields]");
  const overlay = form.querySelector("[data-form-overlay]");
  const successPanel = form.querySelector("[data-overlay-success]");
  const errorPanel = form.querySelector("[data-overlay-error]");
  const successTitle = form.querySelector("[data-overlay-success-title]");
  const errorTitle = form.querySelector("[data-overlay-error-title]");
  const replyEl = form.querySelector("[data-overlay-reply]");
  const summaryName = form.querySelector("[data-summary-name]");
  const summaryEmail = form.querySelector("[data-summary-email]");
  const summaryPairRow = form.querySelector("[data-summary-pair-row]");
  const summaryPair = form.querySelector("[data-summary-pair]");
  const summaryMessage = form.querySelector("[data-summary-message]");
  const submitBtn = form.querySelector("[data-form-submit]");
  const submitIdle = form.querySelector("[data-submit-idle]");
  const submitBusy = form.querySelector("[data-submit-busy]");
  const againBtn = form.querySelector("[data-form-again]");
  const retryBtn = form.querySelector("[data-form-retry]");
  const requiredMsg = form.getAttribute("data-required") || "";
  const invalidEmailMsg = form.getAttribute("data-invalid-email") || "";

  function setFormState(state) {
    switch (state) {
      case "idle":
      case "sending":
      case "success":
      case "error":
        break;
      default: {
        const _exhaustive = state;
        void _exhaustive;
        return;
      }
    }

    form.dataset.state = state;

    if (submitBtn) {
      const sending = state === "sending";
      submitBtn.disabled = sending;
      submitBtn.setAttribute("aria-busy", sending ? "true" : "false");
    }
    if (submitIdle) {
      submitIdle.hidden = state === "sending";
    }
    if (submitBusy) {
      submitBusy.hidden = state !== "sending";
    }

    const overlayOn = state === "success" || state === "error";
    if (overlay) {
      overlay.hidden = !overlayOn;
      overlay.setAttribute("aria-hidden", overlayOn ? "false" : "true");
      if (state === "success") {
        overlay.setAttribute("role", "status");
        overlay.setAttribute("aria-live", "polite");
      } else if (state === "error") {
        overlay.setAttribute("role", "alert");
        overlay.setAttribute("aria-live", "assertive");
      } else {
        overlay.removeAttribute("role");
        overlay.removeAttribute("aria-live");
      }
    }
    if (successPanel) {
      successPanel.hidden = state !== "success";
    }
    if (errorPanel) {
      errorPanel.hidden = state !== "error";
    }
    if (fieldsEl && "inert" in fieldsEl) {
      fieldsEl.inert = overlayOn;
    }

    if (state === "success" && successTitle) {
      successTitle.focus({ preventScroll: true });
    } else if (state === "error" && errorTitle) {
      errorTitle.focus({ preventScroll: true });
    }
  }

  function snapshotForm() {
    const data = new FormData(form);
    return {
      name: String(data.get("name") || ""),
      email: String(data.get("email") || ""),
      pair: String(data.get("pair") || "").trim(),
      message: String(data.get("message") || ""),
    };
  }

  function fillSuccess(snapshot) {
    if (summaryName) {
      summaryName.textContent = snapshot.name;
    }
    if (summaryEmail) {
      summaryEmail.textContent = snapshot.email;
    }
    if (summaryPairRow && summaryPair) {
      if (snapshot.pair) {
        summaryPairRow.hidden = false;
        summaryPair.textContent = snapshot.pair;
      } else {
        summaryPairRow.hidden = true;
        summaryPair.textContent = "";
      }
    }
    if (summaryMessage) {
      summaryMessage.textContent = snapshot.message;
    }
    if (replyEl) {
      const template = form.getAttribute("data-sent-reply") || "";
      replyEl.textContent = template.replace("%email%", snapshot.email);
    }
  }

  function bindValidity(input) {
    input.addEventListener("invalid", () => {
      if (input.validity.valueMissing) {
        input.setCustomValidity(requiredMsg);
      } else if (input.validity.typeMismatch) {
        input.setCustomValidity(invalidEmailMsg);
      } else {
        input.setCustomValidity("");
      }
    });
    input.addEventListener("input", () => {
      input.setCustomValidity("");
    });
  }

  form.querySelectorAll("input[required], textarea[required]").forEach(bindValidity);
  setFormState("idle");

  function formPayload(provider) {
    const snapshot = snapshotForm();
    const template = form.getAttribute("data-subject-template") || "Website inquiry from %name%";
    const subject = template.replace("%name%", snapshot.name);
    const botcheck = new FormData(form).get("botcheck") ? "true" : "";

    switch (provider) {
      case "web3forms":
        return {
          access_key: form.getAttribute("data-key") || "",
          name: snapshot.name,
          email: snapshot.email,
          message: snapshot.message,
          subject,
          from_name: form.getAttribute("data-from-name") || "pimenov website",
          botcheck,
          ...(snapshot.pair ? { language_pair: snapshot.pair } : {}),
        };
      case "formspree":
        return {
          name: snapshot.name,
          email: snapshot.email,
          message: snapshot.message,
          _subject: subject,
          ...(snapshot.pair ? { language_pair: snapshot.pair } : {}),
        };
      default: {
        const _never = provider;
        void _never;
        return null;
      }
    }
  }

  async function submitRemote(provider) {
    const url = form.getAttribute("data-endpoint") || "https://api.web3forms.com/submit";
    const snapshot = snapshotForm();
    const payload = formPayload(provider);
    if (!payload) {
      setFormState("error");
      return;
    }

    setFormState("sending");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify(payload),
      });
      const json = await response.json().catch(() => ({}));
      if (json.success === true) {
        fillSuccess(snapshot);
        setFormState("success");
        return;
      }
      setFormState("error");
    } catch {
      setFormState("error");
    }
  }

  if (againBtn) {
    againBtn.addEventListener("click", () => {
      form.reset();
      setFormState("idle");
      const first = form.querySelector("input[name='name']");
      if (first) {
        first.focus();
      }
    });
  }

  if (retryBtn) {
    retryBtn.addEventListener("click", () => {
      setFormState("idle");
      if (submitBtn) {
        submitBtn.focus();
      }
    });
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const provider = form.getAttribute("data-provider") || "";
    switch (provider) {
      case "web3forms":
      case "formspree":
        submitRemote(provider);
        break;
      default: {
        const _never = provider;
        void _never;
        setFormState("error");
      }
    }
  });
})();
