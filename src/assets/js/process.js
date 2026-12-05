(function () {
  const root = document.getElementById("process");
  if (!root) {
    return;
  }

  const ALLOWED = ["a", "b", "c"];

  function currentLayout() {
    const fromQuery = new URLSearchParams(window.location.search).get("process");
    if (ALLOWED.includes(fromQuery)) {
      return fromQuery;
    }
    return "a";
  }

  function showLayout(id) {
    root.querySelectorAll("[data-process-viz]").forEach((panel) => {
      const on = panel.getAttribute("data-process-viz") === id;
      panel.hidden = !on;
    });
    root.querySelectorAll("[data-process-tab]").forEach((tab) => {
      const on = tab.getAttribute("data-process-tab") === id;
      tab.setAttribute("aria-current", on ? "page" : "false");
    });
  }

  function bindViz(panel) {
    const tabs = [...panel.querySelectorAll('[role="tab"]')];
    const detail = panel.querySelector('[role="tabpanel"]');
    if (!tabs.length || !detail) {
      return;
    }

    const titleEl = detail.querySelector("h3");
    const bodyEl = detail.querySelector("h3 + p");
    const numEl = detail.querySelector(".process-node-num");
    let selected = tabs[0];

    function paint(tab, persist) {
      if (titleEl) titleEl.textContent = tab.getAttribute("data-step-title") || "";
      if (bodyEl) bodyEl.textContent = tab.getAttribute("data-step-body") || "";
      if (numEl) {
        const n = Number(tab.getAttribute("data-step-index")) + 1;
        numEl.textContent = n < 10 ? `0${n}` : String(n);
      }
      if (persist) {
        tabs.forEach((item) => item.setAttribute("aria-selected", item === tab ? "true" : "false"));
        selected = tab;
      }
    }

    tabs.forEach((tab, index) => {
      tab.addEventListener("click", () => {
        paint(tab, true);
        tab.focus();
      });
      tab.addEventListener("mouseenter", () => paint(tab, false));
      tab.addEventListener("focus", () => paint(tab, true));
      tab.addEventListener("keydown", (event) => {
        let next = index;
        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          next = (index + 1) % tabs.length;
        } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          next = (index - 1 + tabs.length) % tabs.length;
        } else if (event.key === "Home") {
          next = 0;
        } else if (event.key === "End") {
          next = tabs.length - 1;
        } else {
          return;
        }
        event.preventDefault();
        tabs[next].focus();
        paint(tabs[next], true);
      });
    });

    panel.addEventListener("mouseleave", () => paint(selected, true));
    paint(selected, true);
  }

  showLayout(currentLayout());
  root.querySelectorAll("[data-process-viz]").forEach(bindViz);

  document.querySelectorAll("[data-lang-switch]").forEach((link) => {
    const href = link.getAttribute("href");
    if (!href) return;
    const url = new URL(href, window.location.origin);
    const process = new URLSearchParams(window.location.search).get("process");
    if (ALLOWED.includes(process)) {
      url.searchParams.set("process", process);
    }
    if (window.location.hash) {
      url.hash = window.location.hash;
    }
    link.setAttribute("href", `${url.pathname}${url.search}${url.hash}`);
  });
})();
