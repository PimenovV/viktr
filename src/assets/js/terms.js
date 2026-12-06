(function () {
  const MARGIN = 8;
  const OPEN_DELAY = 80;
  const CLOSE_DELAY = 140;

  const triggers = [...document.querySelectorAll("[data-term-trigger]")];
  if (!triggers.length) {
    return;
  }

  let openTimer = 0;
  let closeTimer = 0;
  let active = null;

  function popoverFor(trigger) {
    const id = trigger.getAttribute("aria-describedby");
    return id ? document.getElementById(id) : null;
  }

  function place(trigger, popover) {
    popover.style.position = "fixed";
    popover.style.left = "0px";
    popover.style.top = "0px";
    const tr = trigger.getBoundingClientRect();
    const pr = popover.getBoundingClientRect();
    let top = tr.bottom + MARGIN;
    let left = tr.left + tr.width / 2 - pr.width / 2;
    if (top + pr.height > window.innerHeight - MARGIN) {
      top = tr.top - pr.height - MARGIN;
    }
    if (top < MARGIN) {
      top = MARGIN;
    }
    if (left < MARGIN) {
      left = MARGIN;
    }
    if (left + pr.width > window.innerWidth - MARGIN) {
      left = Math.max(MARGIN, window.innerWidth - pr.width - MARGIN);
    }
    popover.style.top = `${Math.round(top)}px`;
    popover.style.left = `${Math.round(left)}px`;
  }

  function close(trigger) {
    window.clearTimeout(openTimer);
    window.clearTimeout(closeTimer);
    const current = trigger || active;
    if (!current) {
      return;
    }
    const popover = popoverFor(current);
    current.setAttribute("aria-expanded", "false");
    if (popover) {
      popover.hidden = true;
      popover.classList.remove("is-open");
    }
    if (active === current) {
      active = null;
    }
  }

  function closeAll() {
    if (active) {
      close(active);
    }
  }

  function open(trigger) {
    window.clearTimeout(openTimer);
    window.clearTimeout(closeTimer);
    const popover = popoverFor(trigger);
    if (!popover) {
      return;
    }
    if (active && active !== trigger) {
      close(active);
    }
    trigger.setAttribute("aria-expanded", "true");
    popover.hidden = false;
    popover.classList.add("is-open");
    place(trigger, popover);
    active = trigger;
  }

  function scheduleOpen(trigger) {
    window.clearTimeout(closeTimer);
    window.clearTimeout(openTimer);
    openTimer = window.setTimeout(() => open(trigger), OPEN_DELAY);
  }

  function scheduleClose(trigger) {
    window.clearTimeout(openTimer);
    window.clearTimeout(closeTimer);
    closeTimer = window.setTimeout(() => close(trigger), CLOSE_DELAY);
  }

  triggers.forEach((trigger) => {
    const popover = popoverFor(trigger);
    trigger.addEventListener("mouseenter", () => scheduleOpen(trigger));
    trigger.addEventListener("mouseleave", () => scheduleClose(trigger));
    trigger.addEventListener("focus", () => open(trigger));
    trigger.addEventListener("blur", () => scheduleClose(trigger));
    trigger.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (active === trigger) {
        close(trigger);
        return;
      }
      open(trigger);
    });
    if (popover) {
      popover.addEventListener("mouseenter", () => {
        window.clearTimeout(closeTimer);
      });
      popover.addEventListener("mouseleave", () => scheduleClose(trigger));
    }
  });

  document.addEventListener("click", (event) => {
    if (!active) {
      return;
    }
    const popover = popoverFor(active);
    if (active.contains(event.target) || (popover && popover.contains(event.target))) {
      return;
    }
    closeAll();
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeAll();
    }
  });

  window.addEventListener(
    "scroll",
    () => {
      if (active) {
        const popover = popoverFor(active);
        if (popover && !popover.hidden) {
          place(active, popover);
        }
      }
    },
    { passive: true },
  );

  window.addEventListener("resize", closeAll);
})();
