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
  const homeSections = [...document.querySelectorAll("#hero, .section-heading[id]")];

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
    setHeaderOffset();
    el.scrollIntoView({
      behavior: scrollBehavior(instant),
      block: "start",
    });
  }

  function samePageUrl(url) {
    return url.origin === window.location.origin && url.pathname === window.location.pathname;
  }

  function pickSection() {
    const hashId = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    const hashed = hashId ? document.getElementById(hashId) : null;
    const probe = headerOffset();
    if (hashed) {
      const rect = hashed.getBoundingClientRect();
      if (rect.bottom > probe && rect.top < window.innerHeight) {
        return hashed;
      }
    }
    const candidates = [
      ...homeSections,
      ...document.querySelectorAll("[data-story-step]"),
      ...document.querySelectorAll("[data-work-panel]"),
      ...document.querySelectorAll("[data-spec-card]"),
    ];
    if (!candidates.length) {
      return document.getElementById("content");
    }
    let current = candidates[0];
    for (const el of candidates) {
      if (el.getBoundingClientRect().top <= probe + 24) {
        current = el;
      }
    }
    return current;
  }

  function sectionState() {
    const el = pickSection();
    if (!el || !el.id) {
      return { id: window.location.hash.replace(/^#/, ""), ratio: 0 };
    }
    const offset = headerOffset();
    const top = sectionDocTop(el);
    const height = Math.max(el.getBoundingClientRect().height, 1);
    const ratio = (window.scrollY + offset - top) / height;
    return { id: el.id, ratio };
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

    if (stored && stored.id && document.getElementById(stored.id)) {
      const el = document.getElementById(stored.id);
      const offset = headerOffset();
      const top = sectionDocTop(el);
      const height = Math.max(el.getBoundingClientRect().height, 1);
      const ratio = Number.isFinite(stored.ratio) ? stored.ratio : 0;
      const y = top + ratio * height - offset;
      window.scrollTo({ top: Math.max(0, y), behavior: "auto" });
      if (finalPass) {
        clearScroll();
      }
      return;
    }

    if (hashId) {
      scrollToId(hashId, true);
    }
  }

  function decorateLangLinks() {
    const state = sectionState();
    const hash = state.id ? `#${state.id}` : window.location.hash;
    langLinks.forEach((link) => {
      const base = link.getAttribute("data-lang-href") || link.getAttribute("href");
      if (!base) {
        return;
      }
      const url = new URL(base, window.location.origin);
      url.search = window.location.search;
      url.hash = hash || "";
      link.setAttribute("href", `${url.pathname}${url.search}${url.hash}`);
    });
    return state;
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
    if (id.startsWith("work-")) {
      return "work";
    }
    if (id.startsWith("spec-")) {
      return "specializations";
    }
    return id;
  }

  function setActiveSection(id) {
    const navId = navIdFromHash(id);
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
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0] && visible[0].target.id) {
          setActiveSection(visible[0].target.id);
        }
      },
      {
        root: null,
        rootMargin: `-${offset}px 0px -58% 0px`,
        threshold: [0, 0.1, 0.25],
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
    const probe = headerOffset() + 24;
    let current = homeSections[0];
    for (const el of homeSections) {
      if (el.getBoundingClientRect().top <= probe) {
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

  const statusEl = form.querySelector("[data-form-status]");
  const submitBtn = form.querySelector("[data-form-submit]");
  const defaultSubmitLabel = submitBtn ? submitBtn.textContent : "";

  function setFormStatus(kind, text) {
    if (!statusEl) {
      return;
    }
    statusEl.hidden = !text;
    statusEl.textContent = text || "";
    statusEl.classList.toggle("is-success", kind === "success");
    statusEl.classList.toggle("is-error", kind === "error");
  }

  function setSending(on) {
    if (!submitBtn) {
      return;
    }
    submitBtn.disabled = on;
    submitBtn.setAttribute("aria-busy", on ? "true" : "false");
    submitBtn.textContent = on
      ? form.getAttribute("data-sending") || defaultSubmitLabel
      : defaultSubmitLabel;
  }

  function openMailto() {
    const email = form.getAttribute("data-email") || "";
    const subject = form.getAttribute("data-subject") || "";
    const labelName = form.getAttribute("data-label-name") || "Name";
    const labelEmail = form.getAttribute("data-label-email") || "Email";
    const labelPair = form.getAttribute("data-label-pair") || "Language pair";
    const data = new FormData(form);
    const lines = [
      `${labelName}: ${data.get("name") || ""}`,
      `${labelEmail}: ${data.get("email") || ""}`,
      `${labelPair}: ${data.get("pair") || ""}`,
      "",
      data.get("message") || "",
    ];
    const mailto = `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
    window.location.href = mailto;
  }

  async function submitRemote(provider) {
    const data = new FormData(form);
    const subject = form.getAttribute("data-subject") || "";
    const pairLabel = form.getAttribute("data-label-pair") || "Language pair";
    const payload = new FormData();
    let url = form.getAttribute("data-endpoint") || "";

    switch (provider) {
      case "web3forms":
        payload.append("access_key", form.getAttribute("data-key") || "");
        payload.append("subject", subject);
        payload.append("name", data.get("name") || "");
        payload.append("email", data.get("email") || "");
        payload.append("message", data.get("message") || "");
        payload.append(pairLabel, data.get("pair") || "");
        payload.append("botcheck", data.get("botcheck") ? "true" : "");
        url = url || "https://api.web3forms.com/submit";
        break;
      case "formspree":
        payload.append("name", data.get("name") || "");
        payload.append("email", data.get("email") || "");
        payload.append("message", data.get("message") || "");
        payload.append(pairLabel, data.get("pair") || "");
        payload.append("_subject", subject);
        break;
      default: {
        const _never = provider;
        void _never;
        openMailto();
        return;
      }
    }

    setSending(true);
    setFormStatus("", "");
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { Accept: "application/json" },
        body: payload,
      });
      const json = await response.json().catch(() => ({}));
      if (!response.ok || json.success === false) {
        throw new Error("send failed");
      }
      form.reset();
      setFormStatus("success", form.getAttribute("data-success") || "");
    } catch {
      setFormStatus("error", form.getAttribute("data-error") || "");
    } finally {
      setSending(false);
    }
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const provider = form.getAttribute("data-provider") || "mailto";
    switch (provider) {
      case "web3forms":
      case "formspree":
        submitRemote(provider);
        break;
      case "mailto":
        openMailto();
        break;
      default: {
        const _never = provider;
        void _never;
        openMailto();
      }
    }
  });
})();
