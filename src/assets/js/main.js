(function () {
  const toggle = document.querySelector("[data-nav-toggle]");
  const panel = document.querySelector("[data-nav-panel]");
  const header = document.querySelector(".site-header");
  const form = document.getElementById("contact-form");

  if (header) {
    const onScroll = () => {
      header.classList.toggle("is-scrolled", window.scrollY > 8);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  if (toggle && panel) {
    const setOpen = (open) => {
      toggle.setAttribute("aria-expanded", open ? "true" : "false");
      panel.classList.toggle("is-open", open);
    };

    toggle.addEventListener("click", () => {
      setOpen(toggle.getAttribute("aria-expanded") !== "true");
    });

    panel.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => setOpen(false));
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        setOpen(false);
      }
    });
  }

  document.querySelectorAll("[data-lang-switch]").forEach((link) => {
    const raw = link.getAttribute("href") || "";
    const pathOnly = raw.split("#")[0].split("?")[0];
    const params = new URLSearchParams(window.location.search);
    const layout = params.get("process");
    const nextParams = new URLSearchParams();
    if (layout) {
      nextParams.set("process", layout);
    }
    const query = nextParams.toString();
    const hash = window.location.hash;
    link.setAttribute("href", `${pathOnly}${query ? `?${query}` : ""}${hash}`);
  });

  if (!form) {
    return;
  }

  form.addEventListener("submit", (event) => {
    if (form.getAttribute("action")) {
      return;
    }

    event.preventDefault();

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
  });
})();
