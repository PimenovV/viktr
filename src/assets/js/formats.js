(function () {
  const root = document.querySelector("[data-format-picker]");
  if (!root) {
    return;
  }

  const badges = [...root.querySelectorAll("[data-format-badge]")];
  const defaultEl = root.querySelector("[data-format-default]");
  const items = [...root.querySelectorAll("[data-format-item]")];
  if (!badges.length || !defaultEl) {
    return;
  }

  let pinned = "";
  let preview = "";

  function show(id) {
    const on = id || "";
    defaultEl.classList.toggle("is-on", !on);
    items.forEach((item) => {
      item.classList.toggle("is-on", item.getAttribute("data-format-item") === on);
    });
    badges.forEach((badge) => {
      const active = badge.getAttribute("data-format-badge") === pinned;
      badge.classList.toggle("is-active", active);
      badge.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  function current() {
    return preview || pinned;
  }

  badges.forEach((badge) => {
    const id = badge.getAttribute("data-format-badge") || "";
    badge.addEventListener("mouseenter", () => {
      preview = id;
      show(current());
    });
    badge.addEventListener("mouseleave", () => {
      preview = "";
      show(current());
    });
    badge.addEventListener("focus", () => {
      preview = id;
      show(current());
    });
    badge.addEventListener("blur", () => {
      preview = "";
      show(current());
    });
    badge.addEventListener("click", () => {
      pinned = pinned === id ? "" : id;
      show(current());
    });
  });

  root.addEventListener("keydown", (event) => {
    const active = document.activeElement;
    const index = badges.indexOf(active);
    if (index < 0) {
      return;
    }
    const key = event.key;
    let next = index;
    if (key === "ArrowRight" || key === "ArrowDown") {
      next = (index + 1) % badges.length;
    } else if (key === "ArrowLeft" || key === "ArrowUp") {
      next = (index - 1 + badges.length) % badges.length;
    } else {
      return;
    }
    event.preventDefault();
    badges[next].focus();
  });

  show("");
})();
