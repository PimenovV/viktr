(function () {
  const root = document.querySelector("[data-work-root]");
  if (!root) {
    return;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mq = window.matchMedia("(max-width: 1100px)");
  const tablist = root.querySelector("[data-work-tablist]");
  const tabs = [...root.querySelectorAll("[data-work-tab]")];
  const panels = [...root.querySelectorAll("[data-work-panel]")];
  const listLabel = tablist ? tablist.getAttribute("aria-label") : "";

  if (!tabs.length || !panels.length) {
    return;
  }

  let mobile = mq.matches;
  let activeId = tabs[0].getAttribute("data-work-id");

  function headerOffset() {
    const raw = getComputedStyle(document.documentElement).getPropertyValue("--header-offset");
    const px = Number.parseFloat(raw);
    return Number.isFinite(px) ? px : 72;
  }

  function idFromHash() {
    const hash = decodeURIComponent(window.location.hash.replace(/^#/, ""));
    const match = hash.match(/^work-(.+)$/);
    return match ? match[1] : "";
  }

  function findTab(id) {
    return tabs.find((tab) => tab.getAttribute("data-work-id") === id) || null;
  }

  function applyMode() {
    mobile = mq.matches;
    if (!tablist) {
      return;
    }
    if (mobile) {
      tablist.removeAttribute("role");
      tablist.removeAttribute("aria-orientation");
      tablist.removeAttribute("aria-label");
    } else {
      tablist.setAttribute("role", "tablist");
      tablist.setAttribute("aria-orientation", "vertical");
      if (listLabel) {
        tablist.setAttribute("aria-label", listLabel);
      }
    }
  }

  function select(id, options) {
    const opts = options || {};
    const tab = findTab(id);
    if (!tab) {
      return;
    }
    activeId = id;
    tabs.forEach((item) => {
      const on = item.getAttribute("data-work-id") === id;
      item.classList.toggle("is-active", on);
      if (mobile) {
        item.removeAttribute("role");
        item.removeAttribute("aria-selected");
        item.setAttribute("aria-expanded", on ? "true" : "false");
        item.tabIndex = 0;
      } else {
        item.setAttribute("role", "tab");
        item.removeAttribute("aria-expanded");
        item.setAttribute("aria-selected", on ? "true" : "false");
        item.tabIndex = on ? 0 : -1;
      }
    });
    panels.forEach((panel) => {
      const on = panel.getAttribute("data-work-id") === id;
      panel.hidden = !on;
      panel.classList.toggle("is-active", on);
      if (mobile) {
        panel.removeAttribute("role");
        panel.removeAttribute("tabindex");
      } else {
        panel.setAttribute("role", "tabpanel");
        panel.tabIndex = 0;
      }
    });
    if (opts.hash) {
      const next = `#work-${id}`;
      if (window.location.hash !== next) {
        history[opts.replace ? "replaceState" : "pushState"](null, "", next);
      }
    }
    if (opts.scroll) {
      const target = mobile ? tab : document.getElementById(`work-${id}`);
      if (target) {
        target.scrollIntoView({
          behavior: reduceMotion || opts.instant ? "auto" : "smooth",
          block: "start",
        });
      }
    }
    if (!mobile && opts.focusTab) {
      tab.focus();
    }
  }

  function selectFromHash(scroll) {
    const id = idFromHash();
    if (id && findTab(id)) {
      select(id, { hash: false, scroll: Boolean(scroll), instant: true });
      return true;
    }
    return false;
  }

  function onTabKey(event) {
    if (mobile) {
      return;
    }
    const keys = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key)) {
      return;
    }
    event.preventDefault();
    const index = tabs.indexOf(event.currentTarget);
    let next = index;
    switch (event.key) {
      case "ArrowUp":
      case "ArrowLeft":
        next = (index - 1 + tabs.length) % tabs.length;
        break;
      case "ArrowDown":
      case "ArrowRight":
        next = (index + 1) % tabs.length;
        break;
      case "Home":
        next = 0;
        break;
      case "End":
        next = tabs.length - 1;
        break;
      default: {
        const _exhaustive = event.key;
        void _exhaustive;
        return;
      }
    }
    const id = tabs[next].getAttribute("data-work-id");
    select(id, { hash: true, focusTab: true });
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      const id = tab.getAttribute("data-work-id");
      const already = id === activeId;
      select(id, { hash: true, scroll: mobile && !already });
    });
    tab.addEventListener("keydown", onTabKey);
  });

  applyMode();
  if (!selectFromHash(false)) {
    select(activeId, { hash: false });
  }

  function onViewportChange() {
    applyMode();
    select(activeId, { hash: false });
  }

  if (typeof mq.addEventListener === "function") {
    mq.addEventListener("change", onViewportChange);
  } else if (typeof mq.addListener === "function") {
    mq.addListener(onViewportChange);
  }

  window.addEventListener("hashchange", () => {
    if (idFromHash()) {
      selectFromHash(true);
    }
  });

  window.addEventListener("load", () => {
    if (mobile && idFromHash() && findTab(activeId)) {
      const tab = findTab(activeId);
      const mark = headerOffset();
      if (tab && tab.getBoundingClientRect().top < mark) {
        tab.scrollIntoView({ behavior: "auto", block: "start" });
      }
    }
  });
})();
