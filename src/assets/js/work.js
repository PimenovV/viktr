(function () {
  const root = document.querySelector("[data-work-root]");
  if (!root) {
    return;
  }

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const mq = window.matchMedia("(max-width: 899px)");
  const tablist = root.querySelector("[data-work-tablist]");
  const tabs = [...root.querySelectorAll("[data-work-tab]")];
  const panels = [...root.querySelectorAll("[data-work-panel]")];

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
    tablist.setAttribute("role", "tablist");
    tablist.setAttribute("aria-orientation", mobile ? "horizontal" : "vertical");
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
      item.setAttribute("role", "tab");
      item.removeAttribute("aria-expanded");
      item.setAttribute("aria-selected", on ? "true" : "false");
      item.tabIndex = on ? 0 : -1;
    });
    panels.forEach((panel) => {
      const on = panel.getAttribute("data-work-id") === id;
      panel.hidden = !on;
      panel.classList.toggle("is-active", on);
      panel.setAttribute("role", "tabpanel");
      panel.tabIndex = 0;
      if ("inert" in panel) {
        panel.inert = !on;
      }
    });
    if (opts.hash) {
      const next = `#work-${id}`;
      if (window.location.hash !== next) {
        history[opts.replace ? "replaceState" : "pushState"](null, "", next);
      }
    }
    if (opts.scroll) {
      const target = document.getElementById(`work-${id}`);
      if (target) {
        target.scrollIntoView({
          behavior: reduceMotion || opts.instant ? "auto" : "smooth",
          block: "start",
        });
      }
    }
    if (opts.focusTab) {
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
      select(id, { hash: true, scroll: mobile });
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
    if (idFromHash() && findTab(activeId)) {
      const panel = document.getElementById(`work-${activeId}`);
      const mark = headerOffset();
      if (panel && panel.getBoundingClientRect().top < mark) {
        panel.scrollIntoView({ behavior: "auto", block: "start" });
      }
    }
  });
})();
