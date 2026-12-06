(function () {
  const root = document.querySelector("[data-tool-picker]");
  if (!root) {
    return;
  }

  const badges = [...root.querySelectorAll("[data-tool-badge]")];
  const defaultEl = root.querySelector("[data-tool-default]");
  const items = [...root.querySelectorAll("[data-tool-item]")];
  if (!badges.length || !defaultEl) {
    return;
  }

  let pinned = "";

  function show(id) {
    const on = id || "";
    defaultEl.classList.toggle("is-on", !on);
    items.forEach((item) => {
      item.classList.toggle("is-on", item.getAttribute("data-tool-item") === on);
    });
    badges.forEach((badge) => {
      const active = badge.getAttribute("data-tool-badge") === pinned;
      badge.classList.toggle("is-active", active);
      badge.setAttribute("aria-pressed", active ? "true" : "false");
    });
  }

  badges.forEach((badge) => {
    const id = badge.getAttribute("data-tool-badge") || "";
    badge.addEventListener("click", () => {
      pinned = pinned === id ? "" : id;
      show(pinned);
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
    pinned = badges[next].getAttribute("data-tool-badge") || "";
    show(pinned);
  });

  show("");
})();
